"""Two versions: Ocarina's, which the examples follow, and the dashboard's own.

    python tooling/release.py plan rehearse         what waits to go out? is it ready?
    python tooling/release.py plan release 1.2.0    the same, to prepare that version
    python tooling/release.py bump 1.2.0            write a new version of Ocarina
    python tooling/release.py bump-dashboard 0.1.0  write a new version of the dashboard
    python tooling/release.py check                 is this version ready to go out?
    python tooling/release.py notes                 the text of the GitHub release
    python tooling/release.py check-dashboard       is the dashboard ready to go out?
    python tooling/release.py notes-dashboard       the text of its own GitHub release
    python tooling/release.py pin-links FOLDER TAG  make a built book point to a tag
    python tooling/release.py recover TARGET VER    diagnose a failed GitHub release

Standard library only: the release runs it before anything is installed.
"""

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tomllib
import urllib.error
import urllib.request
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
NPM_NAME = "@ocarina/dashboard"
DASHBOARD_PIN = re.compile(r'"@ocarina/dashboard": "[^"]+"')
# One link in each README, replaced at each version: the README never grows with them.
NEWS = re.compile(r"\[What's new in [^\]]+\]\([^)]+\)")
# The line of the stack matrix that names the dashboard.
NPM_MATRIX = re.compile(r"(npm, v\*\*)\d+\.\d+\.\d+(?=\*\*)")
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

    # It has tags of its own. 0.3.3 is the only one written the other way.
    own = (f"{NPM_NAME}@{version}", f"dashboard-{version}")
    last = next(
        (
            tag
            for tag in own
            if git("rev-parse", "--verify", f"refs/tags/{tag}").returncode == 0
        ),
        None,
    ) or max(tags(root), key=as_numbers, default=None)
    if last is None:
        return None
    before = git("show", f"refs/tags/{last}:{DASHBOARD}/package.json")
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
    """Write the dashboard's version (and the Symphony's), for the examples too."""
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
    for language in ("en", "fr"):
        replace_once(
            root / f"{SYMPHONY}/content.{language}/00-big-picture/02-stack-matrix.md",
            NPM_MATRIX,
            rf"\g<1>{version}",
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


def on_npm(version: str) -> bool:
    """Say whether npm serves this version of the dashboard. A staged one is not."""
    request = urllib.request.Request(
        f"https://registry.npmjs.org/{NPM_NAME.replace('/', '%2f')}/{version}",
        headers={"Cache-Control": "no-cache"},
    )
    try:
        with urllib.request.urlopen(request, timeout=30):  # noqa: S310
            return True
    except urllib.error.HTTPError as error:
        if error.code == 404:  # noqa: PLR2004
            return False
        msg = f"npm does not say whether it has the dashboard {version}: {error}"
        raise ReleaseError(msg) from error
    except OSError as error:
        msg = f"npm does not answer: {error}"
        raise ReleaseError(msg) from error


def plan(root: Path, mode: str, asked: str) -> tuple[dict[str, str], list[str]]:
    """Find what waits to go out, check it, and say what comes next.

    Nobody chooses a package: Ocarina waits when its version has no tag, the dashboard
    when npm does not have its version. Each goes out without the other.
    """
    version, dashboard = current_version(root), dashboard_version(root)
    ocarina_waits = version not in tags(root)
    dashboard_waits = not on_npm(dashboard)
    outputs = {
        "prepare": "false",
        "ocarina": "false",
        "dashboard": "false",
        "version": version,
        "dashboard_version": dashboard,
    }
    if asked:
        if mode != "release":
            msg = "Only a release takes a version: leave it empty to rehearse."
            raise ReleaseError(msg)
        if ocarina_waits:
            msg = f"Ocarina {version} waits to be published: leave the version empty."
            raise ReleaseError(msg)
        outputs["prepare"] = "true"
        said = [f"The branch of Ocarina {asked} is prepared. Nothing is published."]
        if dashboard_waits:
            said.append(
                f"The dashboard {dashboard} waits too: a release without a version "
                f"publishes it."
            )
        return outputs, said

    if ocarina_waits:
        found = problems(root)
    elif dashboard_waits:
        found = dashboard_problems(root)
    else:
        forgotten = forgotten_dashboard(root)
        found = [forgotten] if forgotten else []
    if found:
        raise ReleaseError("\n".join(found))

    waiting = [
        *([f"Ocarina {version}"] if ocarina_waits else []),
        *([f"the dashboard {dashboard}"] if dashboard_waits else []),
    ]
    if not waiting:
        nothing = (
            f"Nothing new: Ocarina {version} and the dashboard {dashboard} are "
            f"already out. To prepare the next Ocarina, give its version."
        )
        if mode == "release":
            raise ReleaseError(nothing)
        return outputs, [nothing]
    outputs["ocarina"] = str(ocarina_waits).lower()
    outputs["dashboard"] = str(dashboard_waits).lower()
    said = [f"What is new: {' and '.join(waiting)}. Packed and verified."]
    if mode == "release":
        said.append(
            "Then this run stops and waits for you: click **Review deployments** "
            "on this page."
        )
    else:
        said.append("Nothing is published.")
    return outputs, said


def tell_github(outputs: dict[str, str], said: list[str]) -> None:
    """Give the plan to the next jobs, and to the page of the run."""
    for variable, lines in (
        ("GITHUB_OUTPUT", [f"{name}={value}" for name, value in outputs.items()]),
        ("GITHUB_STEP_SUMMARY", said),
    ):
        if path := os.environ.get(variable):
            with Path(path).open("a", encoding="utf-8") as file:
                file.writelines(f"{line}\n" for line in lines)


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


def tell_error(message: str) -> None:
    """Say what went wrong, on the page of the run too when GitHub runs this."""
    print(message, file=sys.stderr)
    if os.environ.get("GITHUB_ACTIONS"):
        print("::error::" + message.replace("%", "%25").replace("\n", "%0A"))


def local_workflows(root: Path) -> dict[str, str]:
    """List the workflow blobs in HEAD, relative to ``.github/workflows``."""
    done = subprocess.run(
        ["git", "ls-tree", "-r", "HEAD:.github/workflows"],  # noqa: S607
        cwd=root,
        capture_output=True,
        check=False,
        text=True,
    )
    if done.returncode != 0:
        return {}
    blobs: dict[str, str] = {}
    for line in done.stdout.splitlines():
        meta, _, path = line.partition("\t")
        parts = meta.split()
        if len(parts) >= 3 and parts[1] == "blob" and path:  # noqa: PLR2004
            blobs[path] = parts[2]
    return blobs


def main_workflows(repository: str, token: str = "") -> dict[str, str] | None:
    """Read the workflow blobs on ``main`` from GitHub, or ``None`` on error."""
    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = urllib.request.Request(
        f"https://api.github.com/repos/{repository}/git/trees/"
        "main:.github/workflows?recursive=1",
        headers=headers,
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:  # noqa: S310
            payload = json.loads(response.read().decode("utf-8"))
    except OSError, ValueError:
        return None
    tree = payload.get("tree")
    if not isinstance(tree, list):
        return None
    return {
        entry["path"]: entry["sha"]
        for entry in tree
        if isinstance(entry, dict)
        and entry.get("type") == "blob"
        and isinstance(entry.get("path"), str)
        and isinstance(entry.get("sha"), str)
    }


def workflow_drift(
    root: Path, repository: str = REPOSITORY, token: str = ""
) -> list[str]:
    """List files under ``.github/workflows`` that differ between HEAD and ``main``."""
    local = local_workflows(root)
    remote = main_workflows(repository, token)
    if not local or remote is None:
        return []
    return sorted(
        path
        for path in local.keys() | remote.keys()
        if local.get(path) != remote.get(path)
    )


def recovery(
    target: str, version: str, run_id: str, sha: str, drifted: list[str]
) -> list[str]:
    """Build the manual recovery summary for a failed GitHub release step."""
    if drifted:
        files = ", ".join(drifted)
        intro = (
            f"**`.github/workflows/` changed on `main` while this run was in "
            f"progress** ({files}). `GITHUB_TOKEN` cannot hold `workflows: write`, "
            f"so GitHub refuses to tag `{sha}`. Finish the release manually from "
            f"this run's `packages` artifact:"
        )
    else:
        intro = "Finish the release manually from this run's `packages` artifact:"
    if target == "ocarina":
        commands = [
            f"git switch --detach {sha}",
            f"gh run download {run_id} -n packages -D dist",
            "python tooling/release.py notes > notes.md",
            (
                f'gh release create "{version}" dist/python/* --target "{sha}" '
                f'--title "{version}" --notes-file notes.md'
            ),
            "gh workflow run pages.yml",
            f'python tooling/published.py "{version}" dist',
            "bash tooling/check-example.sh ocarina-example",
        ]
    else:
        tag = f"{NPM_NAME}@{version}"
        commands = [
            f"git switch --detach {sha}",
            f"gh run download {run_id} -n packages -D dist",
            "python tooling/published.py dashboard dist",
            "python tooling/release.py notes-dashboard > notes.md",
            (
                f'gh release create "{tag}" dist/npm/* --target "{sha}" '
                f'--title "{tag}" --notes-file notes.md --latest=false'
            ),
            f'bash tooling/check-dashboard.sh "{tag}"',
        ]
    return ["### Manual release recovery", "", intro, "", "```sh", *commands, "```"]


def report_recovery(root: Path, target: str, version: str) -> None:
    """Diagnose a failed GitHub release step and write manual recovery steps."""
    repository = os.environ.get("GITHUB_REPOSITORY", REPOSITORY)
    token = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN", "")
    run_id = os.environ.get("GITHUB_RUN_ID", "<run-id>")
    sha = os.environ.get("GITHUB_SHA", "<run-sha>")
    drifted = workflow_drift(root, repository, token)
    if drifted:
        tell_error(
            f".github/workflows/ changed on main while this run was in "
            f"progress ({', '.join(drifted)}); GITHUB_TOKEN cannot tag a "
            f"commit whose workflows differ from main (HTTP 403)."
        )
    lines = recovery(target, version, run_id, sha, drifted)
    tell_github({}, lines)
    print("\n".join(lines))


def _parser() -> argparse.ArgumentParser:
    """Build the command-line parser."""
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    commands = parser.add_subparsers(dest="command", required=True)
    for name in ("check", "notes", "check-dashboard", "notes-dashboard"):
        commands.add_parser(name)
    commands.add_parser("bump").add_argument("version")
    commands.add_parser("bump-dashboard").add_argument("version")
    planned = commands.add_parser("plan")
    planned.add_argument("mode", choices=("rehearse", "release"))
    planned.add_argument("version", nargs="?", default="")
    pin = commands.add_parser("pin-links")
    pin.add_argument("folder", type=Path)
    pin.add_argument("tag")
    rec = commands.add_parser("recover")
    rec.add_argument("target", choices=("ocarina", "dashboard"))
    rec.add_argument("version")
    return parser


def main(arguments: list[str] | None = None, root: Path = ROOT) -> int:
    """Run one command."""
    asked = _parser().parse_args(arguments)

    try:
        match asked.command:
            case "plan":
                outputs, said = plan(root, asked.mode, asked.version)
                tell_github(outputs, said)
                print("\n".join(said))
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
            case "recover":
                report_recovery(root, asked.target, asked.version)
    except ReleaseError as error:
        tell_error(str(error))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
