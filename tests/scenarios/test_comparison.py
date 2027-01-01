"""What a check expected, and what it saw."""

# ruff: noqa: S101

from datetime import UTC, datetime

from ocarina.custom_errors.test_framework.comparison import (
    ComparisonError,
    comparison_of,
)
from ocarina.dsl.testing.attempts import Attempt
from ocarina.opinionated.plugins.reports.results_to_json import retry_to_serializable

_NOTHING = {"expected": None, "actual": None}


class _WrongTotalError(ComparisonError):
    pass


def test_the_values_are_kept_as_text_apart_from_the_message() -> None:  # noqa: D103
    error = _WrongTotalError("Wrong total", expected=12, actual=0)
    assert str(error) == "Wrong total"
    assert comparison_of(error) == {"expected": "12", "actual": "0"}


def test_an_empty_value_is_not_a_missing_one() -> None:  # noqa: D103
    error = ComparisonError("Wrong comment", expected="hello", actual="")
    assert comparison_of(error) == {"expected": "hello", "actual": ""}


def test_other_errors_compare_nothing() -> None:  # noqa: D103
    assert comparison_of(ComparisonError("Refused")) == _NOTHING
    assert comparison_of(ValueError("no")) == _NOTHING
    assert comparison_of(None) == _NOTHING


def test_a_retried_attempt_says_what_it_compared() -> None:  # noqa: D103
    now = datetime.now(UTC)
    attempt = Attempt(
        index=1,
        started_at=now,
        finished_at=now,
        cause="app_or_test",
        error=ComparisonError("Wrong total", expected=12, actual=0),
        log_excerpt=None,
    )
    written = retry_to_serializable(attempt)
    assert (written["expected"], written["actual"]) == ("12", "0")
