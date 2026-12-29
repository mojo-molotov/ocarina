"""Prerequisites campaign — runs first as the cycle's smoke gate."""

from typing import TYPE_CHECKING

from lib.ext.ocarina.adapters.selenium.test_campaign import TestCampaign
from tests.suites.authentication.baseline import (
    create_authentication_baseline_suite,
)

if TYPE_CHECKING:
    from ocarina.custom_types.selenium.web_drivers_pool import SeleniumWebDriversPool


def create_prerequisites_campaign(
    *,
    drivers_pool: SeleniumWebDriversPool,
) -> TestCampaign:
    """Create the prerequisites campaign."""
    return TestCampaign(
        name="Prerequisites",
        suites=[
            create_authentication_baseline_suite(drivers_pool=drivers_pool),
        ],
        tags=["smoke", "auth"],
    )
