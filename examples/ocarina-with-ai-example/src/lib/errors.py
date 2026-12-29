"""Custom exception types for CURA test assertions.

A failed check of a page object raises Ocarina's `PageVerificationError`, which is
retried. A confirmed defect of CURA raises a `KnownGapError`, which never is.
"""


class HttpErrorPageReachedError(Exception):
    """An HTTP error page is on screen instead of CURA. Retried."""


class KnownGapError(Exception):
    """A confirmed defect, listed in `IDENTIFIED_GAPS.md`. Never retried.

    It inherits directly from `Exception`, so that no parent class can bring it
    into `transient_errors` (`src/constants/transient_errors.py`). Retrying a
    deterministic finding burns attempts and makes the report look flaky: the red
    cell is the result.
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
