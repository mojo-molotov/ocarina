"""Custom exception types for CURA test assertions."""


class BackForwardCacheExposureError(Exception):
    """Raised when the browser's back-forward cache exposes an authenticated view.

    After logout, a `back()` that restores a protected page from the browser's
    back-forward cache — confirmed by a forced reload that then redirects — is a
    real, deterministic cross-browser security finding, not a flake.

    It is deliberately a plain `Exception`, **not** a `selenium`
    `WebDriverException` subclass: that keeps it out of `transient_errors`
    (`src/constants/transient_errors.py`) so the test framework never
    auto-retries it. Retrying a deterministic browser behaviour just burns
    attempts and muddies the report — the red cell is the result. See CLAUDE.md
    "Confirming a back-forward-cache exposure" and `IDENTIFIED_GAPS.md`
    §B-BROWSER-1.
    """
