"""Unexpected result error."""

from typing import final


@final
class UnexpectedResultError(Exception):
    """The page is there and shows a wrong result.

    Never add it to the transient errors: a bug that shows up one time in three
    would pass at the second attempt, and nobody would see it.
    """
