"""Retry-loop orchestration for a single test.

TestFlow owns the retry/backoff policy and driver acquisition.
It delegates the actual execution of each attempt to TestExecutor.
"""

import time
from datetime import UTC, datetime
from typing import TYPE_CHECKING, final

from ocarina.custom_errors.test_framework.driver_died import DriverDiedError
from ocarina.dsl.testing.attempts import Attempt, RecordedResult
from ocarina.dsl.testing.classify_failure import classify_failure
from ocarina.ports.ireadable_log import IReadableLog
from ocarina.ports.iscoped_logger import IScopedLogger, LogScope

if TYPE_CHECKING:
    from ocarina.custom_types.failure_cause import IsInfraCrash
    from ocarina.custom_types.thunk import Thunk
    from ocarina.dsl.testing.internals.test_executor import TestExecutor
    from ocarina.dsl.testing.oc_test import Test
    from ocarina.dsl.testing.tags import Tags
    from ocarina.infra.act_counter import ActCounter
    from ocarina.infra.drivers_pool import WebDriversPool
    from ocarina.ports.ilogger import ILogger

_DEFAULT_MAX_RETRIES = 8
_LOG_EXCERPT_LINES = 50


def _read_log(logger: ILogger) -> str:
    """Return the log. Empty when it can't be read: a report never fails a test."""
    if not isinstance(logger, IReadableLog):
        return ""
    try:
        return logger.read_log()
    except OSError, UnicodeError:
        return ""


@final
class TestFlow[Driver]:
    """Retry loop for a single test.

    Responsibilities:
        - Acquire / release a driver for each attempt via the pool.
        - Build the two loggers (with/without taxonomy) per attempt.
        - Apply the retry policy: backoff, max attempts, setup-failure tracking.
        - Delegate actual execution to TestExecutor.

    It knows nothing about concurrency or test-suite aggregation — that belongs
    to TestSuite.

    Retry policy:
        total_attempts = 1 + max_retries
        After a transient failure the flow sleeps `attempt` seconds (linear
        backoff) then retries.  If setup fails on every attempt the test is
        treated as skipped.
    """

    def __init__(  # noqa: PLR0913
        self,
        *,
        executor: TestExecutor[Driver],
        drivers_pool: WebDriversPool[Driver],
        create_logger: Thunk[ILogger],
        act_counter: ActCounter,
        cycle_name: str,
        campaign_name: str,
        suite_name: str,
        max_retries: int = _DEFAULT_MAX_RETRIES,
        is_infra_crash: IsInfraCrash | None = None,
    ) -> None:
        """Initialize the flow.

        Args:
            executor:       TestExecutor that handles one attempt.
            drivers_pool:   Thread-safe pool; one driver is acquired per attempt.
            create_logger:  Factory called to produce a fresh logger per attempt.
            act_counter:    Shared counter reset before each attempt.
            cycle_name:     Taxonomy level injected into the scoped logger.
            campaign_name:  Taxonomy level injected into the scoped logger.
            suite_name:     Taxonomy level injected into the scoped logger.
            max_retries:    Number of *additional* attempts after the first one.
                            Total attempts = 1 + max_retries. Default: 8.
            is_infra_crash: Recognises a dead browser. Sorts the failed attempts,
                            never decides of a retry.

        """
        self._executor = executor
        self._drivers_pool = drivers_pool
        self._create_logger = create_logger
        self._act_counter = act_counter
        self._cycle_name = cycle_name
        self._campaign_name = campaign_name
        self._suite_name = suite_name
        self._max_retries = max_retries
        self._is_infra_crash = is_infra_crash

    def _record(  # noqa: PLR0913
        self,
        index: int,
        *,
        started_at: datetime,
        error: Exception | None,
        logger: ILogger,
        log_start: int,
        retried: bool,
    ) -> Attempt:
        """Describe the attempt that has just finished, before its log is erased."""
        log = _read_log(logger)[log_start:]
        excerpt = "\n".join(log.splitlines()[-_LOG_EXCERPT_LINES:])
        return Attempt(
            index=index,
            started_at=started_at,
            finished_at=datetime.now(UTC),
            error=error,
            cause=(
                None
                if error is None
                else classify_failure(error, is_infra_crash=self._is_infra_crash)
            ),
            log_excerpt=(excerpt or None) if retried else None,
            log=log or None,
        )

    def run(self, test: Test[Driver], *, tags: Tags = frozenset()) -> RecordedResult:
        """Execute *test* with retry. Returns (TestResult, steps_count, test_id).

        Skipped tests and all-setup-failure tests return (None, -1, test_id).
        The attempts and the tags are on the result, see ``RecordedResult``.
        """
        max_attempts = 1 + self._max_retries
        setup_failures = 0
        last_steps_count = -1
        last_result = None
        attempts: list[Attempt] = []

        taxonomy = (self._cycle_name, self._campaign_name, self._suite_name, test.name)
        logger_with_taxonomy = self._create_logger().set_domain_taxonomy(taxonomy)
        logger_without_taxonomy = self._create_logger()

        for attempt in range(1, max_attempts + 1):
            self._act_counter.reset()
            scope = LogScope(test=taxonomy, attempt=attempt)
            for logger in (logger_with_taxonomy, logger_without_taxonomy):
                if isinstance(logger, IScopedLogger):
                    logger.set_scope(scope)
            # A log folder used twice still has the lines of the run before.
            log_start = len(_read_log(logger_with_taxonomy))
            started_at = datetime.now(UTC)

            try:
                with self._drivers_pool.acquire() as driver:
                    started_at = datetime.now(UTC)
                    outcome = self._executor.execute(
                        test,
                        driver=driver,
                        taxonomy=taxonomy,
                        logger_with_taxonomy=logger_with_taxonomy,
                        logger_without_taxonomy=logger_without_taxonomy,
                        attempt=attempt,
                        max_attempts=max_attempts,
                    )
            except DriverDiedError as exc:
                # The driver died at acquisition: a boot timeout, or the owner
                # thread couldn't even be spawned (resource exhaustion). Drivers
                # are never reused, so a fresh attempt may boot cleanly — retry.
                will_retry = attempt < max_attempts
                if will_retry:
                    msg = (
                        f"{test.name} -- Driver died on acquisition"
                        f" (attempt {attempt}/{max_attempts}): {exc}"
                    )
                    logger_with_taxonomy.warning(msg)
                attempts.append(
                    self._record(
                        attempt,
                        started_at=started_at,
                        error=exc,
                        logger=logger_with_taxonomy,
                        log_start=log_start,
                        retried=will_retry,
                    )
                )
                if will_retry:
                    logger_with_taxonomy.cleanup()
                    time.sleep(attempt)
                    continue
                # Every attempt failed to even produce a driver: the test never
                # ran. That is an environmental/infra failure, not a test
                # failure — SKIP it (None), mirroring the all-setup-failed path.
                msg = (
                    f"{test.name} — Skipped: could not acquire a driver on any"
                    f" of {max_attempts} attempts ({exc})."
                )
                logger_with_taxonomy.warning(msg)
                return RecordedResult(
                    None, -1, test.test_id, attempts=attempts, tags=tags, copy=test.copy
                )

            if outcome.skipped:
                return RecordedResult(None, -1, test.test_id, tags=tags, copy=test.copy)

            # A failed setup always asks for a retry, even on the last attempt.
            will_retry = outcome.should_retry and attempt < max_attempts
            attempts.append(
                self._record(
                    attempt,
                    started_at=started_at,
                    error=outcome.error,
                    logger=logger_with_taxonomy,
                    log_start=log_start,
                    retried=will_retry,
                )
            )

            if outcome.setup_failed:
                setup_failures += 1

            last_result = outcome.result
            last_steps_count = outcome.steps_count

            if will_retry:
                logger_with_taxonomy.cleanup()
                time.sleep(attempt)
                continue

            break

        if setup_failures >= max_attempts:
            msg = (
                f"{test.name} — Skipped: setup failed on all"
                f" {max_attempts} attempts. Fix the setup before retrying."
            )
            logger_with_taxonomy.warning(msg)
            return RecordedResult(
                None, -1, test.test_id, attempts=attempts, tags=tags, copy=test.copy
            )

        self._act_counter.reset()
        return RecordedResult(
            last_result,
            last_steps_count,
            test.test_id,
            attempts=attempts,
            tags=tags,
            copy=test.copy,
        )
