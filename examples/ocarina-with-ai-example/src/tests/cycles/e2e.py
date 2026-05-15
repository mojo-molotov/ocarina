"""CURA e2e test cycle.

Strategy:
  Smoke (Prerequisites: authentication baseline) runs first as a fail-fast
  gate. If it fails, the main campaigns are skipped — no point exercising
  booking, history, or journeys when basic auth is broken.

  Main campaigns (run after smoke passes):
    1. Authentication      — session management + failure modes
    2. Appointments        — booking variants + history
    3. Profile             — patient profile page
    4. User journeys       — cross-feature end-to-end flows
"""

from typing import TYPE_CHECKING

from ocarina.dsl.testing.oc_test_cycle import TestCycle

from tests.campaigns.appointments import create_appointments_campaign
from tests.campaigns.authentication import create_authentication_campaign
from tests.campaigns.prerequisites import create_prerequisites_campaign
from tests.campaigns.profile import create_profile_campaign
from tests.campaigns.user_journeys import create_user_journeys_campaign

if TYPE_CHECKING:
    from ocarina.custom_types.selenium.web_drivers_pool import (
        SeleniumWebDriversPool,
    )
    from selenium.webdriver.remote.webdriver import WebDriver


E2E_CYCLE_NAME = "CURA E2E"


def create_e2e_test_cycle(drivers_pool: SeleniumWebDriversPool) -> TestCycle[WebDriver]:
    """Create the CURA e2e test cycle."""
    return TestCycle(
        name=E2E_CYCLE_NAME,
        smoke_tests_campaigns=[
            create_prerequisites_campaign(drivers_pool=drivers_pool),
        ],
        campaigns=[
            create_authentication_campaign(drivers_pool=drivers_pool),
            create_appointments_campaign(drivers_pool=drivers_pool),
            create_profile_campaign(drivers_pool=drivers_pool),
            create_user_journeys_campaign(drivers_pool=drivers_pool),
        ],
    )
