"""Same-day overlapping appointments at remote facilities (§9.6 gap).

Flow:
  open appointment form → fill (Tokyo, date D, Medicare) → submit → verify confirmed
  → open appointment form → fill (Seoul, same D, Medicaid) → submit
  → verify NOT confirmed
    (intentional FAIL — CURA accepts the second same-day booking, §9.6 gap)

A patient cannot physically attend appointments in Tokyo and Seoul on the same
day. The system should reject the second booking as a slot-occupation /
ghost-booking attack. CURA records dates only (no times), so same-day is the
finest testable granularity from the browser. The test asserts rejection on the
second submit and fails when CURA confirms.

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

from constants.booking import MEDICAID, MEDICARE, SEOUL, TOKYO
from lib.connectors.test_steps.appointment import (
    fill_appointment,
    open_appointment_page,
    submit_appointment,
)
from lib.connectors.test_steps.confirmation import (
    verify_booking_confirmed,
    verify_booking_rejected,
)
from lib.dates import in_days
from lib.errors import OverlappingBookingAcceptedError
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

_OVERLAPPING_DATE = in_days(60)


def _scenario_overlapping_appointments(driver: WebDriver, logger: ILogger) -> TestChain:
    """Book Tokyo then Seoul on the same date, assert the second is rejected."""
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
            .failure(log_error("Failed to open appointment form (Tokyo)"))
            .success(log_success("Opened appointment form")),
            act(
                on_appointment,
                fill_appointment(
                    facility=TOKYO,
                    program=MEDICARE,
                    visit_date=_OVERLAPPING_DATE,
                    comment="Geo-conflict test: Tokyo appointment",
                ),
            )
            .failure(log_error("Failed to fill Tokyo appointment"))
            .success(log_success("Filled Tokyo appointment")),
            act(on_appointment, submit_appointment)
            .failure(log_error("Failed to submit Tokyo appointment"))
            .success(log_and_screenshot("Submitted Tokyo appointment")),
        ),
        drive_page(
            act(on_confirmation, verify_booking_confirmed)
            .failure(log_error("Tokyo booking not confirmed"))
            .success(log_and_screenshot("Tokyo booking confirmed")),
        ),
        drive_page(
            act(on_appointment, open_appointment_page)
            .failure(log_error("Failed to open appointment form (Seoul)"))
            .success(log_success("Opened appointment form again")),
            act(
                on_appointment,
                fill_appointment(
                    facility=SEOUL,
                    program=MEDICAID,
                    visit_date=_OVERLAPPING_DATE,
                    comment="Geo-conflict test: Seoul same date (impossible)",
                ),
            )
            .failure(log_error("Failed to fill Seoul appointment"))
            .success(log_success("Filled Seoul appointment (same date as Tokyo)")),
            act(on_appointment, submit_appointment)
            .failure(log_error("Submit click failed on Seoul booking"))
            .success(log_and_screenshot("Submitted Seoul (expecting rejection)")),
        ),
        drive_page(
            act(
                on_confirmation,
                verify_booking_rejected(
                    gap=OverlappingBookingAcceptedError,
                    message="CURA confirmed Tokyo and Seoul on the same day",
                ),
            )
            .failure(
                log_error(
                    "Geographic impossibility accepted — same-day"
                    " remote-facility booking not rejected"
                )
            )
            .success(log_and_screenshot("Geographic conflict correctly rejected")),
        ),
    )

    return chain


test_overlapping_appointments = create_selenium_test(
    name="Appointments - Overlapping appointments (same date, different facilities)",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_overlapping_appointments(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
    tags=["RI-10"],
)
