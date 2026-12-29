"""User journeys campaign — cross-feature end-to-end flows."""

from typing import TYPE_CHECKING

from lib.ext.ocarina.adapters.selenium.test_campaign import TestCampaign
from tests.suites.user_journeys import create_user_journeys_suite

if TYPE_CHECKING:
    from ocarina.custom_types.selenium.web_drivers_pool import SeleniumWebDriversPool


def create_user_journeys_campaign(
    *,
    drivers_pool: SeleniumWebDriversPool,
) -> TestCampaign:
    """Create the user journeys campaign."""
    return TestCampaign(
        name="User journeys",
        suites=[
            create_user_journeys_suite(drivers_pool=drivers_pool),
        ],
        tags=["journey"],
    )
