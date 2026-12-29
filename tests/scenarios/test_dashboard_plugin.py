"""The bridge to the dashboard: it never breaks a run."""

# ruff: noqa: S101, D103

import sys
from typing import TYPE_CHECKING

import allure
import pytest

from ocarina.opinionated.loggers.event_logger import EventLogger, EventsLog
from ocarina.opinionated.loggers.muted_logger import MutedLogger
from ocarina.opinionated.plugins.reports.dashboard import generate_dashboard

if TYPE_CHECKING:
    from pathlib import Path


@allure.epic("Run manifest")  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature("Dashboard")  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", "integration")  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("Calls the tool, and says what went wrong")  # type: ignore[no-untyped-call,untyped-decorator]
@pytest.mark.parametrize(
    ("command", "timeout", "expected"),
    [
        (
            [sys.executable, "-c", "import sys; print(sys.argv[1:])"],
            30,
            [("info", "Plugin execution done. Output: ['{0}', '--output', '{1}']")],
        ),
        (
            [sys.executable, "-c", "import sys; sys.exit('no manifest, 100%')"],
            30,
            [
                ("warning", "no manifest, 100%"),
                ("error", "The dashboard failed (exit code 1)."),
            ],
        ),
        (
            [sys.executable, "-c", "import time; time.sleep(30)"],
            0.5,
            [("exception", "The dashboard could not be built.")],
        ),
        (
            ["no-such-program-here"],
            30,
            [("warning", "No dashboard: no-such-program-here is not installed.")],
        ),
    ],
    ids=["works", "fails", "too slow", "not installed"],
)
def test_bridge(
    tmp_path: Path,
    command: list[str],
    timeout: float,
    expected: list[tuple[str, str]],
) -> None:
    events = EventsLog()
    runs, site = tmp_path / "runs", tmp_path / "site"

    generate_dashboard(
        manifests_dir=runs,
        output_dir=site,
        logger=EventLogger(MutedLogger(), events=events),
        command=command,
        timeout=timeout,
    )

    found = [
        (event.kind, event.message.replace("\\\\", "\\")) for event in events.events
    ]
    assert found == [
        (kind, message.replace("{0}", str(runs)).replace("{1}", str(site)))
        for kind, message in expected
    ]
