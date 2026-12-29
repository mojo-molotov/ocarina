"""Sort the failures: a dead browser on one side, the application on the other."""

from typing import TYPE_CHECKING

from ocarina.custom_errors.test_framework.driver_died import DriverDiedError
from ocarina.infra.drivers_pool import WarmupTimeoutError

if TYPE_CHECKING:
    from collections.abc import Iterator

    from ocarina.custom_types.failure_cause import FailureCause, IsInfraCrash

_ALWAYS_INFRA = (DriverDiedError, WarmupTimeoutError)


def _with_causes(exc: BaseException) -> Iterator[BaseException]:
    """Yield *exc*, then what it was explicitly raised from."""
    seen: set[int] = set()
    current: BaseException | None = exc
    while current is not None and id(current) not in seen:
        seen.add(id(current))
        yield current
        current = current.__cause__


def classify_failure(
    exc: BaseException, *, is_infra_crash: IsInfraCrash | None = None
) -> FailureCause:
    """Return the cause of a failure.

    The errors in ``raise ... from`` count too: a page object often raises its own
    error from the driver's one.

    When in doubt, the answer is ``app_or_test``: a crash taken for a flaky test
    costs a look at the logs, a flaky test taken for a crash is never looked at.

    Args:
        exc:            The error of the attempt.
        is_infra_crash: The adapter's own test, on top of ``DriverDiedError`` and
                        ``WarmupTimeoutError``.

    """
    for error in _with_causes(exc):
        if isinstance(error, _ALWAYS_INFRA):
            return "infra_crash"
        if is_infra_crash is not None and is_infra_crash(error):
            return "infra_crash"
    return "app_or_test"
