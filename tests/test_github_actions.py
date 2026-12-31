"""The GitHub Actions we run: pinned by commit, few, and followed by Dependabot."""

# ruff: noqa: S101, D103

import re
from fnmatch import fnmatch
from pathlib import Path

import pytest

_ROOT = Path(__file__).resolve().parent.parent
_FILES = sorted(
    path
    for folder in (_ROOT, *(_ROOT / "examples").glob("*"))
    for path in (folder / ".github").rglob("*.yml")
    if "node_modules" not in path.parts
)
_USES = re.compile(r"^\s*(?:- )?uses:\s*(?P<what>\S+)(?P<rest>.*)$", re.MULTILINE)
_PINNED = re.compile(r"[\w.-]+/[\w./-]+@[0-9a-f]{40}")

# The same list as in the settings of the repository (Actions, General): an action
# missing there stops the workflow. GitHub's own (`actions/*`) are always allowed.
_ALLOWED = (
    "actions/*",
    "astral-sh/setup-uv",
    "irongut/CodeCoverageSummary",
    "pnpm/action-setup",
    "pypa/gh-action-pypi-publish",
)

pytestmark = pytest.mark.skipif(
    not (_ROOT / ".github").is_dir(), reason="the source package has no .github"
)


def _uses(path: Path) -> list[tuple[str, str]]:
    found = _USES.findall(path.read_text(encoding="utf-8"))
    return [(what, rest) for what, rest in found if not what.startswith("./")]


@pytest.mark.parametrize("path", _FILES, ids=lambda p: p.relative_to(_ROOT).as_posix())
def test_every_action_is_pinned_by_commit(path: Path) -> None:
    loose = [
        what + rest
        for what, rest in _uses(path)
        if not _PINNED.fullmatch(what) or not re.match(r" # v\d", rest)
    ]
    assert loose == [], "write owner/name@<40 characters> # vX.Y.Z"


def test_only_the_allowed_actions_run_here() -> None:
    used = {
        what.split("@")[0]
        for path in _FILES
        if path.is_relative_to(_ROOT / ".github")
        for what, _ in _uses(path)
    }
    unknown = {a for a in used if not any(fnmatch(a, allowed) for allowed in _ALLOWED)}
    assert unknown == set(), "allow it in the settings of the repository first"
    unused = {a for a in _ALLOWED if not any(fnmatch(name, a) for name in used)}
    assert unused == set(), "remove it here and from the settings of the repository"


def test_dependabot_follows_what_we_pin() -> None:
    config = (_ROOT / ".github/dependabot.yml").read_text(encoding="utf-8")
    for followed in (
        '"/.github/actions/*"',
        '"/examples/*/.github/workflows"',
        '"/.github/actions/allure-history"',
    ):
        assert followed in config


def test_a_release_only_uses_locked_tools() -> None:
    release = (_ROOT / ".github/workflows/release.yml").read_text(encoding="utf-8")
    assert re.findall(r"pip install.*|npm install.*|uvx.*|npx.*", release) == [], (
        "take the tool from uv.lock, or from a package-lock.json"
    )
    assert "--no-isolation" in release, "build would fetch the last hatchling"


def _uploads(workflow: str) -> list[str]:
    text = (_ROOT / ".github/workflows" / workflow).read_text(encoding="utf-8")
    steps = re.split(r"\n(?= {6}- )", text)
    return [step for step in steps if "actions/upload-artifact@" in step]


def test_what_the_site_does_not_need_is_not_uploaded() -> None:
    """Only main updates the site. A report from elsewhere would also take its place."""
    results = _uploads("main_ci.yml")
    assert results
    assert all("github.ref == 'refs/heads/main'" in step for step in results)

    books = _uploads("books.yml")
    assert books
    assert all("if: inputs.keep" in step for step in books)

    unstable = ".github/workflows/unstable_python_full_build.yml"
    assert _uploads("unstable_python_full_build.yml") == []
    assert "allure-history" not in (_ROOT / unstable).read_text(encoding="utf-8")
