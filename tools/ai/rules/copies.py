from __future__ import annotations

import json
import os
from pathlib import Path

PLUGIN = "ai-architecture"
REGISTRY = "plugins/installed_plugins.json"
COPIES = {
    "tools/ai/rules": "make-ai-friendly/scripts/rules",
    "tools/ai/specs": "setup-decision-specs/scripts/specs",
    "tools/ai/ignores.py": "configure-ignores/scripts/ignores.py",
    "tools/ai/graph_files.py": "analyze-codebase/scripts/structure/gitnexus.py",
    ".claude/skills/track-work/SKILL.md": "track-work/SKILL.md",
}


def _installed() -> tuple[Path, str] | None:
    path = Path(os.environ.get("CLAUDE_CONFIG_DIR") or Path.home() / ".claude") / REGISTRY
    plugins = json.loads(path.read_text("utf-8")).get("plugins", {}) if path.is_file() else {}
    found = [entry for name, entries in plugins.items() if name.split("@")[0] == PLUGIN for entry in entries]
    newest = max(found, key=lambda entry: entry.get("lastUpdated", ""), default=None)
    folder = Path(newest["installPath"]) / "skills" if newest else None
    return (folder, newest.get("version", "")) if folder and folder.is_dir() else None


def _content(path: Path) -> dict[str, bytes]:
    files = path.glob("*.py") if path.is_dir() else [path]
    return {file.name if path.is_dir() else "": file.read_bytes() for file in files if file.is_file()}


def old_copies(root: Path) -> tuple[list[str], list[str]]:
    here = {copy: source for copy, source in COPIES.items() if (root / copy).exists()}
    if not here:
        return [], []
    installed = _installed()
    if not installed:
        return [], [f"The copied engines were not compared: {PLUGIN} is not installed here."]
    folder, version = installed
    old = [copy for copy, source in here.items() if _content(root / copy) != _content(folder / source)]
    order = f"Copy them as in step 1 of {PLUGIN}:evolve-ai-rules"
    return [f"engines: {', '.join(old)} differ from {PLUGIN} {version}, which is installed here. {order}"] if old else [], []
