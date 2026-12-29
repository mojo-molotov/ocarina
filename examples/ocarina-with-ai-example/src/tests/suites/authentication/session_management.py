"""Session management suite — happy paths for an authenticated session."""

from typing import TYPE_CHECKING

from lib.ext.ocarina.adapters.selenium.test_suite import TestSuite
from tests.scenarios.login.logout import logout_tests
from tests.scenarios.login.post_logout_access import test_post_logout_access
from tests.scenarios.login.post_logout_bfcache_exposure import (
    test_post_logout_bfcache_exposure,
)
from tests.scenarios.login.post_logout_frenetic_navigation import (
    test_post_logout_frenetic_navigation,
)
from tests.scenarios.login.post_logout_server_invalidation import (
    test_post_logout_server_invalidation,
)
from tests.scenarios.login.rapid_logout_relogin import test_rapid_logout_relogin

if TYPE_CHECKING:
    from ocarina.custom_types.selenium.web_drivers_pool import SeleniumWebDriversPool


def create_session_management_suite(
    *,
    drivers_pool: SeleniumWebDriversPool,
) -> TestSuite:
    """Create the session management suite."""
    return TestSuite(
        name="Session management",
        tests=[
            *logout_tests,
            test_post_logout_access,
            test_post_logout_server_invalidation,
            test_post_logout_bfcache_exposure,
            test_post_logout_frenetic_navigation,
            test_rapid_logout_relogin,
        ],
        drivers_pool=drivers_pool,
        tags=["session"],
    )
