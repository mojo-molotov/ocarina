"""Two versions: Ocarina's, which the examples follow, and the dashboard's own.

    python tooling/release.py state                 what a release would do now
    python tooling/release.py bump 1.2.0            write a new version of Ocarina
    python tooling/release.py bump-dashboard 0.1.0  write a new version of the dashboard
    python tooling/release.py check                 is this version ready to go out?
    python tooling/release.py notes                 the text of the GitHub release
    python tooling/release.py check-dashboard       can the dashboard go out alone?
    python tooling/release.py notes-dashboard       the text of its own GitHub release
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
# uv.lock names Ocarina too: left behind, `uv run --locked` would refuse to start.
LOCKED = re.compile(r'(^name = "ocarina"\nversion = )"([^"]+)"', re.MULTILINE)
DASHBOARD = "js/packages/dashboard"
DASHBOARD_PIN = re.compile(r'"@ocarina/dashboard": "[^"]+"')
# One link in each README, replaced at each version: the README never grows with them.
NEWS = re.compile(r"\[What's new in [^\]]+\]\([^)]+\)")
NPM_VERSION = re.compile(r'^  "version": "[^"]+"', re.MULTILINE)
GARDENER = re.compile(r"^( +ref: )\S+( # the suite gardener)$", re.MULTILINE)
REPOSITORY = "mojo-molotov/ocarina"
SYMPHONY = "books/ocarina-symphony/site"
# The pages that name the current version. The others say when something was added:
# "since 1.2.0" stays true, and must not move.
SYMPHONY_PAGES = (
    *(
        f"{SYMPHONY}/content.{language}/{page}.md"
        for language in ("en", "fr")
        for page in (
            "00-big-picture/02-stack-matrix",
            "00-big-picture/04-repo-relations",
            "02-ocarina/01-identity",
            "02-ocarina/_index",
        )
    ),
    *(
        f"{SYMPHONY}/static/skills/{skill}/SKILL.md"
        for skill in ("answer", "locate", "synthesize")
    ),
)
# Never a bare number: python-docx, the dashboard and the hooks have versions too.
NAMED = re.compile(
    r"((?:`ocarina ?== ?|\bversion (?:= \")?|PyPI, v\*\*|(?<!rev: )\bv|\b[Pp]ost-v?))"
    r"(\d+\.\d+\.\d+)(?!\.?\d)"
)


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


def dashboard_version(root: Path) -> str:
    """Give the dashboard's version. It does not follow Ocarina's."""
    manifest = (root / DASHBOARD / "package.json").read_text("utf-8")
    return str(json.loads(manifest)["version"])


def forgotten_dashboard(root: Path) -> str | None:
    """Say when the dashboard changed since the last release, and not its version."""
    version = dashboard_version(root)

    def git(*arguments: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(  # noqa: S603
            ["git", *arguments],  # noqa: S607
            cwd=root,
            capture_output=True,
            check=False,
            text=True,
        )

    # Released alone, it has a tag of its own, after the last one of Ocarina.
    last: str | None = f"dashboard-{version}"
    if git("rev-parse", "--verify", f"refs/tags/{last}").returncode != 0:
        last = max(tags(root), key=as_numbers, default=None)
    if last is None:
        return None
    before = git("show", f"{last}:{DASHBOARD}/package.json")
    if before.returncode != 0 or json.loads(before.stdout)["version"] != version:
        return None
    # What npm receives. The tests can change without a new version.
    packed = [f"{DASHBOARD}/{name}" for name in ("src", "README.md", "package.json")]
    if git("diff", "--quiet", last, "--", *packed).returncode == 0:
        return None
    return (
        f"The dashboard changed since {last} and is still at {version}: "
        f"give it a version with bump-dashboard."
    )


def section(changelog: str, title: str) -> str | None:
    """Give the text under ``## title``, or None."""
    found = re.search(
        rf"^## {re.escape(title)}(?: [^\n]*)?\n(.*?)(?=^## |\Z)",
        changelog,
        re.MULTILINE | re.DOTALL,
    )
    return found[1].strip() if found else None


def news(path: str, heading: str) -> str:
    """Give the link of a README to the part of a changelog under ``## heading``."""
    anchor = re.sub(r"[^\w -]", "", heading.lower()).replace(" ", "-")
    url = f"https://github.com/{REPOSITORY}/blob/main/{path}#{anchor}"
    return f"[What's new in {heading.split(maxsplit=1)[0]}]({url})"


def replace_once(path: Path, pattern: str | re.Pattern[str], new: str) -> None:
    """Change one place in a file, and refuse to guess when there are several."""
    text = path.read_text(encoding="utf-8")
    text, count = re.subn(pattern, new, text, flags=0)
    if count != 1:
        msg = f"{path}: one place to change was expected, {count} found."
        raise ReleaseError(msg)
    path.write_text(text, encoding="utf-8", newline="\n")


def bump_symphony(root: Path, version: str) -> None:
    """Write Ocarina's version in the pages that name the current one."""
    for page in SYMPHONY_PAGES:
        path = root / page
        text, count = NAMED.subn(rf"\g<1>{version}", path.read_text(encoding="utf-8"))
        if not count:
            msg = f"{page} names no version: take it out of SYMPHONY_PAGES."
            raise ReleaseError(msg)
        path.write_text(text, encoding="utf-8", newline="\n")


def bump(root: Path, version: str) -> None:
    """Write Ocarina's version, and the date of its changes."""
    released = max((as_numbers(tag) for tag in tags(root)), default=(0, 0, 0))
    if as_numbers(version) <= released:
        last = ".".join(map(str, released))
        msg = f"{version} is not after {last}, the last release."
        raise ReleaseError(msg)
    changelog = root / "CHANGELOG.md"
    if not section(changelog.read_text(encoding="utf-8"), version):
        msg = f"CHANGELOG.md says nothing about {version}: write what changed first."
        raise ReleaseError(msg)

    replace_once(
        root / "pyproject.toml",
        re.compile(r'^version = "[^"]+"', re.MULTILINE),
        f'version = "{version}"',
    )
    replace_once(root / "uv.lock", LOCKED, rf'\g<1>"{version}"')
    today = datetime.now(UTC).date().isoformat()
    replace_once(
        changelog,
        re.compile(rf"^## {re.escape(version)}(?: [^\n]*)?\n", re.MULTILINE),
        f"## {version} ({today})\n",
    )
    replace_once(root / "README.md", NEWS, news("CHANGELOG.md", f"{version} ({today})"))
    for example in EXAMPLES:
        folder = root / "examples" / example
        replace_once(folder / "pyproject.toml", PIN, f'"ocarina=={version}"')
        for workflow in (folder / ".github" / "workflows").glob("*.yml"):
            text = workflow.read_text(encoding="utf-8")
            workflow.write_text(
                GARDENER.sub(rf"\g<1>{version}\g<2>", text),
                encoding="utf-8",
                newline="\n",
            )
    bump_symphony(root, version)


def bump_dashboard(root: Path, version: str) -> None:
    """Write the dashboard's version, and make the examples ask for it."""
    current = dashboard_version(root)
    if as_numbers(version) <= as_numbers(current):
        msg = f"{version} is not after {current}, the dashboard's version."
        raise ReleaseError(msg)
    replace_once(
        root / DASHBOARD / "package.json", NPM_VERSION, f'  "version": "{version}"'
    )
    replace_once(
        root / DASHBOARD / "README.md",
        NEWS,
        news(f"{DASHBOARD}/CHANGELOG.md", version),
    )
    for example in EXAMPLES:
        replace_once(
            root / "examples" / example / "package.json",
            DASHBOARD_PIN,
            f'"@ocarina/dashboard": "{version}"',
        )
    lock = root / "js" / "package-lock.json"
    locked = json.loads(lock.read_text(encoding="utf-8"))
    locked["packages"][DASHBOARD.removeprefix("js/")]["version"] = version
    lock.write_text(
        json.dumps(locked, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
        newline="\n",
    )


def crowded_readme(root: Path, folder: str, version: str) -> list[str]:
    """Say when a README holds more about the versions than one link to the last one.

    PyPI and npm show these files. What changed goes in the changelog: a README that
    tells each version would grow for ever.
    """
    changelog = (root / folder / "CHANGELOG.md").read_text("utf-8")
    heading = re.search(
        rf"^## ({re.escape(version)}(?: [^\n]*)?)$", changelog, re.MULTILINE
    )
    if heading is None:
        return []  # Another check says that the changelog has nothing about it.
    name = (Path(folder) / "README.md").as_posix()
    text = (root / name).read_text("utf-8")
    link = news((Path(folder) / "CHANGELOG.md").as_posix(), heading[1])
    found = []
    if text.count(link) != 1:
        found.append(f"{name} must have this link, once: {link}")
    found.extend(
        f"{name}, line {number}: only the What's new link talks about a version. "
        f"Write the rest in the changelog."
        for number, line in enumerate(text.splitlines(), start=1)
        if re.search(
            r"CHANGELOG|What's new|\d+\.\d+\.\d+", line.replace(link, ""), re.IGNORECASE
        )
    )
    return found


def late_lock(root: Path, version: str) -> list[str]:
    """Say when uv.lock names another version of Ocarina."""
    locked = LOCKED.search((root / "uv.lock").read_text("utf-8"))
    if locked and locked[2] == version:
        return []
    return [f"uv.lock does not name ocarina {version}: run uv lock."]


def dashboard_problems(root: Path) -> list[str]:
    """Say everything that prevents the dashboard from going out."""
    dashboard = dashboard_version(root)
    found: list[str] = []
    for example in EXAMPLES:
        manifest = root / "examples" / example / "package.json"
        node = json.loads(manifest.read_text("utf-8"))
        if node["devDependencies"]["@ocarina/dashboard"] != dashboard:
            found.append(f"{example} does not ask for @ocarina/dashboard {dashboard}.")
    if not section((root / DASHBOARD / "CHANGELOG.md").read_text("utf-8"), dashboard):
        found.append(f"{DASHBOARD}/CHANGELOG.md says nothing about {dashboard}.")
    found += crowded_readme(root, DASHBOARD, dashboard)
    if forgotten := forgotten_dashboard(root):
        found.append(forgotten)
    return found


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
        for workflow in (folder / ".github" / "workflows").glob("*.yml"):
            found.extend(
                f"{example}/{workflow.name}: gardener not at {version}."
                for ref in GARDENER.finditer(workflow.read_text("utf-8"))
                if ref[0].split()[1] != version
            )
    found += late_lock(root, version)
    for page in SYMPHONY_PAGES:
        named = {match[2] for match in NAMED.finditer((root / page).read_text("utf-8"))}
        if named != {version}:
            found.append(f"{page} does not name {version} everywhere.")
    found += crowded_readme(root, "", version)
    found += dashboard_problems(root)

    changelog = (root / "CHANGELOG.md").read_text("utf-8")
    notes = section(changelog, version)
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
    for name in ("state", "check", "notes", "check-dashboard", "notes-dashboard"):
        commands.add_parser(name)
    commands.add_parser("bump").add_argument("version")
    commands.add_parser("bump-dashboard").add_argument("version")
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
                print(f"Ocarina is at {asked.version}. Read the diff.")
            case "bump-dashboard":
                bump_dashboard(root, asked.version)
                print(f"The dashboard is at {asked.version}. Read the diff.")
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
            case "check-dashboard":
                if found := dashboard_problems(root):
                    raise ReleaseError("\n".join(found))
                print(f"The dashboard {dashboard_version(root)} is ready.")
            case "notes-dashboard":
                changelog = (root / DASHBOARD / "CHANGELOG.md").read_text("utf-8")
                print(section(changelog, dashboard_version(root)))
            case "pin-links":
                count = pin_links(asked.folder, asked.tag)
                print(f"{count} links now point to {asked.tag}.")
    except ReleaseError as error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
