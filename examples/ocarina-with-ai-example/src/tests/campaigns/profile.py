"""Profile campaign — patient profile page."""

from typing import TYPE_CHECKING

from lib.ext.ocarina.adapters.selenium.test_campaign import TestCampaign
from tests.suites.profile import create_profile_suite

if TYPE_CHECKING:
    from ocarina.custom_types.selenium.web_drivers_pool import SeleniumWebDriversPool


def create_profile_campaign(
    *,
    drivers_pool: SeleniumWebDriversPool,
) -> TestCampaign:
    """Create the profile campaign."""
    return TestCampaign(
        name="Profile",
        suites=[create_profile_suite(drivers_pool=drivers_pool)],
        tags=["profile"],
    )
