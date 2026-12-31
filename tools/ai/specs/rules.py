from __future__ import annotations

import re
import subprocess

from config import Config
from graph import CODE, FENCED, Problem

GUIDELINES = "CLAUDE.md"
POINTER_FILE = "AGENTS.md"
POINTER = "Read `CLAUDE.md` in this folder before anything else and follow it. All guidelines are there."
PATH = re.compile(r"^[\w.-]+(?:/[\w.\[\]-]+)+/?$")


def _known_names(config: Config, command: str) -> set[str]:
    done = subprocess.run(command, shell=True, cwd=config.root, capture_output=True, text=True, check=False)
    if done.returncode != 0:
        raise SystemExit(f"specs: the command in `runners` failed: {command}\n{done.stderr.strip()}")
    return set(done.stdout.split())


def _is_ignored(config: Config, path: str) -> bool:
    done = subprocess.run(["git", "check-ignore", "-q", path], cwd=config.root, capture_output=True, check=False)
    return done.returncode == 0


def _line_problems(line: str, config: Config, runners: dict[str, set[str]]) -> list[str]:
    spans = CODE.findall(line)
    text = " ; ".join(spans)
    paths = [
        span
        for span in spans
        if PATH.match(span)
        and (config.root / span.split("/")[0]).is_dir()
        and not config.exists(span)
        and not _is_ignored(config, span)
    ]
    return [
        *(
            f"names the command `{match[0]}`, which does not exist"
            for mention, names in runners.items()
            for match in re.finditer(mention, text)
            if match[1] not in names
        ),
        *(f"names the path `{path}`, which does not exist" for path in paths),
    ]


def pointer_problems(config: Config) -> list[Problem]:
    guidelines, pointer = config.root / GUIDELINES, config.root / POINTER_FILE
    if not guidelines.is_file():
        return [Problem(GUIDELINES, 1, f"is missing. Move the guidelines of {POINTER_FILE} there")] if pointer.is_file() else []
    is_link = pointer.is_symlink() and pointer.resolve() == guidelines.resolve()
    if is_link or (config.read(POINTER_FILE) or "").strip() == POINTER:
        return []
    return [Problem(POINTER_FILE, 1, f"only points to {GUIDELINES}. Move its guidelines there and write only: {POINTER}")]


def rule_problems(config: Config) -> list[Problem]:
    runners = {mention: _known_names(config, command) for mention, command in config.runners.items()}
    problems = []
    for file in config.rules:
        source = config.read(file)
        if source is None:
            continue
        kept = FENCED.sub(lambda match: "\n" * match[0].count("\n"), source)
        for number, line in enumerate(kept.split("\n"), start=1):
            problems += [
                Problem(file, number, message)
                for message in _line_problems(line, config, runners)
            ]
    return problems
