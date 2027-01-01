from __future__ import annotations

import json
from dataclasses import dataclass

from config import Config
from graph import Problem
from people import compact, persons_in, private_fields, private_in, with_people, without_people
from sections import Section
from tasks import form_problems, is_from_before, parse_tasks, scopes_of, task_problems

REPAIR = "Write ~/ for a home folder and a role for an address: `bd update {id}`, and for a close reason `bd reopen {id}`, then close it again"


@dataclass(frozen=True)
class Export:
    rows: list[str]
    notes: list[str]
    tickets: int


def _rows(export: str) -> list[str]:
    return [row for row in export.splitlines() if row.strip()]


def _is_ticket(row: str) -> bool:
    return json.loads(row).get("_type", "issue") == "issue"


def _private(row: str) -> list[str]:
    issue = json.loads(row)
    return [f"{problem}. {REPAIR.format(id=issue.get('id'))}" for problem in private_fields(issue)]


def _problems(row: str, sections: list[Section], config: Config, began: str) -> list[str]:
    task = parse_tasks(row)[0]
    if is_from_before(task, began):
        return []
    if task.is_done:
        return form_problems(task, scopes_of(sections), config.plan_limit)
    return [problem.message for problem in task_problems([task], sections, config)]


def _clean(row: str) -> tuple[str, list[str]]:
    issue = json.loads(without_people(row))
    comments = issue.get("comments") or []
    found = [what for comment in comments if (what := private_in(comment["text"]))]
    if found:
        issue["comments"] = [comment for comment in comments if not private_in(comment["text"])]
    return compact(issue), [f"Left out a comment of {issue['id']}: it holds {what}" for what in found]


def merged(fresh: str, committed: str, sections: list[Section], config: Config, began: str) -> Export:
    cleaned = [_clean(row)[0] for row in _rows(committed) if _is_ticket(row)]
    before = {json.loads(row)["id"]: row for row in cleaned if not _private(row)}
    rows, notes, tickets = [], [], 0
    for given in _rows(fresh):
        row, told = _clean(given)
        notes += told
        name = json.loads(row).get("id", "a row that is no ticket")
        problems = _private(row)
        if _is_ticket(row) and not problems and row != before.get(name):
            problems = _problems(row, sections, config, began)
        if problems:
            notes.append(f"{'Kept the committed' if name in before else 'Left out'} {name}: {problems[0]}")
            row = before.get(name, "")
        tickets += bool(row) and _is_ticket(row)
        rows += [row] if row else []
    return Export(rows, notes, tickets)


def restored(committed: str, fresh: str) -> list[str]:
    local = {issue["id"]: issue for row in _rows(fresh) if "id" in (issue := json.loads(row))}
    return [with_people(row, local) for row in _rows(committed)]


def privacy_problems(config: Config) -> list[Problem]:
    issues = [(line, json.loads(row)) for line, row in enumerate((config.read(config.tasks) or "").splitlines(), start=1) if row.strip()]
    named = [(line, names) for line, issue in issues if (names := persons_in(issue))]
    fields = ", ".join(sorted({name for _, names in named for name in names}))
    people = [Problem(config.tasks, named[0][0], f"{len(named)} tickets hold a person in {fields}. Run `make tasks_save`")] if named else []
    return people + [
        Problem(config.tasks, line, f"{issue.get('id')}: {problem}")
        for line, issue in issues
        for problem in _private(without_people(json.dumps(issue)))
    ]
