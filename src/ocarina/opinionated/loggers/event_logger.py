"""Record what the loggers say as structured events, one JSON object per line.

``EventLogger`` wraps any other logger: the terminal and the log files do not
change. ``EventsLog`` is shared by all the loggers of a run.

Example:
    >>> events = EventsLog(Path(".reports") / f"{run_id}.jsonl")
    >>> create_logger = lambda: EventLogger(
    ...     create_matching_logger("terminal+file"), events=events
    ... )

One line of the file:
    {
      "at": "2026-01-31T10:00:00.123456+00:00",
      "worker": "ThreadPoolExecutor-0_1",
      "taxonomy": ["Cycle", "Campaign", "Suite", "Test"],
      "test": ["Cycle", "Campaign", "Suite", "Test"],   # null outside a test
      "attempt": 1,                                     # null outside a test
      "watcher": null,
      "step": 3,                                        # null in a watcher
      "kind": "success",
      "message": "Opened the page!",
      "path": null,                                     # of a screenshot
      "error_type": null,
      "error_message": null
    }

The log file of a failed attempt is erased before the next one. Its events stay.

"""

import json
import threading
from dataclasses import asdict, dataclass
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any, Literal, Self, final

from ocarina.infra.screenshotter import SCREENSHOT_SUCCESS_PREFIX
from ocarina.opinionated.infra.act_counter import ActCounter
from ocarina.ports.ilogger import ILogger
from ocarina.ports.ireadable_log import IReadableLog

if TYPE_CHECKING:
    from pathlib import Path

    from ocarina.custom_types.thunk import Thunk
    from ocarina.ports.iscoped_logger import LogScope

type EventKind = Literal[
    "critical",
    "debug",
    "error",
    "exception",
    "info",
    "raw",
    "screenshot",
    "success",
    "test_name",
    "warning",
]


@final
@dataclass(frozen=True, slots=True, kw_only=True)
class Event:
    """One line of the events file. See the module's docstring."""

    at: datetime
    worker: str
    taxonomy: tuple[str, ...]
    test: tuple[str, ...] | None
    attempt: int | None
    watcher: str | None
    step: int | None
    kind: EventKind
    message: str
    path: str | None = None
    error_type: str | None = None
    error_message: str | None = None

    def to_json(self) -> str:
        """Return the event as one line of JSON."""
        return json.dumps(asdict(self) | {"at": self.at.isoformat()})


@final
class EventsLog:
    """The events of a run, in the order they came. Thread-safe."""

    def __init__(self, path: Path | None = None) -> None:
        """Initialize the log.

        Args:
            path: JSONL file, written line after line: a run that is killed leaves
                  a readable file. None keeps the events in memory only.

        """
        self._path = path
        self._lock = threading.Lock()
        self._events: list[Event] = []

    @property
    def events(self) -> tuple[Event, ...]:
        """Everything recorded so far."""
        with self._lock:
            return tuple(self._events)

    def append(self, event: Event) -> None:
        """Record an event."""
        with self._lock:
            self._events.append(event)
            if self._path is None:
                return
            self._path.parent.mkdir(parents=True, exist_ok=True)
            with self._path.open("a", encoding="utf-8") as f:
                f.write(f"{event.to_json()}\n")


@final
class EventLogger(ILogger):
    """Pass everything to another logger, and record it."""

    def __init__(
        self,
        logger: ILogger,
        *,
        events: EventsLog,
        get_step: Thunk[int] | None = None,
    ) -> None:
        """Initialize the logger.

        Args:
            logger:   The logger that does the usual work.
            events:   Where the events go. Shared by all the loggers of a run.
            get_step: Returns the number of acts started in the current thread.
                      Default: Ocarina's own counter.

        """
        self._logger = logger
        self._events = events
        self._get_step = get_step or ActCounter().get
        self._taxonomy: tuple[str, ...] = ()
        self._scope: LogScope | None = None

    def _record(
        self, kind: EventKind, msg: str, args: tuple[Any, ...], exc: object = None
    ) -> None:
        message = msg % args if args else msg
        path = None
        if kind == "info" and message.startswith(SCREENSHOT_SUCCESS_PREFIX):
            kind = "screenshot"
            path = message.removeprefix(SCREENSHOT_SUCCESS_PREFIX)

        scope = self._scope
        in_test = scope is not None and scope.watcher is None
        self._events.append(
            Event(
                at=datetime.now(UTC),
                worker=threading.current_thread().name,
                taxonomy=self._taxonomy,
                test=scope.test if scope else None,
                attempt=scope.attempt if scope else None,
                watcher=scope.watcher if scope else None,
                step=self._get_step() if in_test else None,
                kind=kind,
                message=message,
                path=path,
                error_type=type(exc).__name__ if exc is not None else None,
                error_message=str(exc) if exc is not None else None,
            )
        )

    def set_scope(self, scope: LogScope) -> None:
        """Tell which test, attempt and watcher the next lines are about."""
        self._scope = scope

    def set_prefix(self, prefix_thunk: Thunk[str]) -> Self:
        """Set the prefix of the other logger. The events have their own fields."""
        self._logger.set_prefix(prefix_thunk)
        return self

    def set_domain_taxonomy(self, taxonomy: tuple[str, ...]) -> Self:
        """Set the taxonomy, here and in the other logger."""
        self._taxonomy = taxonomy
        self._logger.set_domain_taxonomy(taxonomy)
        return self

    def raw(self, *args, **kwargs) -> None:
        """Log without formatting."""
        self._logger.raw(*args, **kwargs)
        self._record("raw", " ".join(map(str, args)), ())

    def critical(self, msg: str, *args, exc: Exception | None = None, **kwargs) -> None:
        """Log a critical message."""
        self._logger.critical(msg, *args, exc=exc, **kwargs)
        self._record("critical", msg, args, exc)

    def error(self, msg: str, *args, exc: Exception | None = None, **kwargs) -> None:
        """Log an error."""
        self._logger.error(msg, *args, exc=exc, **kwargs)
        self._record("error", msg, args, exc)

    def warning(self, msg: str, *args, exc: Exception | None = None, **kwargs) -> None:
        """Log a warning."""
        self._logger.warning(msg, *args, exc=exc, **kwargs)
        self._record("warning", msg, args, exc)

    def info(self, msg: str, *args, exc: Exception | None = None, **kwargs) -> None:
        """Log an information, or the path of a screenshot."""
        self._logger.info(msg, *args, exc=exc, **kwargs)
        self._record("info", msg, args, exc)

    def debug(self, msg: str, *args, exc: Exception | None = None, **kwargs) -> None:
        """Log a debug message."""
        self._logger.debug(msg, *args, exc=exc, **kwargs)
        self._record("debug", msg, args, exc)

    def test_name(
        self, msg: str, *args, exc: Exception | None = None, **kwargs
    ) -> None:
        """Log the name of a test that starts."""
        self._logger.test_name(msg, *args, exc=exc, **kwargs)
        self._record("test_name", msg, args, exc)

    def success(self, msg: str, *args, exc: Exception | None = None, **kwargs) -> None:
        """Log a success."""
        self._logger.success(msg, *args, exc=exc, **kwargs)
        self._record("success", msg, args, exc)

    def exception(
        self, msg: str, *args, exc: Exception | None = None, **kwargs
    ) -> None:
        """Log an exception."""
        self._logger.exception(msg, *args, exc=exc, **kwargs)  # noqa: LOG004
        self._record("exception", msg, args, exc)

    def read_log(self) -> str:
        """Return the log of the other logger. Empty when it can't be read."""
        if isinstance(self._logger, IReadableLog):
            return self._logger.read_log()
        return ""

    def cleanup(self) -> None:
        """Clean the other logger up. The events stay."""
        self._logger.cleanup()
