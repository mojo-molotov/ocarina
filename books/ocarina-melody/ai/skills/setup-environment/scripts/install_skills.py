#!/usr/bin/env python3
"""Copy the Ocarina skills into the folder that an agent reads. Standard library only.

    python install_skills.py --agent claude --scope project

Run it from the suite's root, again after each update of the Holy Book. It keeps a
list of what it copied, removes the skills that the Holy Book no longer has, and
never touches yours. `--dry-run` only prints. Exit code 2: a skill that this script
did not write, or that was changed since, is in the way, and nothing was changed.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sys
from pathlib import Path

LIST = ".ocarina-skills.json"
FOLDERS = {"claude": ".claude/skills", "agents": ".agents/skills"}
SKIPPED = {"__pycache__", ".DS_Store"}


def files(folder: Path) -> list[Path]:
    return sorted(q for q in folder.rglob("*") if q.is_file() and not SKIPPED & set(q.relative_to(folder).parts))


def digest(folder: Path) -> str:
    total = hashlib.sha256()
    for file in files(folder):
        total.update(file.relative_to(folder).as_posix().encode() + b"\0")
        total.update(hashlib.sha256(file.read_bytes()).digest())
    return total.hexdigest()


def read_list(target: Path) -> dict[str, str]:
    try:
        found = json.loads((target / LIST).read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}
    if not isinstance(found, dict) or any(Path(name).name != name or name in {"", ".", ".."} for name in found):
        raise ValueError("not a list of skills")
    return found


def plan(source: Path, target: Path) -> tuple[dict[str, list[str]], dict[str, str]]:
    """Sort the skills by what must happen to them, without touching anything."""
    ours = read_list(target)
    wanted = {q.parent.name: digest(q.parent) for q in sorted(source.glob("*/SKILL.md"))}
    todo: dict[str, list[str]] = {"add": [], "update": [], "remove": [], "same": [], "in the way": []}
    for name in sorted({*wanted, *ours}):
        place = target / name
        if not place.exists() and not place.is_symlink():
            if name in wanted:
                todo["add"].append(name)
            continue
        now = None if place.is_symlink() or not place.is_dir() else digest(place)
        if now is not None and now == wanted.get(name):
            todo["same"].append(name)
        elif now is None or now != ours.get(name):
            todo["in the way"].append(name)
        else:
            todo["update" if name in wanted else "remove"].append(name)
    return todo, wanted


def copy(source: Path, place: Path) -> None:
    """Prepare the new folder aside, so that a failure leaves the old one whole."""
    fresh = place.with_name(f".{place.name}.new")
    if fresh.exists():
        shutil.rmtree(fresh)
    shutil.copytree(source, fresh, ignore=shutil.ignore_patterns(*SKIPPED))
    if place.exists():
        shutil.rmtree(place)
    fresh.rename(place)


def main(arguments: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Copy the Ocarina skills into the folder that an agent reads.")
    parser.add_argument("--agent", choices=sorted(FOLDERS), help="claude, or agents for Codex, Cursor, Copilot and OpenCode")
    parser.add_argument("--scope", choices=("project", "user"), help="this project only, or every project of this machine")
    parser.add_argument("--dest", type=Path, help="another folder, instead of --agent and --scope")
    parser.add_argument("--dry-run", action="store_true", help="print what would change")
    options = parser.parse_args(arguments)

    if options.dest is None and (options.agent is None or options.scope is None):
        parser.error("give --agent and --scope, or --dest")
    if options.dest is not None and (options.agent or options.scope):
        parser.error("--dest replaces --agent and --scope")
    target = options.dest or (Path.home() if options.scope == "user" else Path.cwd()) / FOLDERS[options.agent]
    source = Path(__file__).resolve().parents[2]
    if source == target.resolve():
        parser.error("this is the copy: run the script of the Holy Book's clone")
    if not (source / "setup-environment" / "SKILL.md").is_file():
        parser.error(f"{source} does not hold the Ocarina skills")

    try:
        todo, wanted = plan(source, target)
    except ValueError:
        print(f"{target / LIST} is damaged. Nothing was changed.", file=sys.stderr)
        return 2
    if todo["in the way"]:
        print("Not written by this script, or changed since: " + ", ".join(todo["in the way"]), file=sys.stderr)
        print("Move them away, then run it again. Nothing was changed.", file=sys.stderr)
        return 2

    if not options.dry_run:
        target.mkdir(parents=True, exist_ok=True)
        for name in [*todo["add"], *todo["update"]]:
            copy(source / name, target / name)
        for name in todo["remove"]:
            shutil.rmtree(target / name)
        (target / LIST).write_text(json.dumps(wanted, indent=2) + "\n", encoding="utf-8")
    for step in ("add", "update", "remove"):
        if todo[step]:
            print(f"{step}: {', '.join(todo[step])}")
    done = "would change" if options.dry_run else "done"
    print(f"{target}: {len(wanted)} skills, {len(todo['same'])} already up to date, {done}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
