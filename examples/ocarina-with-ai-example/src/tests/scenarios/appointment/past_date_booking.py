"""Past-date booking accepted — no temporal validation (§9.7 gap).

Flow:
  open appointment form → fill (facility, program, comment, date = yesterday) → submit
  → verify NOT confirmed
  (intentional FAIL — CURA accepts past dates, §9.7 gap)

A healthcare scheduling system must not accept bookings for dates that have
already passed. CURA performs no temporal validation: yesterday's date is
accepted and a confirmation is returned. The test asserts rejection and fails
when the confirmation appears.

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from constants.booking import HONGKONG, MEDICARE
from lib.connectors.test_steps.appointment import (
    fill_appointment,
    open_appointment_page,
    submit_appointment,
)
from lib.connectors.test_steps.confirmation import verify_booking_rejected
from lib.dates import in_days
from lib.errors import PastDateBookingAcceptedError
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from pages.appointment import AppointmentPage
from pages.confirmation import ConfirmationPage
from tests.scenarios._fragments.auth import login_as_demo_user

if TYPE_CHECKING:
    from ocarina.custom_types.test_components import TestChain
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


def _scenario_past_date_booking(driver: WebDriver, logger: ILogger) -> TestChain:
    """Submit an appointment with yesterday's date and assert rejection."""
    on_appointment = AppointmentPage(driver=driver, logger=logger)
    on_confirmation = ConfirmationPage(driver=driver)

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)
    log_and_screenshot = create_log_success_and_take_screenshot(
        driver=driver, logger=logger
    )

    chain = (
        drive_page(
            act(on_appointment, open_appointment_page)
            .failure(log_error("Failed to open appointment form"))
            .success(log_success("Opened appointment form")),
            act(
                on_appointment,
                fill_appointment(
                    facility=HONGKONG,
                    program=MEDICARE,
                    visit_date=in_days(-1),
                    comment="Past date booking test: yesterday",
                ),
            )
            .failure(log_error("Failed to fill form with past date"))
            .success(log_success(f"Filled form with past date: {in_days(-1)}")),
            act(on_appointment, submit_appointment)
            .failure(log_error("Submit click failed"))
            .success(
                log_and_screenshot("Submitted past-date booking (expecting rejection)")
            ),
        ),
        drive_page(
            act(
                on_confirmation,
                verify_booking_rejected(
                    gap=PastDateBookingAcceptedError,
                    message="CURA confirmed a booking for yesterday",
                ),
            )
            .failure(log_error("Past-date booking accepted — no temporal validation"))
            .success(log_and_screenshot("Past-date booking correctly rejected")),
        ),
    )

    return chain


test_past_date_booking = create_selenium_test(
    name="Appointment - Past date booking accepted",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_past_date_booking(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
    tags=["RI-06"],
)
