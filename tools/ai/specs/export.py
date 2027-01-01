from __future__ import annotations

import json
from dataclasses import dataclass

from config import Config
from sections import Section
from tasks import form_problems, parse_tasks, scopes_of, task_problems


@dataclass(frozen=True)
class Export:
    rows: list[str]
    notes: list[str]
    tickets: int


def _is_ticket(row: str) -> bool:
    return json.loads(row).get("_type", "issue") == "issue"


def _problems(row: str, sections: list[Section], config: Config) -> list[str]:
    task = parse_tasks(row)[0]
    if task.is_done:
        return form_problems(task, scopes_of(sections), config.plan_limit)
    return [problem.message for problem in task_problems([task], sections, config)]


def merged(fresh: str, committed: str, sections: list[Section], config: Config) -> Export:
    before = {json.loads(row)["id"]: row for row in committed.splitlines() if row.strip() and _is_ticket(row)}
    rows, notes, tickets = [], [], 0
    for row in filter(str.strip, fresh.splitlines()):
        if _is_ticket(row):
            name = json.loads(row)["id"]
            problems = [] if row == before.get(name) else _problems(row, sections, config)
            if problems:
                notes.append(f"{'Kept the committed' if name in before else 'Left out'} {name}: {problems[0]}")
                row = before.get(name, "")
            tickets += bool(row)
        rows += [row] if row else []
    return Export(rows, notes, tickets)
