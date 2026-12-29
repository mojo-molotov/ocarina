"""User journeys suite — cross-feature end-to-end flows."""

from typing import TYPE_CHECKING

from lib.ext.ocarina.adapters.selenium.test_suite import TestSuite
from tests.scenarios.journey.book_and_verify_history import (
    test_book_and_verify_history,
)
from tests.scenarios.journey.history_ordering import test_history_ordering
from tests.scenarios.journey.sidebar_login_navigation import (
    test_sidebar_login_navigation,
)
from tests.scenarios.journey.sidebar_navigation import test_sidebar_navigation

if TYPE_CHECKING:
    from ocarina.custom_types.selenium.web_drivers_pool import SeleniumWebDriversPool


def create_user_journeys_suite(*, drivers_pool: SeleniumWebDriversPool) -> TestSuite:
    """Create the user journeys suite."""
    return TestSuite(
        name="Cross-feature flows",
        tests=[
            test_book_and_verify_history,
            test_history_ordering,
            test_sidebar_navigation,
            test_sidebar_login_navigation,
        ],
        drivers_pool=drivers_pool,
    )
