"""Appointment booking suite (data-driven happy paths + per-scenario gap/edge tests)."""

from typing import TYPE_CHECKING

from lib.ext.ocarina.adapters.selenium.test_suite import TestSuite
from tests.scenarios.appointment.book_appointments import book_appointment_tests
from tests.scenarios.appointment.duplicate_booking import test_duplicate_booking
from tests.scenarios.appointment.enter_on_visit_date_no_submit import (
    test_enter_on_visit_date_no_submit,
)
from tests.scenarios.appointment.missing_visit_date_validation import (
    test_missing_visit_date_validation,
)
from tests.scenarios.appointment.overlapping_appointments import (
    test_overlapping_appointments,
)
from tests.scenarios.appointment.past_date_booking import test_past_date_booking
from tests.scenarios.appointment.saturation_booking import test_saturation_booking
from tests.scenarios.appointment.server_side_date_bypass import (
    test_server_side_date_bypass,
)

if TYPE_CHECKING:
    from ocarina.custom_types.selenium.web_drivers_pool import SeleniumWebDriversPool


def create_booking_suite(*, drivers_pool: SeleniumWebDriversPool) -> TestSuite:
    """Create the appointment booking suite."""
    return TestSuite(
        name="Booking",
        tests=[
            *book_appointment_tests,
            test_missing_visit_date_validation,
            test_enter_on_visit_date_no_submit,
            test_server_side_date_bypass,
            test_past_date_booking,
            test_duplicate_booking,
            test_overlapping_appointments,
            test_saturation_booking,
        ],
        drivers_pool=drivers_pool,
    )
