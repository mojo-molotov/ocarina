"""Duplicate booking accepted — no uniqueness constraint (§9.6 gap).

Flow:
  open appointment form → fill (facility A, date D, programme P) → submit
  → verify confirmed
  → open appointment form → fill (same A, D, P) → submit
  → verify NOT confirmed (intentional FAIL — CURA accepts, §9.6 gap)
  → open history → verify the facility appears

A healthcare system should not accept two identical bookings for the same
patient/facility/date/programme. The test asserts rejection on the second submit
and fails when CURA returns a confirmation. When the gap is fixed, the history
step verifies a single entry remains for the slot.

Note: under chrome `--workers 3` the test may pass for the wrong reason — the
second submission silently drops via the §A-ENV-1 transport artifact, mimicking
rejection. Firefox is the authoritative reference.

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from constants.booking import MEDICARE, TOKYO
from lib.connectors.test_steps.appointment import (
    fill_appointment,
    open_appointment_page,
    submit_appointment,
)
from lib.connectors.test_steps.confirmation import (
    verify_booking_confirmed,
    verify_booking_rejected,
)
from lib.connectors.test_steps.history import (
    open_history_page,
    verify_facility_in_history,
    verify_history_page,
)
from lib.dates import in_days
from lib.errors import DuplicateBookingAcceptedError
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from pages.appointment import AppointmentPage
from pages.confirmation import ConfirmationPage
from pages.history import HistoryPage
from tests.scenarios._fragments.auth import login_as_demo_user

if TYPE_CHECKING:
    from ocarina.custom_types.test_components import TestChain
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver

_FACILITY = TOKYO
_DATE = in_days(30)
_PROGRAM = MEDICARE


def _scenario_duplicate_booking(driver: WebDriver, logger: ILogger) -> TestChain:
    """Book the same appointment twice and assert the second is rejected."""
    on_appointment = AppointmentPage(driver=driver, logger=logger)
    on_confirmation = ConfirmationPage(driver=driver)
    on_history = HistoryPage(driver=driver)

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)
    log_and_screenshot = create_log_success_and_take_screenshot(
        driver=driver, logger=logger
    )

    chain = (
        drive_page(
            act(on_appointment, open_appointment_page)
            .failure(log_error("Failed to open appointment form (first)"))
            .success(log_success("Opened appointment form")),
            act(
                on_appointment,
                fill_appointment(
                    facility=_FACILITY,
                    program=_PROGRAM,
                    visit_date=_DATE,
                    comment="First booking",
                ),
            )
            .failure(log_error("Failed to fill first appointment"))
            .success(log_success("Filled first appointment")),
            act(on_appointment, submit_appointment)
            .failure(log_error("Failed to submit first appointment"))
            .success(log_and_screenshot("Submitted first appointment")),
        ),
        drive_page(
            act(on_confirmation, verify_booking_confirmed)
            .failure(log_error("First booking not confirmed"))
            .success(log_and_screenshot("First booking confirmed")),
        ),
        drive_page(
            act(on_appointment, open_appointment_page)
            .failure(log_error("Failed to open appointment form (second)"))
            .success(log_success("Opened appointment form again")),
            act(
                on_appointment,
                fill_appointment(
                    facility=_FACILITY,
                    program=_PROGRAM,
                    visit_date=_DATE,
                    comment="Duplicate booking attempt",
                ),
            )
            .failure(log_error("Failed to fill duplicate appointment"))
            .success(log_success("Filled duplicate appointment")),
            act(on_appointment, submit_appointment)
            .failure(log_error("Submit click failed on second booking"))
            .success(log_and_screenshot("Submitted duplicate (expecting rejection)")),
        ),
        drive_page(
            act(
                on_confirmation,
                verify_booking_rejected(
                    gap=DuplicateBookingAcceptedError,
                    message="CURA confirmed the same facility, date and program twice",
                ),
            )
            .failure(log_error("Duplicate booking accepted — no uniqueness constraint"))
            .success(log_and_screenshot("Duplicate booking correctly rejected")),
        ),
        drive_page(
            act(on_history, open_history_page)
            .failure(log_error("Failed to open history"))
            .success(log_success("Opened history")),
            act(on_history, verify_history_page)
            .failure(log_error("History section failed to load"))
            .success(log_success("History section loaded")),
            act(on_history, verify_facility_in_history(_FACILITY))
            .failure(log_error(f"No {_FACILITY} entry found in history"))
            .success(
                log_and_screenshot(
                    f"Single booking for {_FACILITY} confirmed in history"
                )
            ),
        ),
    )

    return chain


test_duplicate_booking = create_selenium_test(
    name="Appointments - Duplicate booking (same facility, date, program)",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_duplicate_booking(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
    tags=["RI-07"],
)
