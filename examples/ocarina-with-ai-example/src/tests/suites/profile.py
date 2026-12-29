"""Profile suite — authenticated page access."""

from typing import TYPE_CHECKING

from lib.ext.ocarina.adapters.selenium.test_suite import TestSuite
from tests.scenarios.profile.view_profile import test_view_profile

if TYPE_CHECKING:
    from ocarina.custom_types.selenium.web_drivers_pool import SeleniumWebDriversPool


def create_profile_suite(*, drivers_pool: SeleniumWebDriversPool) -> TestSuite:
    """Create the profile suite."""
    return TestSuite(
        name="Profile access",
        tests=[test_view_profile],
        drivers_pool=drivers_pool,
    )
