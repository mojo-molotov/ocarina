"""Unexpected result error."""

from typing import final


@final
class UnexpectedResultError(Exception):
    """The page shows a wrong result, or refuses a step at every attempt.

    It needs a fault that was seen. Something that did not show up in time is a
    ``TransientError``. Never add this one to the transient errors: a wrong value
    that shows up one time in three would pass at the second attempt.
    """
