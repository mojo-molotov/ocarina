"""Logger whose current log can be read back."""

from typing import Protocol, runtime_checkable


@runtime_checkable
class IReadableLog(Protocol):
    """Optional ability of a logger, on top of ``ILogger``.

    The log of a failed attempt is erased before the next one. A logger that can
    be read lets the test flow keep the end of it.
    """

    def read_log(self) -> str:
        """Return what was logged since the last cleanup. Empty when nothing."""
        ...
