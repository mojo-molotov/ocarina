"""What happened at each attempt of a test."""

from dataclasses import dataclass
from typing import TYPE_CHECKING, Self, final

if TYPE_CHECKING:
    from collections.abc import Sequence
    from datetime import datetime

    from ocarina.custom_types.failure_cause import FailureCause
    from ocarina.custom_types.oc_test_layers import TestId, TestResult, TestSuiteResult
    from ocarina.dsl.testing.tags import Tags
    from ocarina.dsl.testing.test_copy import TestCopy


@final
@dataclass(frozen=True, slots=True, kw_only=True)
class Attempt:
    """One attempt of a test.

    Attributes:
        index:       1 for the first attempt.
        started_at:  UTC. The wait for a free driver is not counted.
        finished_at: UTC. After the teardown.
        error:       None when the attempt passed.
        cause:       None when the attempt passed.
        log_excerpt: End of the log, when another attempt followed: that log is
                     erased. None otherwise, or when the logger can't be read.
        log:         All of what this attempt wrote in the log, tracebacks too.
                     None when nothing was, or when the logger can't be read.

    """

    index: int
    started_at: datetime
    finished_at: datetime
    error: Exception | None = None
    cause: FailureCause | None = None
    log_excerpt: str | None = None
    log: str | None = None


@final
class RecordedResult(tuple["TestResult", int, "TestId"]):  # noqa: SLOT001 — a tuple can't have non-empty slots.
    """A ``TestSuiteResult`` that also carries the attempts and the tags.

    It is the same tuple of three as before, so that the code that unpacks or
    compares the results goes on working.
    """

    attempts: tuple[Attempt, ...]
    tags: Tags
    copy: TestCopy | None

    def __new__(  # noqa: PLR0913
        cls,
        result: TestResult,
        steps_count: int,
        test_id: TestId,
        *,
        attempts: Sequence[Attempt] = (),
        tags: Tags = frozenset(),
        copy: TestCopy | None = None,
    ) -> Self:
        """Build the tuple, then attach the rest."""
        self = super().__new__(cls, (result, steps_count, test_id))
        self.attempts = tuple(attempts)
        self.tags = tags
        self.copy = copy
        return self


def attempts_of(result: TestSuiteResult) -> tuple[Attempt, ...]:
    """Return the attempts of a result. Empty for a plain tuple or a skipped test."""
    return result.attempts if isinstance(result, RecordedResult) else ()


def tags_of(result: TestSuiteResult) -> Tags:
    """Return the tags of a result. Empty for a plain tuple."""
    return result.tags if isinstance(result, RecordedResult) else frozenset()


def copy_of(result: TestSuiteResult) -> TestCopy | None:
    """Return which copy of a test it is. None for the original, or a plain tuple."""
    return result.copy if isinstance(result, RecordedResult) else None


def is_retried(attempts: Sequence[Attempt]) -> bool:
    """Tell whether the test needed more than one attempt, whatever the reason."""
    return len(attempts) > 1


def is_flaky(attempts: Sequence[Attempt]) -> bool:
    """Tell whether the application or the test gave different answers.

    A crash of the browser never makes a test flaky. Neither does a test that
    fails each time with the same error: it is broken, not unstable.
    """
    if not any(attempt.cause == "app_or_test" for attempt in attempts[:-1]):
        return False
    if attempts[-1].error is None:
        return True
    errors = {type(a.error) for a in attempts if a.cause == "app_or_test"}
    return len(errors) > 1
