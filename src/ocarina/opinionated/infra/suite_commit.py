"""Find the commit of the tests that are running, for the run manifest."""

import shutil
import subprocess


def get_suite_commit() -> str | None:
    """Give the commit of the repository that the run starts in.

    ``-dirty`` follows it when tracked files have changes that are not committed.
    None without git, without a repository or without a first commit.
    """
    git = shutil.which("git")
    if git is None:
        return None
    try:
        described = subprocess.run(  # noqa: S603
            [git, "describe", "--always", "--dirty", "--abbrev=40", "--exclude=*"],
            capture_output=True,
            text=True,
            check=True,
            timeout=10,
        )
    except OSError, subprocess.SubprocessError:
        return None
    return described.stdout.strip() or None
