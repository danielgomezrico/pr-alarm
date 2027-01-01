from __future__ import annotations

import json
import re

KEPT = (
    "_type", "id", "title", "description", "design", "acceptance_criteria", "notes", "status", "priority", "issue_type", "labels",
    "spec_id", "external_ref", "source_system", "close_reason", "created_at", "updated_at", "started_at", "closed_at", "due_at",
    "defer_until", "estimated_minutes", "metadata", "dependencies", "comments", "key", "value",
)  # fmt: skip
KEPT_IN = {
    "dependencies": ("issue_id", "depends_on_id", "type", "created_at", "metadata"),
    "comments": ("id", "issue_id", "text", "created_at"),
}
SAME = {"dependencies": ("depends_on_id", "type"), "comments": ("id",)}
PERSONS = ("owner", "assignee", "created_by", "author")
PRIVATE = {
    "a mail address": re.compile(
        r"(?<![\w.+-])(?!git@)[\w.+-]+@(?!\d+x\.)(?!(?:[\w-]+\.)*(?:example|test|invalid|localhost)\b)(?:[\w-]+\.)+[a-z]{2,}", re.I
    ),
    "a home folder": re.compile(r"(?<![\w.~@)-])/(?:Users|home)/\w+|(?<=/)-(?:Users|home)-\w+"),
}


def compact(issue: dict) -> str:
    return json.dumps(issue, ensure_ascii=False, separators=(",", ":"))


def _pick(raw: dict, names: tuple[str, ...]) -> dict:
    return {key: value for key, value in raw.items() if key in names}


def without_people(row: str) -> str:
    issue = _pick(json.loads(row), KEPT)
    parts = {key: [_pick(part, names) for part in issue[key]] for key, names in KEPT_IN.items() if issue.get(key)}
    return compact({**issue, **parts})


def _whole(part: dict, old: list[dict], same: tuple[str, ...]) -> dict:
    known = next((item for item in old if all(item.get(key) == part.get(key) for key in same)), {})
    return {**part, **{key: value for key, value in known.items() if key in PERSONS}}


def with_people(row: str, local: dict[str, dict]) -> str:
    issue = json.loads(row)
    here = local.get(issue.get("id", ""), {})
    lost = {key: value for key, value in here.items() if key not in KEPT}
    parts = {key: [_whole(part, here.get(key) or [], same) for part in issue[key]] for key, same in SAME.items() if issue.get(key)}
    return compact({**issue, **lost, **parts})


def private_in(value: object) -> str:
    text = value if isinstance(value, str) else compact(value)
    return next((name for name, shape in PRIVATE.items() if shape.search(text)), "")


def private_fields(issue: dict) -> list[str]:
    found = {key: private_in(value) for key, value in issue.items()}
    return [f"its {key} {'hold' if key.endswith('s') else 'holds'} {what}" for key, what in found.items() if what]


def persons_in(issue: dict) -> set[str]:
    parts = [issue, *(part for key in KEPT_IN for part in issue.get(key) or [])]
    return {key for part in parts for key in PERSONS if part.get(key)}
