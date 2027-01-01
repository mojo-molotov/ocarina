"""A check that saw something else than what it expected.

The two values are kept apart from the message, and the run manifest writes them
as ``expected`` and ``actual``. Inherit from this error, or raise it:

Example:
    >>> msg = "Wrong total"
    >>> raise ComparisonError(msg, expected=12, actual=0)

"""


class ComparisonError(Exception):
    """What was expected and what was seen, each None when there is nothing to say."""

    def __init__(
        self, message: str = "", *, expected: object = None, actual: object = None
    ) -> None:
        """Keep both values as text."""
        super().__init__(message)
        self.expected = None if expected is None else str(expected)
        self.actual = None if actual is None else str(actual)


def comparison_of(error: object) -> dict[str, str | None]:
    """Give ``expected`` and ``actual`` of an error, None for any other one."""
    if isinstance(error, ComparisonError):
        return {"expected": error.expected, "actual": error.actual}
    return {"expected": None, "actual": None}
