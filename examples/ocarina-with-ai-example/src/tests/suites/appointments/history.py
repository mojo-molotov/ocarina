"""Appointment history suite."""

from typing import TYPE_CHECKING

from lib.ext.ocarina.adapters.selenium.test_suite import TestSuite
from tests.scenarios.history.empty_history import test_empty_history
from tests.scenarios.history.view_history import test_view_history

if TYPE_CHECKING:
    from ocarina.custom_types.selenium.web_drivers_pool import SeleniumWebDriversPool


def create_history_suite(*, drivers_pool: SeleniumWebDriversPool) -> TestSuite:
    """Create the appointment history suite."""
    return TestSuite(
        name="History",
        tests=[test_empty_history, test_view_history],
        drivers_pool=drivers_pool,
        tags=["history"],
    )
