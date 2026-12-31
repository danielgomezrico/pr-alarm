from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

MAKEFILE = "Makefile"
THINGS = {
    "help", "setup", "install", "uninstall", "run", "build", "test", "format", "lint", "check", "deploy", "release",
    "seo", "db", "deps", "logs", "secrets", "specs", "tasks", "rules", "clean",
}  # fmt: skip
NEEDED = (
    "help", "setup", "install", "run", "build", "test", "test_unit", "test_e2e", "format", "lint", "check", "check_quick",
    "deploy", "secrets_check",
)  # fmt: skip
TAKES_ONE_TEST = {"test", "test_unit", "test_e2e"}
ONE_TEST = "ONLY="
TARGET = re.compile(r"^([A-Za-z0-9_][\w ./%-]*?)\s*::?(?![:=])([^#]*)(?:##\s*(\S.*))?")
INCLUDE = re.compile(r"^-?include\s+([^$*]+)$")
NAME = re.compile(r"^[a-z]+(_[a-z0-9]+)*$")


@dataclass(frozen=True)
class Target:
    name: str
    help: str
    file: str
    line: int


def read_targets(root: Path, file: str = MAKEFILE) -> list[Target]:
    path = root / file
    if not path.is_file():
        return []
    found = []
    for number, line in enumerate(path.read_text("utf-8").splitlines(), start=1):
        if included := INCLUDE.match(line):
            found += [target for name in included[1].split() for target in read_targets(root, name)]
        elif match := TARGET.match(line):
            names = [name for name in match[1].split() if not re.search(r"[./%]", name)]
            found += [Target(name, match[3] or "", file, number) for name in names]
    return found


def _name_problem(name: str, things: set[str]) -> str:
    thing = name.split("_")[0]
    if not NAME.match(name):
        return "write it as <thing>_<mode>, in small letters with _"
    if thing not in things:
        return f"it starts with {thing}, which is not a thing. Write <thing>_<mode>, such as test_unit. Things: {', '.join(sorted(things))}"
    return ""


def command_problems(root: Path, settings: dict) -> list[str]:
    targets = read_targets(root)
    things = THINGS | set(settings.get("things", []))
    names = {target.name for target in targets}
    helped = {target.name for target in targets if target.help}
    one_test = {target.name for target in targets if ONE_TEST in target.help}
    first = {target.name: target for target in reversed(targets)}
    problems = [
        f"{target.file}:{target.line}: make {target.name}: {problem}"
        for target in first.values()
        if (problem := _name_problem(target.name, things))
    ]
    problems += [
        f"{target.file}:{target.line}: make {target.name}: has no help. Write `{target.name}: ## what it does`"
        for target in first.values()
        if target.name not in helped
    ]
    problems += [
        f'{target.file}:{target.line}: make {target.name}: can not run one test. Take {ONE_TEST}"<file or name>" and say so in its help'
        for target in first.values()
        if target.name in TAKES_ONE_TEST - one_test
    ]
    skipped = settings.get("skip", {})
    problems += [
        f"{MAKEFILE}:1: make {needed}: is missing. Add it, or its reason to commands.skip in the ledger"
        for needed in NEEDED
        if needed not in names and not skipped.get(needed)
    ]
    return sorted(problems)
