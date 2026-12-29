"""Logger that wants to know which test it is working for."""

from dataclasses import dataclass
from typing import Protocol, final, runtime_checkable


@final
@dataclass(frozen=True, slots=True, kw_only=True)
class LogScope:
    """What is running when a line is logged.

    Attributes:
        test:    (cycle, campaign, suite, test name).
        attempt: 1 for the first attempt.
        watcher: Name of the watcher that logs. None for the test itself.

    """

    test: tuple[str, ...]
    attempt: int
    watcher: str | None = None


@runtime_checkable
class IScopedLogger(Protocol):
    """Optional ability of a logger, on top of ``ILogger``.

    The taxonomy gives a place in the log tree. The scope adds the attempt, and
    ties a watcher to its test without reading names.
    """

    def set_scope(self, scope: LogScope) -> None:
        """Tell what the next lines are about."""
        ...
