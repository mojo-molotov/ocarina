"""Authentication campaign — session management + failure modes."""

from typing import TYPE_CHECKING

from lib.ext.ocarina.adapters.selenium.test_campaign import TestCampaign
from tests.suites.authentication.failure_modes import (
    create_authentication_failure_modes_suite,
)
from tests.suites.authentication.session_management import (
    create_session_management_suite,
)

if TYPE_CHECKING:
    from ocarina.custom_types.selenium.web_drivers_pool import SeleniumWebDriversPool


def create_authentication_campaign(
    *,
    drivers_pool: SeleniumWebDriversPool,
) -> TestCampaign:
    """Create the authentication campaign."""
    return TestCampaign(
        name="Authentication",
        suites=[
            create_session_management_suite(drivers_pool=drivers_pool),
            create_authentication_failure_modes_suite(drivers_pool=drivers_pool),
        ],
        tags=["auth"],
    )
