"""A copy of a test, that a suite adds to keep every worker busy."""

from dataclasses import dataclass
from typing import final


@final
@dataclass(frozen=True, slots=True, kw_only=True)
class TestCopy:
    """Which copy of a test it is.

    Attributes:
        number:    1 for the first copy. The original is not a copy.
        indicator: What the name of the copy starts with, such as ``[COPY 1]``.

    """

    number: int
    indicator: str
