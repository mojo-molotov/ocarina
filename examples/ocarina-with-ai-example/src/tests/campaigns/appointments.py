"""Appointments campaign — booking + history."""

from typing import TYPE_CHECKING

from lib.ext.ocarina.adapters.selenium.test_campaign import TestCampaign
from tests.suites.appointments.booking import create_booking_suite
from tests.suites.appointments.history import create_history_suite

if TYPE_CHECKING:
    from ocarina.custom_types.selenium.web_drivers_pool import SeleniumWebDriversPool


def create_appointments_campaign(
    *,
    drivers_pool: SeleniumWebDriversPool,
) -> TestCampaign:
    """Create the appointments campaign."""
    return TestCampaign(
        name="Appointments",
        suites=[
            create_booking_suite(drivers_pool=drivers_pool),
            create_history_suite(drivers_pool=drivers_pool),
        ],
    )
