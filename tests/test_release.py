"""The version tool: it refuses rather than guesses."""

# ruff: noqa: S101, D103, S603

import hashlib
import importlib.util
import json
import re
import shutil
import subprocess
from pathlib import Path
from typing import TYPE_CHECKING, Any

import pytest

if TYPE_CHECKING:
    from types import ModuleType

ROOT = Path(__file__).resolve().parent.parent
BOOKS = "- Melody: the tags\n- Symphony: nothing, the design did not change"


def _load() -> ModuleType:
    spec = importlib.util.spec_from_file_location(
        "release", ROOT / "tooling" / "release.py"
    )
    assert spec
    assert spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


release: Any = _load()


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    """Copy the real files that a version changes, with 1.0.0 already released."""
    files = [
        "pyproject.toml",
        "js/package-lock.json",
        "js/packages/dashboard/package.json",
    ]
    for example in release.EXAMPLES:
        folder = ROOT / "examples" / example
        files.append(f"examples/{example}/pyproject.toml")
        files.append(f"examples/{example}/package.json")
        files += [
            path.relative_to(ROOT).as_posix()
            for path in (folder / ".github" / "workflows").glob("*.yml")
        ]
    for name in files:
        (tmp_path / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(ROOT / name, tmp_path / name)
    release.replace_once(
        tmp_path / "pyproject.toml",
        re.compile(r'^version = ".*"', re.MULTILINE),
        'version = "1.0.0"',
    )
    (tmp_path / "CHANGELOG.md").write_text(
        "# Changelog\n\n## Unreleased\n\n- New.\n\n### Books\n\n"
        f"{BOOKS}\n\n## 1.0.0\n\nOld.\n",
        encoding="utf-8",
    )
    git = ["git", "-c", "user.name=t", "-c", "user.email=t@example.com"]
    for command in (
        ["init", "-q"],
        ["commit", "-q", "--allow-empty", "-m", "x"],
        ["tag", "1.0.0"],
    ):
        subprocess.run([*git, *command], cwd=tmp_path, check=True)
    return tmp_path


def _edit(path: Path, old: str, new: str) -> None:
    text = path.read_text("utf-8")
    assert old in text
    path.write_text(text.replace(old, new), "utf-8")


def test_a_version_goes_everywhere(repo: Path) -> None:
    assert release.state(repo) == "version"
    release.bump(repo, "1.1.0")

    assert release.state(repo) == "publish"
    assert release.problems(repo) == []
    notes = release.section((repo / "CHANGELOG.md").read_text("utf-8"), "1.1.0")
    assert notes.startswith("- New.")
    assert "Old." not in notes
    lock = json.loads((repo / "js/package-lock.json").read_text("utf-8"))
    assert lock["packages"]["packages/dashboard"]["version"] == "1.1.0"
    workflow = repo / "examples/ocarina-example/.github/workflows/main_ci.yml"
    assert "ref: 1.1.0 # the suite gardener" in workflow.read_text("utf-8")


@pytest.mark.parametrize(
    "version", ["1.0.0", "0.9.9", "1.1", "v1.1.0", "1.1.0rc1", "../1.1.0"]
)
def test_a_wrong_version_changes_nothing(repo: Path, version: str) -> None:
    before = (repo / "pyproject.toml").read_text("utf-8")
    with pytest.raises(release.ReleaseError):
        release.bump(repo, version)
    assert (repo / "pyproject.toml").read_text("utf-8") == before


def test_no_change_is_no_version(repo: Path) -> None:
    _edit(repo / "CHANGELOG.md", f"- New.\n\n### Books\n\n{BOOKS}\n", "")
    with pytest.raises(release.ReleaseError, match="nothing to release"):
        release.bump(repo, "1.1.0")


@pytest.mark.parametrize(
    ("old", "new", "expected"),
    [
        ("- Melody: the tags\n", "", '"- Melody: ..."'),
        ("- Melody: the tags", "- Melody: TODO", '"- Melody: ..."'),
        (
            "- Symphony: nothing, the design did not change",
            "- Symphony:",
            '"- Symphony: ..."',
        ),
    ],
)
def test_each_book_needs_its_line(
    repo: Path, old: str, new: str, expected: str
) -> None:
    release.bump(repo, "1.1.0")
    _edit(repo / "CHANGELOG.md", old, new)
    (problem,) = release.problems(repo)
    assert expected in problem


def test_an_example_left_behind_is_seen(repo: Path) -> None:
    release.bump(repo, "1.1.0")
    project = repo / "examples/ocarina-example/pyproject.toml"
    _edit(project, "ocarina==1.1.0", "ocarina==1.0.0")
    assert release.problems(repo) == [
        "ocarina-example does not ask for ocarina==1.1.0."
    ]

    _edit(project, "ocarina==1.0.0", "ocarina==1.1.0")
    node = repo / "examples/ocarina-example/package.json"
    _edit(node, '"1.1.0"', '"1.0.0"')
    assert release.problems(repo) == [
        "ocarina-example does not ask for @ocarina/dashboard 1.1.0."
    ]


def test_links_point_to_the_release(tmp_path: Path) -> None:
    page = tmp_path / "page.html"
    page.write_text(
        '<a href="https://github.com/mojo-molotov/ocarina/blob/main/a.py">'
        '<a href="https://github.com/mojo-molotov/ocarina">'
        '<a href="https://github.com/other/ocarina/blob/main/a.py">',
        "utf-8",
    )
    assert release.pin_links(tmp_path, "1.1.0") == 1
    text = page.read_text("utf-8")
    assert "mojo-molotov/ocarina/blob/1.1.0/a.py" in text
    assert "other/ocarina/blob/main/a.py" in text


def test_a_skill_keeps_the_digest_of_its_own_content(tmp_path: Path) -> None:
    skills = tmp_path / ".well-known/agent-skills"
    skill = skills / "answer/SKILL.md"
    skill.parent.mkdir(parents=True)
    skill.write_bytes(b"https://github.com/mojo-molotov/ocarina/blob/main/a.py")

    def digest() -> str:
        return f"sha256:{hashlib.sha256(skill.read_bytes()).hexdigest()}"

    before = digest()
    index = skills / "index.json"
    index.write_text(
        json.dumps({"skills": [{"name": "answer", "digest": before}]}), "utf-8"
    )
    release.pin_links(tmp_path, "1.1.0")
    assert digest() != before
    assert json.loads(index.read_text("utf-8"))["skills"][0]["digest"] == digest()
