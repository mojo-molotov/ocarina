"""The commit of the tests, read from git."""

# ruff: noqa: S101

import shutil
import subprocess
from typing import TYPE_CHECKING

from ocarina.opinionated.infra.suite_commit import get_suite_commit

if TYPE_CHECKING:
    from pathlib import Path

    import pytest


def _git(*args: str) -> str:
    git = shutil.which("git")
    assert git is not None
    options = ["user.name=t", "user.email=t@t", "commit.gpgsign=false"]
    identity = [part for option in options for part in ("-c", option)]
    done = subprocess.run(  # noqa: S603
        [git, *identity, *args], capture_output=True, text=True, check=True
    )
    return done.stdout.strip()


def test_commit_of_the_suite(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:  # noqa: D103
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("GIT_CEILING_DIRECTORIES", str(tmp_path.parent))
    assert get_suite_commit() is None

    _git("init", "--quiet")
    assert get_suite_commit() is None

    (tmp_path / "test_login.py").write_text("one")
    _git("add", "--all")
    _git("commit", "--quiet", "--message", "first")
    _git("tag", "1.0.0")
    head = _git("rev-parse", "HEAD")
    # The commit, even when a tag names it.
    assert get_suite_commit() == head

    (tmp_path / "test_login.py").write_text("two")
    assert get_suite_commit() == f"{head}-dirty"


def test_no_commit_without_git(monkeypatch: pytest.MonkeyPatch) -> None:  # noqa: D103
    monkeypatch.setattr(shutil, "which", lambda _: None)
    assert get_suite_commit() is None
