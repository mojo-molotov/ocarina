"""Hand the run manifests over to the dashboard, a separate Node.js tool.

Ocarina does not need Node.js. Without the dashboard, this plugin says so and the run
goes on. It only runs the version that the project has installed, with
``npm install --save-dev @ocarina/dashboard``: it never asks the npm registry.

Example:
    # One plugin after the other: the dashboard reads the manifest.
    >>> def report(results):
    ...     generate_run_manifest(results=results, output_dir=runs, ...)
    ...     generate_dashboard(manifests_dir=runs, output_dir=site, logger=logger)

"""

import shutil
import subprocess
from pathlib import Path
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Sequence

    from ocarina.ports.ilogger import ILogger


def _installed() -> str | None:
    """Find the dashboard in the project's ``node_modules``, or in a parent's."""
    here = Path.cwd()
    for folder in (here, *here.parents):
        bin_folder = folder / "node_modules" / ".bin"
        if found := shutil.which("ocarina-dashboard", path=str(bin_folder)):
            return found
    return None


def generate_dashboard(  # noqa: PLR0913
    *,
    manifests_dir: Path,
    output_dir: Path,
    logger: ILogger,
    options: Sequence[str] = (),
    command: Sequence[str] | None = None,
    timeout: float = 300,
) -> None:
    """Build the static site of the runs.

    Args:
        manifests_dir: Where ``generate_run_manifest`` writes.
        output_dir:    Where the site goes. The latest runs stay there, 5 by
                       default: see ``--keep``.
        logger:        Logger for progress and error reporting.
        options:       ``--keep``, ``--keep-days``, ``--keep-mb``, ``--theme``,
                       ``--locale``, ``--rtl``, ``--note`` or ``--no-copy-badges``.
        command:       Another way to call the dashboard. Default: the version in
                       the project's ``node_modules``.
        timeout:       Seconds before giving up. Default: 300.

    """
    if command is None:
        program, arguments, executable = "@ocarina/dashboard", [], _installed()
    else:
        program, *arguments = command
        executable = shutil.which(program)
    if executable is None:
        msg = f"No dashboard: {program} is not installed."
        logger.warning(msg)
        return
    try:
        done = subprocess.run(  # noqa: S603 — the project chooses the command.
            [
                executable,
                *arguments,
                str(manifests_dir),
                "--output",
                str(output_dir),
                *options,
            ],
            capture_output=True,
            check=False,
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
        )
    except (OSError, subprocess.TimeoutExpired) as exc:
        logger.exception("The dashboard could not be built.", exc=exc)
        return

    if done.stderr.strip():
        logger.warning(done.stderr.strip())
    if done.returncode != 0:
        msg = f"The dashboard failed (exit code {done.returncode})."
        logger.error(msg)
        return
    msg = f"Plugin execution done. Output: {done.stdout.strip()}"
    logger.info(msg)
