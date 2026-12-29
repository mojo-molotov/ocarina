"""Raised when a filter leaves nothing to run."""

from typing import final


@final
class NoTestSelectedError(ValueError):
    """No test of the cycle has any of the requested tags.

    An empty run has no failure: with a typo in ``--tag``, the CI would be green
    without a single test.
    """
