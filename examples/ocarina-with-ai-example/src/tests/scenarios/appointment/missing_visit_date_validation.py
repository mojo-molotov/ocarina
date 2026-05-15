"""Missing visit date — HTML5 required validation blocks submission.

Flow:
  open appointment form → fill (facility, program, comment) without date → submit
  → verify NOT confirmed
  (passes when client-side `required` blocks the submission)

Server-side validation is not independently testable via the browser UI because
the HTML5 `required` attribute blocks the request before it leaves. The companion
scenario `server_side_date_bypass` strips the attribute via JS and probes the
server independently (§9.1 gap).

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from lib.connectors.test_steps.appointment import (
    fill_appointment_without_date,
    open_appointment_page,
    submit_appointment,
)
from lib.connectors.test_steps.confirmation import verify_booking_not_confirmed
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


def _scenario_missing_visit_date(driver: WebDriver, logger: ILogger) -> TestChain:
    """Submit appointment form without a visit date and assert no confirmation."""
    on_appointment = AppointmentPage(driver=driver)
    on_confirmation = ConfirmationPage(driver=driver)

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)
    log_and_screenshot = create_log_success_and_take_screenshot(
        driver=driver, logger=logger
    )

    return [
        drive_page(
            act(on_appointment, open_appointment_page)
            .failure(log_error("Failed to open appointment form"))
            .success(log_success("Opened appointment form")),
            act(
                on_appointment,
                fill_appointment_without_date(
                    facility="Tokyo CURA Healthcare Center",
                    program="Medicare",
                    comment="Validation test: no visit date provided",
                    apply_readmission=False,
                ),
            )
            .failure(log_error("Failed to fill appointment form (no date)"))
            .success(log_success("Filled form without visit date")),
            act(on_appointment, submit_appointment)
            .failure(log_error("Submit click failed"))
            .success(
                log_and_screenshot("Submit clicked (expecting client-side rejection)")
            ),
        ),
        drive_page(
            act(on_confirmation, verify_booking_not_confirmed)
            .failure(
                log_error(
                    "Booking was accepted despite missing visit date — validation gap"
                )
            )
            .success(
                log_and_screenshot("Booking correctly rejected: visit date is required")
            ),
        ),
    ]


test_missing_visit_date_validation = create_selenium_test(
    name="Appointment - Missing visit date is correctly rejected",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_missing_visit_date(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
)
