"""What identifies this run, and what it records for the run manifest."""

from pathlib import Path
from typing import TYPE_CHECKING, Final

from ocarina.opinionated.infra.run_id import create_run_id
from ocarina.opinionated.loggers.create_matching_logger import create_matching_logger
from ocarina.opinionated.loggers.event_logger import EventLogger, EventsLog

if TYPE_CHECKING:
    from ocarina.opinionated.loggers.custom_types.supported_loggers import (
        SupportedLogger,
    )
    from ocarina.ports.ilogger import ILogger

RUN_ID: Final[str] = create_run_id()
EVENTS_FILE: Final[Path] = Path.cwd() / ".reports" / "events" / f"{RUN_ID}.jsonl"
EVENTS: Final[EventsLog] = EventsLog(EVENTS_FILE)


def create_recording_logger(mode: SupportedLogger) -> ILogger:
    """Create the logger of a test: the usual one, which also records its events."""
    return EventLogger(create_matching_logger(mode), events=EVENTS)
