"""Custom exception types for CURA test assertions.

Three causes, three errors:

- something did not arrive in time: Ocarina's `PageVerificationError`, retried;
- the page shows a wrong result: `UnexpectedResultError`, never retried;
- CURA has this defect, and we know it: a `KnownGapError`, never retried.
"""

from ocarina.custom_errors.test_framework.comparison import ComparisonError


class HttpErrorPageReachedError(Exception):
    """An HTTP error page is on screen instead of CURA. Retried."""


class UnexpectedResultError(ComparisonError):
    """The page shows a wrong result. Never retried.

    A wrong clinic, a missing booking, a page still open after logout: a fault that
    was seen on screen. A timeout alone proves nothing. A second
    attempt that passes would hide a defect that comes and goes. It inherits
    from `ComparisonError`, for the same reason as `KnownGapError`.
    """


class KnownGapError(ComparisonError):
    """A confirmed defect, listed in `IDENTIFIED_GAPS.md`. Never retried.

    It inherits from `ComparisonError`, which is not transient: no parent class
    can bring it into `transient_errors` (`src/constants/transient_errors.py`).
    Retrying a deterministic finding burns attempts and makes the report look
    flaky: the red cell is the result.
    """


class PastDateBookingAcceptedError(KnownGapError):
    """CURA confirmed a booking for a day that has already passed."""


class DuplicateBookingAcceptedError(KnownGapError):
    """CURA confirmed the same facility, date and program twice."""


class OverlappingBookingAcceptedError(KnownGapError):
    """CURA confirmed two remote facilities on the same day."""


class HistoryNotSortedByDateError(KnownGapError):
    """CURA lists the history in the order of submission, not by visit date."""


class BackForwardCacheExposureError(KnownGapError):
    """The browser's back-forward cache showed an authenticated view after logout.

    Confirmed by a forced reload that then redirects: the server is right, only
    the cache exposed the page. See CLAUDE.md, "Confirming a back-forward-cache
    exposure", and `IDENTIFIED_GAPS.md` §B-BROWSER-1.
    """
