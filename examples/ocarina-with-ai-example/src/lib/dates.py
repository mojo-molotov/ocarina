"""Date helpers for test scenarios."""

from datetime import UTC, datetime, timedelta


def in_days(n: int) -> str:
    """Return today offset by n days, formatted as dd/mm/yyyy.

    Pass a negative value for past dates (e.g. in_days(-1) = yesterday).
    Evaluation is always at call time, so module-level constants computed
    from this function are stable for the duration of a single test run.
    """
    return (datetime.now(tz=UTC) + timedelta(days=n)).strftime("%d/%m/%Y")
