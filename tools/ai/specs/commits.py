from __future__ import annotations

import re
from dataclasses import dataclass

TYPES = ("feat", "fix", "ci", "build", "docs", "test", "refactor", "perf", "style", "chore", "revert")
FORM = "<type>(<scope>): <description> (<task id>)"
SUBJECT = re.compile(r"^([a-z]+)\(([^()\s][^()]*)\)!?: \S")
PULL_REQUEST = re.compile(r"\s+\(#\d+\)$")
TASK = re.compile(r"\s\(([\w-]+-\w+(?:\.\d+)*)\)$")
FOLDED_LATER = ("fixup! ", "squash! ", "amend! ", "Merge ")
BOT = "[bot]"


@dataclass(frozen=True)
class Commit:
    sha: str
    author: str
    subject: str

    @property
    def is_from_a_bot(self) -> bool:
        return self.author.endswith(BOT)


def task_of(subject: str) -> str:
    named = TASK.search(PULL_REQUEST.sub("", subject))
    return named[1] if named else ""


def subject_of(message: str) -> str:
    lines = (line.strip() for line in message.splitlines() if not line.startswith("#"))
    return next((line for line in lines if line), "")


def is_folded_later(subject: str) -> bool:
    return subject.startswith(FOLDED_LATER)


def subject_problems(subject: str, tasks: set[str] | None, from_a_bot: bool = False) -> list[str]:
    form = SUBJECT.match(subject)
    problems = []
    if not form:
        problems.append(f"is not `{FORM}`. The scope is never left out")
    elif form[1] not in TYPES:
        problems.append(f"has the type {form[1]}. Types: {', '.join(TYPES)}")
    if tasks is None or from_a_bot:
        return problems
    task = task_of(subject)
    if not task:
        problems.append("names no task. End the first line with one task id, such as (app-x1y)")
    elif task not in tasks:
        problems.append(f"names the task {task}, which is not in the export. Run `make tasks_save`, or correct the id")
    return problems
