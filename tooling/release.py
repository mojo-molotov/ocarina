"""One version for everything: the Python package, the npm packages, the examples.

    python tooling/release.py state                 what a release would do now
    python tooling/release.py bump 1.2.0            write a new version everywhere
    python tooling/release.py check                 is this version ready to go out?
    python tooling/release.py notes                 the text of the GitHub release
    python tooling/release.py pin-links FOLDER TAG  make a built book point to a tag

Standard library only: the release runs it before anything is installed.
"""

import argparse
import hashlib
import json
import re
import subprocess
import sys
import tomllib
from datetime import UTC, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BOOKS = ("Melody", "Symphony")
EXAMPLES = (
    "ocarina-example",
    "ocarina-with-ai-example",
    "ocarina-with-playwright-example",
)
PIN = re.compile(r'"ocarina(?:==|>=)[0-9.]+"')
DASHBOARD = re.compile(r'"@ocarina/dashboard": "[^"]+"')
GARDENER = re.compile(r"^( +ref: )\S+( # the suite gardener)$", re.MULTILINE)
REPOSITORY = "mojo-molotov/ocarina"


class ReleaseError(Exception):
    """The release cannot go on. The message says what to do."""


def as_numbers(version: str) -> tuple[int, ...]:
    """Read ``1.2.0``. Anything else is refused, a pre-release included."""
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        msg = f"{version!r} is not a version: write three numbers, such as 1.2.0."
        raise ReleaseError(msg)
    return tuple(int(part) for part in version.split("."))


def current_version(root: Path) -> str:
    """Give the version that ``pyproject.toml`` holds."""
    with (root / "pyproject.toml").open("rb") as file:
        return str(tomllib.load(file)["project"]["version"])


def tags(root: Path) -> set[str]:
    """Give the versions already released. The tags must have been fetched."""
    done = subprocess.run(
        ["git", "tag", "--list"],  # noqa: S607
        cwd=root,
        capture_output=True,
        check=True,
        text=True,
    )
    return {tag for tag in done.stdout.split() if re.fullmatch(r"\d+\.\d+\.\d+", tag)}


def npm_packages(root: Path) -> list[Path]:
    """Give the manifests of the npm packages."""
    return sorted((root / "js" / "packages").glob("*/package.json"))


def section(changelog: str, title: str) -> str | None:
    """Give the text under ``## title``, or None."""
    found = re.search(
        rf"^## {re.escape(title)}(?: [^\n]*)?\n(.*?)(?=^## |\Z)",
        changelog,
        re.MULTILINE | re.DOTALL,
    )
    return found[1].strip() if found else None


def replace_once(path: Path, pattern: str | re.Pattern[str], new: str) -> None:
    """Change one place in a file, and refuse to guess when there are several."""
    text = path.read_text(encoding="utf-8")
    text, count = re.subn(pattern, new, text, flags=0)
    if count != 1:
        msg = f"{path}: one place to change was expected, {count} found."
        raise ReleaseError(msg)
    path.write_text(text, encoding="utf-8", newline="\n")


def bump(root: Path, version: str) -> None:
    """Write the version everywhere, and give its name to the pending changes."""
    released = max((as_numbers(tag) for tag in tags(root)), default=(0, 0, 0))
    if as_numbers(version) <= released:
        last = ".".join(map(str, released))
        msg = f"{version} is not after {last}, the last release."
        raise ReleaseError(msg)
    changelog = root / "CHANGELOG.md"
    if not section(changelog.read_text(encoding="utf-8"), "Unreleased"):
        msg = "CHANGELOG.md has nothing under Unreleased: there is nothing to release."
        raise ReleaseError(msg)

    replace_once(
        root / "pyproject.toml",
        re.compile(r'^version = "[^"]+"', re.MULTILINE),
        f'version = "{version}"',
    )
    today = datetime.now(UTC).date().isoformat()
    replace_once(
        changelog,
        re.compile(r"^## Unreleased\n", re.MULTILINE),
        f"## Unreleased\n\n## {version} ({today})\n",
    )
    for example in EXAMPLES:
        folder = root / "examples" / example
        replace_once(folder / "pyproject.toml", PIN, f'"ocarina=={version}"')
        replace_once(
            folder / "package.json", DASHBOARD, f'"@ocarina/dashboard": "{version}"'
        )
        for workflow in (folder / ".github" / "workflows").glob("*.yml"):
            text = workflow.read_text(encoding="utf-8")
            workflow.write_text(
                GARDENER.sub(rf"\g<1>{version}\g<2>", text),
                encoding="utf-8",
                newline="\n",
            )
    lock = root / "js" / "package-lock.json"
    locked = json.loads(lock.read_text(encoding="utf-8"))
    for manifest in npm_packages(root):
        replace_once(
            manifest,
            re.compile(r'^  "version": "[^"]+"', re.MULTILINE),
            f'  "version": "{version}"',
        )
        key = manifest.parent.relative_to(root / "js").as_posix()
        locked["packages"][key]["version"] = version
    lock.write_text(
        json.dumps(locked, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
        newline="\n",
    )


def problems(root: Path) -> list[str]:
    """Say everything that prevents this version from going out."""
    version = current_version(root)
    found: list[str] = []
    if version in tags(root):
        found.append(f"{version} is already released.")
    for example in EXAMPLES:
        folder = root / "examples" / example
        if f'"ocarina=={version}"' not in (folder / "pyproject.toml").read_text(
            "utf-8"
        ):
            found.append(f"{example} does not ask for ocarina=={version}.")
        node = json.loads((folder / "package.json").read_text("utf-8"))
        if node["devDependencies"]["@ocarina/dashboard"] != version:
            found.append(f"{example} does not ask for @ocarina/dashboard {version}.")
        for workflow in (folder / ".github" / "workflows").glob("*.yml"):
            found.extend(
                f"{example}/{workflow.name}: gardener not at {version}."
                for ref in GARDENER.finditer(workflow.read_text("utf-8"))
                if ref[0].split()[1] != version
            )
    for manifest in npm_packages(root):
        package = json.loads(manifest.read_text("utf-8"))
        if package["version"] != version:
            found.append(
                f"{package['name']} is at {package['version']}, not {version}."
            )

    notes = section((root / "CHANGELOG.md").read_text("utf-8"), version)
    if notes is None:
        found.append(f"CHANGELOG.md says nothing about {version}.")
        return found
    # A person says what each book needed. No script can tell that a book is up to date.
    for book in BOOKS:
        said = re.search(rf"^- {book}: *(.*)$", notes, re.MULTILINE)
        if said is None or not said[1].strip() or "TODO" in said[1]:
            found.append(
                f'CHANGELOG.md, {version}: write "- {book}: ..." with what changed in '
                f"this book, or why nothing had to."
            )
    return found


def state(root: Path) -> str:
    """Give ``publish`` when a version waits to go out, ``version`` otherwise."""
    return "version" if current_version(root) in tags(root) else "publish"


def refresh_digests(folder: Path) -> None:
    """Give the index of the skills the digests of the files as they are now."""
    skills = folder / ".well-known/agent-skills"
    index = skills / "index.json"
    if not index.is_file():
        return
    text = index.read_text(encoding="utf-8")
    for skill in json.loads(text)["skills"]:
        content = (skills / skill["name"] / "SKILL.md").read_bytes()
        digest = f"sha256:{hashlib.sha256(content).hexdigest()}"
        text = text.replace(skill["digest"], digest)
    index.write_text(text, encoding="utf-8", newline="")


def pin_links(folder: Path, tag: str) -> int:
    """Make the links to the repository's files point to a tag, in a built book."""
    link = re.compile(
        rf"(github\.com/{REPOSITORY}/(?:blob|tree)/"
        rf"|raw\.githubusercontent\.com/{REPOSITORY}/)main(?=/)"
    )
    count = 0
    for path in sorted(folder.rglob("*")):
        if path.suffix not in {".html", ".js", ".json", ".md", ".txt", ".xml"}:
            continue
        text = path.read_text(encoding="utf-8")
        text, changed = link.subn(rf"\g<1>{tag}", text)
        if changed:
            path.write_text(text, encoding="utf-8", newline="")
            count += changed
    refresh_digests(folder)
    return count


def main(arguments: list[str] | None = None, root: Path = ROOT) -> int:
    """Run one command."""
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    commands = parser.add_subparsers(dest="command", required=True)
    for name in ("state", "check", "notes"):
        commands.add_parser(name)
    commands.add_parser("bump").add_argument("version")
    pin = commands.add_parser("pin-links")
    pin.add_argument("folder", type=Path)
    pin.add_argument("tag")
    asked = parser.parse_args(arguments)

    try:
        match asked.command:
            case "state":
                print(state(root))
            case "bump":
                bump(root, asked.version)
                print(f"Everything is at {asked.version}. Read the diff.")
            case "check":
                if found := problems(root):
                    raise ReleaseError("\n".join(found))
                print(f"{current_version(root)} is ready.")
            case "notes":
                print(
                    section(
                        (root / "CHANGELOG.md").read_text("utf-8"),
                        current_version(root),
                    )
                )
            case "pin-links":
                count = pin_links(asked.folder, asked.tag)
                print(f"{count} links now point to {asked.tag}.")
    except ReleaseError as error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
