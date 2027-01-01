from __future__ import annotations

import hashlib
import json
import re
import subprocess
from pathlib import Path

from ledger import LEDGER, REQUIREMENTS, Ledger, Rule, base_name, base_ref

PROOFS = "tools/ai/proofs.json"
ENGINE = "tools/ai/rules"
BYTECODE = "__pycache__"
NAMED = 3
PROVEN_KEYS = ("command", "finding", "probe", "ok_codes", "uses")
DATA = {LEDGER, REQUIREMENTS, PROOFS}
TOOL_REF = re.compile(r"\b(tools/ai/[A-Za-z0-9_./*-]+)")
NEIGHBOR = re.compile(r"""["']\./([\w.-]+)["']""")
LOCAL_IMPORT = re.compile(r"^\s*(?:from\s+([A-Za-z_][A-Za-z0-9_]*)\s+import|import\s+([A-Za-z_][A-Za-z0-9_]*))\b", re.M)


def _git(root: Path, *args: str) -> list[str]:
    return subprocess.run(["git", *args], cwd=root, capture_output=True, text=True, check=True).stdout.splitlines()


def _listed(root: Path, patterns: tuple[str, ...]) -> list[str]:
    if not patterns:
        return []
    listed = _git(root, "ls-files", "--cached", "--others", "--exclude-standard", "--", *patterns)
    kept = {file for file in listed if file not in DATA and BYTECODE not in file.split("/")}
    return sorted(file for file in kept if (root / file).is_file())


def _named_neighbors(path: Path) -> set[Path]:
    text = path.read_text("utf-8", "ignore")
    named = {name for match in NEIGHBOR.finditer(text) for name in (match[1], Path(match[1]).stem)}
    named |= {f"{match[1] or match[2]}.py" for match in LOCAL_IMPORT.finditer(text)} if path.suffix == ".py" else set()
    return {file for file in path.parent.iterdir() if file.is_file() and (file.name in named or file.stem in named)}


def _helpers(root: Path, files: list[str]) -> list[str]:
    seen = {root / file for file in files}
    queue = [path for path in seen if not path.is_relative_to(root / ENGINE)]
    while queue:
        new = _named_neighbors(queue.pop()) - seen
        seen |= new
        queue += new
    return _listed(root, tuple(path.relative_to(root).as_posix() for path in seen - {root / file for file in files}))


def _rule_inputs(rule: Rule, root: Path) -> list[str]:
    cmd_refs = [
        m[1].rstrip(".,;:")
        for key in ("command", "quick")
        for m in TOOL_REF.finditer(rule.raw.get(key, "") or "")
    ]
    direct = _listed(root, (ENGINE, *cmd_refs, *rule.raw.get("uses", [])))
    return sorted({*direct, *_helpers(root, direct)})


def missing_uses(rule: Rule, root: Path) -> list[str]:
    return [pattern for pattern in rule.raw.get("uses", []) if not _listed(root, (pattern,))]


def fingerprint(rule: Rule, root: Path) -> str:
    digest = hashlib.sha256(json.dumps([rule.raw.get(key) for key in PROVEN_KEYS], sort_keys=True).encode())
    for file in _rule_inputs(rule, root):
        digest.update(file.encode() + b"\0" + (root / file).read_bytes() + b"\0")
    return digest.hexdigest()[:16]


def read_proofs(root: Path) -> dict[str, str]:
    path = root / PROOFS
    return json.loads(path.read_text("utf-8")) if path.is_file() else {}


def unproven(ledger: Ledger, rules: list[Rule]) -> list[Rule]:
    proofs = read_proofs(ledger.root)
    return [rule for rule in rules if proofs.get(rule.id) != fingerprint(rule, ledger.root)]


def _came_from_base(ledger: Ledger, files: list[str]) -> bool:
    ref = base_ref(ledger)
    if not files or not ref or _git(ledger.root, "branch", "--show-current") == [base_name(ledger)]:
        return False
    return not _git(ledger.root, "diff", "--name-only", ref, "--", *files)


def why_unproven(rule: Rule, ledger: Ledger) -> str:
    root = ledger.root
    if rule.id not in read_proofs(root):
        return "it has no proof yet"
    proven = _git(root, "log", "-1", "--format=%H", "--", PROOFS)
    changed = _git(root, "diff", "--name-only", proven[0], "--", *_rule_inputs(rule, root)) if proven else []
    origin = f", on {base_name(ledger)} and not by this branch" if _came_from_base(ledger, changed) else ""
    more = f" and {len(changed) - NAMED} more" if len(changed) > NAMED else ""
    return f"{', '.join(changed[:NAMED]) or 'it, its config or its scripts'}{more} changed after the last proof{origin}"


def save_proofs(ledger: Ledger, passed: list[Rule], failed: list[Rule]) -> None:
    living = {rule.id for rule in ledger.checks()} - {rule.id for rule in failed}
    proofs = {name: value for name, value in read_proofs(ledger.root).items() if name in living}
    proofs |= {rule.id: fingerprint(rule, ledger.root) for rule in passed}
    (ledger.root / PROOFS).write_text(json.dumps(proofs, indent=2, sort_keys=True) + "\n", "utf-8")
