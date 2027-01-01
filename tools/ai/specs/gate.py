from __future__ import annotations

import subprocess
from collections.abc import Iterable
from dataclasses import dataclass, field
from fnmatch import fnmatch

from commits import Commit, subject_problems
from config import Config
from features import Feature, feature_problems, features_of, variant_labels
from graph import governs, is_decision, labels_of, problems_of
from sections import Section, parse_sections
from store import read_sections
from tasks import Task, form_problems, is_from_before, parse_tasks, read_tasks, scopes_of

NO_DECISION = "No-Decision:"


@dataclass(frozen=True)
class Finding:
    where: str
    message: str
    fix: str


@dataclass
class GateResult:
    failures: list[Finding] = field(default_factory=list)
    warnings: list[Finding] = field(default_factory=list)
    review: list[str] = field(default_factory=list)
    reviewed_before: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class Change:
    files: tuple[str, ...]
    before: tuple[Section, ...]
    after: tuple[Section, ...]
    messages: str = ""
    commits: tuple[Commit, ...] = ()
    tasks_before: tuple[Task, ...] | None = None
    latest: tuple[str, ...] = ()


def _git(config: Config, *args: str) -> str | None:
    done = subprocess.run(
        ["git", *args], cwd=config.root, capture_output=True, text=True, check=False
    )
    return done.stdout if done.returncode == 0 else None


def _before_a_clean_head(config: Config, base: str) -> str:
    is_head = (_git(config, "rev-parse", "HEAD") or "").strip() == base
    is_clean = not (_git(config, "status", "--porcelain") or "").strip()
    previous = _git(config, "rev-parse", "--verify", "-q", "HEAD~1") if is_head and is_clean else None
    return previous.strip() if previous else base


def _base_of(config: Config) -> str:
    name = config.base.split("/")[-1]
    found = (_git(config, "merge-base", "HEAD", ref) for ref in (config.base, name, f"origin/{name}"))
    base = next(filter(None, found), None)
    if not base:
        raise SystemExit(f"No merge base with {config.base}: fetch it or set base in specs.json.")
    return _before_a_clean_head(config, base.strip())


def read_commits(config: Config, revisions: str) -> list[Commit]:
    shown = _git(config, "log", "--no-merges", "--format=%h%x00%an%x00%s", revisions) or ""
    return [Commit(*line.split("\0", 2)) for line in shown.splitlines()]


def read_branch_commits(config: Config) -> list[Commit]:
    return read_commits(config, f"{_base_of(config)}..HEAD")


def known_tasks(config: Config) -> set[str] | None:
    return {task.id for task in read_tasks(config)} if config.exists(config.tasks) else None


def commit_findings(commits: Iterable[Commit], config: Config) -> list[Finding]:
    tasks = known_tasks(config)
    return [
        Finding(f"commit {commit.sha}", f'"{commit.subject}" {problem}.', "Reword the commit before the push.")
        for commit in commits
        for problem in subject_problems(commit.subject, tasks, commit.is_from_a_bot)
    ]


def _closed_task_findings(change: Change, config: Config) -> list[Finding]:
    if change.tasks_before is None:
        return []
    scopes, began = scopes_of(list(change.after)), export_began(config)
    was_done = {task.id for task in change.tasks_before if task.is_done}
    return [
        Finding(f"{config.tasks}:{task.line}", f"{problem}.", "Correct the ticket to what was done, then `make tasks_save`.")
        for task in read_tasks(config)
        if task.is_done and task.id not in was_done and not is_from_before(task, began)
        for problem in form_problems(task, scopes, config.plan_limit)
    ]


def committed_export(config: Config) -> str:
    return _git(config, "show", f"HEAD:{config.tasks}") or ""


def export_began(config: Config) -> str:
    added = (_git(config, "log", "--diff-filter=A", "--format=%aI", "--", config.tasks) or "").split()
    return added[-1] if added else ""


def read_change(config: Config) -> Change:
    base = _base_of(config)
    export = _git(config, "show", f"{base}:{config.tasks}")
    tracked = _git(config, "diff", "--name-only", "--diff-filter=d", base) or ""
    fresh = _git(config, "ls-files", "--others", "--exclude-standard") or ""
    dirty = {*(_git(config, "diff", "--name-only", "HEAD") or "").splitlines(), *fresh.splitlines()}
    latest = dirty or (_git(config, "diff", "--name-only", "HEAD~1", "HEAD") or "").splitlines()
    listed = _git(config, "ls-tree", "-r", "--name-only", base, "--", *config.sources) or ""
    before = [
        section
        for path in listed.splitlines()
        if path.endswith(".md")
        for section in parse_sections(path, _git(config, "show", f"{base}:{path}") or "")
    ]
    return Change(
        files=tuple(sorted({*tracked.splitlines(), *fresh.splitlines()})),
        before=tuple(before),
        after=tuple(read_sections(config)),
        messages=_git(config, "log", "--format=%B", f"{base}..HEAD") or "",
        commits=tuple(read_commits(config, f"{base}..HEAD")),
        tasks_before=None if export is None else tuple(parse_tasks(export)),
        latest=tuple(sorted(latest)),
    )


def _decision_texts(sections: tuple[Section, ...]) -> dict[str, str]:
    return {section.id: section.text for section in sections if is_decision(section)}


def _decision_findings(change: Change, config: Config) -> list[Finding]:
    before = _decision_texts(change.before)
    edited = any(before.get(key) != text for key, text in _decision_texts(change.after).items())
    if edited or NO_DECISION in change.messages:
        return []
    return [
        Finding(
            file,
            "This file holds decisions, and the change has no new or edited decision entry.",
            f"Add the entry to the spec of its area, or write `{NO_DECISION} <reason>` in the commit message.",
        )
        for file in change.files
        if any(fnmatch(file, pattern) for pattern in config.decision_required)
    ]


def _review_lines(change: Change, files: Iterable[str]) -> list[str]:
    lines = []
    for section in filter(is_decision, change.after):
        targets = labels_of(section.text).get("Where", "")
        touched = [file for file in files if f"`{file}`" in targets]
        if touched:
            lines.append(f"{section.file}:{section.line} {section.heading} ({', '.join(touched)})")
    return lines


def _feature_findings(
    feature: Feature, before: Feature | None, edited: bool, config: Config
) -> tuple[list[Finding], list[Finding]]:
    labels = variant_labels(config)
    was = set(before.ready()) if before else set()
    grew = bool(set(feature.ready()) - was) if before else edited
    where = f"{feature.file}:{feature.line} `{feature.id}`"
    gaps = [
        Finding(
            where,
            f'"{feature.heading}" grew, but {labels[key]} is planned ({state.reason}).',
            f"Build it for {labels[key]} in this change, or set noSource/notApplicable with the reason.",
        )
        for key, state in feature.states.items()
        if state.word == "planned" and feature.ready()
    ]
    gaps += [
        Finding(
            where,
            f'"{feature.heading}" is ready ({labels[key]}) and names no test.',
            'Add the test, then write `<file>` "<test name>" in Tests.',
        )
        for key in feature.ready()
        if feature.tests.get(key) == "none"
    ]
    lost = [
        Finding(where, f"{labels[key]} was ready and is not any more.", "Keep it ready unless asked.")
        for key in was - set(feature.ready())
    ]
    return (gaps, lost) if grew else ([], [*gaps, *lost])


def run_gate(change: Change, config: Config) -> GateResult:
    review = _review_lines(change, change.latest)
    older = _review_lines(change, [file for file in change.files if file not in change.latest])
    result = GateResult(review=review, reviewed_before=older)
    after_sections = list(change.after)
    before = {feature.id: feature for feature in features_of(list(change.before), config)}
    after = features_of(after_sections, config)
    for problem in [
        *problems_of(after_sections, config.features_prefix, config.exists, config.read),
        *feature_problems(after, config),
    ]:
        result.failures.append(
            Finding(f"{problem.file}:{problem.line}", problem.message, "Fix the entry.")
        )
    result.failures += _decision_findings(change, config)
    result.failures += commit_findings(change.commits, config)
    result.failures += _closed_task_findings(change, config)
    if not after:
        return result
    edited: set[str] = set()
    for file in change.files:
        if not any(file.startswith(prefix) for prefix in config.gated):
            continue
        owners = [f.id for f in after if any(governs(path, file) for path in f.where)]
        edited.update(owners)
        if not owners:
            result.failures.append(
                Finding(
                    file,
                    "This changed file belongs to no feature.",
                    f"Add it to the Where of its feature in {config.features_prefix}, or add a feature entry.",
                )
            )
    for feature in after:
        old = before.get(feature.id)
        if feature.id in edited or old is None or old.facts() != feature.facts():
            failures, warnings = _feature_findings(feature, old, feature.id in edited, config)
            result.failures += failures
            result.warnings += warnings
    return result
