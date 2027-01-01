from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import datetime
from pathlib import PurePosixPath

from commits import SUBJECT, TYPES
from config import Config
from graph import LABELS, Problem, labels_of
from sections import Section

DONE = "closed"
FREE_TYPES = {"chore", "spike"}
TITLE = "<type>(<scope>): <description>"


@dataclass(frozen=True)
class Task:
    id: str
    title: str
    kind: str
    status: str
    spec: str
    line: int
    text: str = ""
    closed_at: str = ""

    @property
    def is_done(self) -> bool:
        return self.status == DONE


def read_tasks(config: Config) -> list[Task]:
    return parse_tasks(config.read(config.tasks) or "")


def parse_tasks(export: str) -> list[Task]:
    rows = enumerate(export.splitlines(), start=1)
    issues = [(line, json.loads(row)) for line, row in rows if row.strip()]
    return [
        Task(
            issue["id"],
            issue["title"],
            issue.get("issue_type", "task"),
            issue.get("status", "open"),
            issue.get("spec_id", ""),
            line,
            issue.get("description", ""),
            issue.get("closed_at", ""),
        )
        for line, issue in issues
        if issue.get("_type", "issue") == "issue"
    ]


def scopes_of(sections: list[Section]) -> set[str]:
    return {PurePosixPath(section.file).stem for section in sections} - {"README"}


def title_problems(task: Task, scopes: set[str]) -> list[str]:
    form = SUBJECT.match(task.title)
    if not form:
        return [f'{task.id} has the title "{task.title}", which is not `{TITLE}`. The scope is never left out']
    problems = []
    if form[1] not in TYPES:
        problems.append(f"{task.id} has the type {form[1]} in its title. Types: {', '.join(TYPES)}")
    if form[2] not in scopes:
        problems.append(
            f"{task.id} has the scope {form[2]}, which is no concept of the specs. "
            f"Use one of {', '.join(sorted(scopes))}, or write the spec of the new concept first"
        )
    return problems


def plan_problems(task: Task, limit: int) -> list[str]:
    labels = {label: text for label, text in labels_of(task.text).items() if label in LABELS and text.strip()}
    missing = [label for label in LABELS if label not in labels]
    size = sum(map(len, labels.values()))
    problems = [f"{task.id} is not in 5W2H: {', '.join(missing)} missing in its description"] if missing else []
    if size > limit:
        problems.append(f"{task.id} has a 5W2H of {size} characters, over {limit}. Cut words, or split the ticket")
    return problems


def _moment(text: str) -> datetime:
    return datetime.fromisoformat(text.replace("Z", "+00:00"))


def is_from_before(task: Task, export_began: str) -> bool:
    return task.is_done and (not export_began or bool(task.closed_at and _moment(task.closed_at) < _moment(export_began)))


def form_problems(task: Task, scopes: set[str], limit: int) -> list[str]:
    return [*title_problems(task, scopes), *plan_problems(task, limit)]


def task_problems(tasks: list[Task], sections: list[Section], config: Config) -> list[Problem]:
    known = {section.id for section in sections} | {section.file for section in sections}
    scopes = scopes_of(sections)
    problems = []
    for task in tasks:
        if task.is_done:
            continue
        form = form_problems(task, scopes, config.plan_limit)
        problems += [Problem(config.tasks, task.line, message) for message in form]
        if not task.spec and task.kind in FREE_TYPES:
            continue
        if not task.spec:
            problems.append(Problem(config.tasks, task.line, f"{task.id} names no spec. Set its spec id to <file.md>#<heading>"))
        elif task.spec not in known:
            problems.append(Problem(config.tasks, task.line, f"{task.id} names the spec {task.spec}, which does not exist"))
    return problems


def tasks_by_spec(tasks: list[Task], wanted: str) -> dict[str, list[Task]]:
    groups: dict[str, list[Task]] = {}
    for task in sorted(tasks, key=lambda item: (item.spec, item.is_done, item.id)):
        if wanted in task.spec:
            groups.setdefault(task.spec or "no spec", []).append(task)
    return groups
