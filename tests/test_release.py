"""The version tool: it refuses rather than guesses."""

# ruff: noqa: S101, D103, S603

import hashlib
import importlib.util
import json
import re
import shutil
import subprocess
import tomllib
from datetime import UTC, datetime
from pathlib import Path
from typing import TYPE_CHECKING, Any

import pytest

if TYPE_CHECKING:
    from types import ModuleType

ROOT = Path(__file__).resolve().parent.parent
# Never signed: many tests at once would all ask for the key of whoever runs them.
GIT = [
    "git",
    *("-c", "user.name=t"),
    *("-c", "user.email=t@example.com"),
    *("-c", "commit.gpgsign=false"),
    *("-c", "tag.gpgsign=false"),
]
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
        "uv.lock",
        "README.md",
        "js/packages/dashboard/package.json",
        "js/packages/dashboard/README.md",
        "js/packages/dashboard/CHANGELOG.md",
        *release.SYMPHONY_PAGES,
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
        "# Changelog\n\n## 1.1.0\n\n- New.\n\n### Books\n\n"
        f"{BOOKS}\n\n## 1.0.0\n\nOld.\n",
        encoding="utf-8",
    )
    for command in (
        ["init", "-q"],
        ["commit", "-q", "--allow-empty", "-m", "x"],
        ["tag", "1.0.0"],
    ):
        subprocess.run([*GIT, *command], cwd=tmp_path, check=True)
    return tmp_path


def _bump_dashboard(repo: Path, version: str) -> None:
    release.bump_dashboard(repo, version)
    log = repo / "js/packages/dashboard/CHANGELOG.md"
    log.write_text(f"{log.read_text('utf-8')}\n## {version}\n\n- New.\n", "utf-8")


def _edit(path: Path, old: str, new: str) -> None:
    text = path.read_text("utf-8")
    assert old in text
    path.write_text(text.replace(old, new), "utf-8")


def test_ocarina_and_its_examples_share_a_version(repo: Path) -> None:
    dashboard = release.dashboard_version(repo)
    release.bump(repo, "1.1.0")

    assert release.dashboard_version(repo) == dashboard
    assert release.problems(repo) == []
    notes = release.section((repo / "CHANGELOG.md").read_text("utf-8"), "1.1.0")
    assert notes.startswith("- New.")
    assert "Old." not in notes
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
    with pytest.raises(release.ReleaseError, match=r"says nothing about 1\.1\.0"):
        release.bump(repo, "1.1.0")


def test_a_release_dates_its_changes(repo: Path) -> None:
    release.bump(repo, "1.1.0")
    today = datetime.now(UTC).date().isoformat()
    changelog = (repo / "CHANGELOG.md").read_text("utf-8")
    assert changelog.count("## 1.1.0") == 1
    assert f"## 1.1.0 ({today})\n" in changelog


def test_the_real_changelog_has_only_versions() -> None:
    changelog = (ROOT / "CHANGELOG.md").read_text("utf-8")
    headings = re.findall(r"^## (.*)$", changelog, re.MULTILINE)
    assert headings
    assert [name for name in headings if not re.match(r"\d+\.\d+\.\d+", name)] == []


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


def test_the_symphony_names_the_new_version_only(repo: Path) -> None:
    identity = repo / release.SYMPHONY / "content.en/02-ocarina/01-identity.md"
    dependency = 'dependencies = ["python-docx>=1.2.0"]'
    before = identity.read_text("utf-8")
    hooks = re.findall(r"rev: (.*)", before)
    assert hooks
    assert dependency in before
    release.bump(repo, "1.1.0")

    text = identity.read_text("utf-8")
    assert 'version = "1.1.0"' in text
    assert dependency in text
    assert re.findall(r"rev: (.*)", text) == hooks
    matrix = repo / release.SYMPHONY / "content.en/00-big-picture/02-stack-matrix.md"
    assert "PyPI, v**1.1.0**" in matrix.read_text("utf-8")
    assert f"npm, v**{release.dashboard_version(repo)}**" in matrix.read_text("utf-8")
    # A version can also end a sentence.
    answer = repo / release.SYMPHONY / "static/skills/answer/SKILL.md"
    assert "Versioned to v1.1.0." in answer.read_text("utf-8")
    assert release.problems(repo) == []

    _edit(identity, "version 1.1.0", "version 1.0.0")
    (problem,) = release.problems(repo)
    assert "01-identity.md does not name 1.1.0" in problem


def test_an_example_left_behind_is_seen(repo: Path) -> None:
    release.bump(repo, "1.1.0")
    project = repo / "examples/ocarina-example/pyproject.toml"
    _edit(project, "ocarina==1.1.0", "ocarina==1.0.0")
    assert release.problems(repo) == [
        "ocarina-example does not ask for ocarina==1.1.0."
    ]

    _edit(project, "ocarina==1.0.0", "ocarina==1.1.0")
    node = repo / "examples/ocarina-example/package.json"
    version = release.dashboard_version(repo)
    _edit(node, f'"{version}"', '"0.0.1"')
    assert release.problems(repo) == [
        f"ocarina-example does not ask for @ocarina/dashboard {version}."
    ]


def test_the_lock_follows_the_version(repo: Path) -> None:
    release.bump(repo, "1.1.0")
    lock = repo / "uv.lock"
    assert 'name = "ocarina"\nversion = "1.1.0"' in lock.read_text("utf-8")
    assert release.problems(repo) == []

    _edit(
        lock,
        'name = "ocarina"\nversion = "1.1.0"',
        'name = "ocarina"\nversion = "1.0.0"',
    )
    assert release.problems(repo) == [
        "uv.lock does not name ocarina 1.1.0: run uv lock."
    ]


def test_the_dashboard_has_its_own_version(repo: Path) -> None:
    release.bump(repo, "1.1.0")
    _bump_dashboard(repo, "7.0.0")

    assert release.current_version(repo) == "1.1.0"
    assert release.dashboard_version(repo) == "7.0.0"
    lock = json.loads((repo / "js/package-lock.json").read_text("utf-8"))
    assert lock["packages"]["packages/dashboard"]["version"] == "7.0.0"
    for language in ("en", "fr"):
        matrix = (
            repo
            / release.SYMPHONY
            / f"content.{language}/00-big-picture/02-stack-matrix.md"
        )
        assert "npm, v**7.0.0**" in matrix.read_text("utf-8")
    assert release.problems(repo) == []
    with pytest.raises(release.ReleaseError, match=r"is not after 7\.0\.0"):
        release.bump_dashboard(repo, "7.0.0")


def test_a_changed_dashboard_needs_a_version(repo: Path) -> None:
    page = repo / "js/packages/dashboard/src/page.ts"
    page.parent.mkdir()
    page.write_text("old", "utf-8")
    for command in (["add", "."], ["commit", "-q", "-m", "x"], ["tag", "1.0.1"]):
        subprocess.run([*GIT, *command], cwd=repo, check=True)
    release.bump(repo, "1.1.0")
    assert release.problems(repo) == []

    page.write_text("new", "utf-8")
    (problem,) = release.problems(repo)
    assert "changed since 1.0.1" in problem
    _bump_dashboard(repo, "7.0.0")
    assert release.problems(repo) == []


@pytest.fixture
def npm(monkeypatch: pytest.MonkeyPatch) -> set[str]:
    """Stand for the versions of the dashboard that npm serves, without the network."""
    served: set[str] = set()
    monkeypatch.setattr(release, "on_npm", lambda version: version in served)
    return served


def _what_goes_out(repo: Path, mode: str = "release", asked: str = "") -> list[str]:
    outputs, _ = release.plan(repo, mode, asked)
    return [
        name for name in ("prepare", "ocarina", "dashboard") if outputs[name] == "true"
    ]


@pytest.mark.parametrize("mode", ["rehearse", "release"])
def test_what_is_new_goes_out_and_only_that(
    repo: Path, npm: set[str], mode: str
) -> None:
    _bump_dashboard(repo, "7.0.0")
    assert _what_goes_out(repo, mode) == ["dashboard"]
    release.bump(repo, "1.1.0")
    assert _what_goes_out(repo, mode) == ["ocarina", "dashboard"]
    npm.add("7.0.0")
    assert _what_goes_out(repo, mode) == ["ocarina"]


def test_nothing_new_is_no_release(repo: Path, npm: set[str]) -> None:
    npm.add(release.dashboard_version(repo))
    assert _what_goes_out(repo, "rehearse") == []
    with pytest.raises(release.ReleaseError, match="Nothing new"):
        release.plan(repo, "release", "")


def test_a_version_only_prepares_the_next_ocarina(repo: Path, npm: set[str]) -> None:
    assert not npm
    assert _what_goes_out(repo, asked="1.1.0") == ["prepare"]
    _, said = release.plan(repo, "release", "1.1.0")
    assert "waits too" in said[-1]
    with pytest.raises(release.ReleaseError, match="Only a release"):
        release.plan(repo, "rehearse", "1.1.0")
    release.bump(repo, "1.1.0")
    with pytest.raises(release.ReleaseError, match="leave the version empty"):
        release.plan(repo, "release", "1.2.0")


def test_what_is_not_ready_does_not_go_out(repo: Path, npm: set[str]) -> None:
    assert not npm
    release.bump_dashboard(repo, "7.0.0")
    with pytest.raises(release.ReleaseError, match=r"says nothing about 7\.0\.0"):
        release.plan(repo, "release", "")


@pytest.mark.usefixtures("npm")
def test_the_plan_reaches_the_other_jobs(
    repo: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    _bump_dashboard(repo, "7.0.0")
    output, summary = tmp_path / "output", tmp_path / "summary"
    monkeypatch.setenv("GITHUB_OUTPUT", str(output))
    monkeypatch.setenv("GITHUB_STEP_SUMMARY", str(summary))
    assert release.main(["plan", "release", ""], repo) == 0
    assert output.read_text("utf-8").splitlines() == [
        "prepare=false",
        "ocarina=false",
        "dashboard=true",
        "version=1.0.0",
        "dashboard_version=7.0.0",
    ]
    assert "the dashboard 7.0.0" in summary.read_text("utf-8")


@pytest.mark.parametrize("tag", ["@ocarina/dashboard@7.0.0", "dashboard-7.0.0"])
def test_a_dashboard_already_out_needs_a_new_version(
    repo: Path, npm: set[str], tag: str
) -> None:
    page = repo / "js/packages/dashboard/src/page.ts"
    page.parent.mkdir()
    page.write_text("old", "utf-8")
    _bump_dashboard(repo, "7.0.0")
    for command in (["add", "."], ["commit", "-q", "-m", "x"], ["tag", tag]):
        subprocess.run([*GIT, *command], cwd=repo, check=True)
    npm.add("7.0.0")
    assert release.tags(repo) == {"1.0.0"}
    assert _what_goes_out(repo, "rehearse") == []

    page.write_text("new", "utf-8")
    with pytest.raises(release.ReleaseError, match=f"changed since {tag}"):
        release.plan(repo, "release", "")


def test_each_readme_has_one_link_to_what_is_new(repo: Path) -> None:
    before = (repo / "README.md").read_text("utf-8")
    release.bump(repo, "1.1.0")
    changelog = repo / "CHANGELOG.md"
    _edit(changelog, "# Changelog\n", "# Changelog\n\n## 1.2.0\n\n- More.\n")
    release.bump(repo, "1.2.0")
    after = (repo / "README.md").read_text("utf-8")
    assert len(after.splitlines()) == len(before.splitlines())
    today = datetime.now(UTC).date().isoformat()
    assert after.count("What's new in") == 1
    assert f"[What's new in 1.2.0](https://github.com/{release.REPOSITORY}" in after
    assert f"/CHANGELOG.md#120-{today})" in after


@pytest.mark.parametrize("folder", ["", "js/packages/dashboard/"])
@pytest.mark.parametrize(
    "more",
    ["New in 1.0.5: tags.", "See the [changelog](CHANGELOG.md).", "## What's new"],
)
def test_a_readme_that_tells_the_versions_is_refused(
    repo: Path, folder: str, more: str
) -> None:
    release.bump(repo, "1.1.0")
    readme = repo / f"{folder}README.md"
    lines = len(readme.read_text("utf-8").splitlines())
    readme.write_text(f"{readme.read_text('utf-8')}{more}\n", "utf-8")
    (problem,) = release.problems(repo)
    assert problem.startswith(f"{folder}README.md, line {lines + 1}: only the")


def test_a_readme_without_the_right_link_is_refused(repo: Path) -> None:
    release.bump(repo, "1.1.0")
    _edit(repo / "README.md", "What's new in 1.1.0", "What's new in 1.0.0")
    found = release.problems(repo)
    assert found[0].startswith(
        "README.md must have this link, once: [What's new in 1.1"
    )


def test_the_dashboard_says_what_changed(repo: Path) -> None:
    release.bump(repo, "1.1.0")
    release.bump_dashboard(repo, "7.0.0")
    readme = (repo / "js/packages/dashboard/README.md").read_text("utf-8")
    assert "[What's new in 7.0.0]" in readme
    assert "/js/packages/dashboard/CHANGELOG.md#700)" in readme
    assert release.problems(repo) == [
        "js/packages/dashboard/CHANGELOG.md says nothing about 7.0.0."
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


def test_the_source_package_only_takes_what_it_names() -> None:
    project = tomllib.loads((ROOT / "pyproject.toml").read_text("utf-8"))
    sdist = project["tool"]["hatch"]["build"]["targets"]["sdist"]
    # A list of what to leave out lets every new file in, as it did with uv.lock.
    assert set(sdist) == {"only-include"}
    assert "uv.lock" not in sdist["only-include"]
    assert [name for name in sdist["only-include"] if not (ROOT / name).exists()] == []


def test_workflow_drift_finds_changed_added_and_removed_files(
    repo: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    workflows = repo / ".github/workflows"
    workflows.mkdir(parents=True)
    (workflows / "ci.yml").write_text("name: CI\n", "utf-8")
    (workflows / "release.yml").write_text("name: Release\n", "utf-8")
    for command in (["add", "."], ["commit", "-q", "-m", "workflows"]):
        subprocess.run([*GIT, *command], cwd=repo, check=True)
    local = release.local_workflows(repo)
    assert set(local) == {"ci.yml", "release.yml"}

    # Identical tree on main: no drift.
    monkeypatch.setattr(release, "main_workflows", lambda _repo, _tok="": dict(local))
    assert release.workflow_drift(repo) == []

    # Modified ci.yml, added guard.yml on main, removed release.yml on main.
    remote = {"ci.yml": "0" * 40, "guard.yml": "1" * 40}
    monkeypatch.setattr(release, "main_workflows", lambda _repo, _tok="": remote)
    assert release.workflow_drift(repo) == ["ci.yml", "guard.yml", "release.yml"]

    # Network / API failure fails open.
    monkeypatch.setattr(release, "main_workflows", lambda _repo, _tok="": None)
    assert release.workflow_drift(repo) == []


@pytest.mark.parametrize(
    "case",
    [
        ("ocarina", "1.2.0", "gh workflow run pages.yml"),
        (
            "dashboard",
            "0.4.2",
            'bash tooling/check-dashboard.sh "@ocarina/dashboard@0.4.2"',
        ),
    ],
)
def test_recover_reports_workflow_drift_and_commands(
    repo: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    case: tuple[str, str, str],
) -> None:
    target, version, expected_cmd = case
    summary = repo / ".summary"
    monkeypatch.setenv("GITHUB_STEP_SUMMARY", str(summary))
    monkeypatch.setenv("GITHUB_RUN_ID", "53277696380")
    monkeypatch.setenv("GITHUB_SHA", "c927c05bbde5053c5e8878d68245627345b735f4")
    monkeypatch.setenv("GITHUB_ACTIONS", "true")
    monkeypatch.setattr(
        release, "workflow_drift", lambda _root, _repo, _tok: ["main_ci.yml"]
    )
    assert release.main(["recover", target, version], repo) == 0
    captured = capsys.readouterr()
    assert "::error::.github/workflows/ changed on main" in captured.out
    assert "main_ci.yml" in captured.out
    text = summary.read_text("utf-8")
    assert "main_ci.yml" in text
    assert "git switch --detach c927c05bbde5053c5e8878d68245627345b735f4" in text
    assert "gh run download 53277696380 -n packages -D dist" in text
    assert expected_cmd in text


def test_recover_without_workflow_drift_omits_drift_error(
    repo: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    summary = repo / ".summary"
    monkeypatch.setenv("GITHUB_STEP_SUMMARY", str(summary))
    monkeypatch.setenv("GITHUB_ACTIONS", "true")
    monkeypatch.setattr(release, "workflow_drift", lambda _root, _repo, _tok: [])
    assert release.main(["recover", "dashboard", "0.4.2"], repo) == 0
    assert "::error::" not in capsys.readouterr().out
    text = summary.read_text("utf-8")
    assert "Finish the release manually" in text
    assert "changed on `main`" not in text
