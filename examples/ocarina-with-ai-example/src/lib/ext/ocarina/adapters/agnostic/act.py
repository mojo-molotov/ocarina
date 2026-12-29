"""Act wrapper for CURA tests."""

import re
from contextlib import suppress
from typing import TYPE_CHECKING

from ocarina.dsl.testing_with_railway.constructors.create_act import create_act
from ocarina.railway.result import Fail

from lib.errors import HttpErrorPageReachedError, KnownGapError

if TYPE_CHECKING:
    from collections.abc import Callable

    from ocarina.custom_types.tpom import TPOM
    from ocarina.dsl.testing_with_railway.internals.action_chain import ActionStart

# "503 Service Unavailable" from a server, "Application error | Heroku" from the
# platform when CURA's dyno crashed or did not answer.
_ERROR_PAGE_TITLE = re.compile(r"\d{3}(?!\d)|Application error", re.IGNORECASE)


def act(pom: TPOM, action: Callable[[TPOM], TPOM]) -> ActionStart[TPOM]:
    """Wrap a POM action in the railway action chain.

    When it fails on an HTTP error page, the failure says so, and is retried.
    """

    def failure_hook(pom: TPOM, exc: Exception) -> Fail:
        if isinstance(exc, KnownGapError):
            return Fail(error=exc)
        with suppress(Exception):
            title = pom.get_current_title().strip()
            if _ERROR_PAGE_TITLE.match(title):
                http_error = HttpErrorPageReachedError(f"HTTP error page: {title}")
                http_error.__cause__ = exc
                return Fail(error=http_error)
        return Fail(error=exc)

    return create_act(pom, action, on_failure=failure_hook)
