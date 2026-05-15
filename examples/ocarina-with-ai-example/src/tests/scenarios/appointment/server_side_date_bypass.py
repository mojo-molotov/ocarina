"""Server accepts empty visit date when the client guard is removed (§9.1 gap).

Flow:
  open appointment form → fill (facility, program, comment) without date
  → strip the HTML5 `required` attr from the date field via JS → submit
  → verify NOT confirmed
  (intentional FAIL — CURA accepts empty date server-side, §9.1 gap)

Once the client-side `required` attribute is removed, the server accepts an empty
date and returns a confirmation. The test asserts rejection and fails when the
confirmation appears, documenting the gap.

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from lib.connectors.test_steps.appointment import (
    bypass_visit_date_validation,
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


def _scenario_server_side_date_bypass(driver: WebDriver, logger: ILogger) -> TestChain:
    """Strip the client-side required attribute and assert server rejects empty date."""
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
                    facility="Seoul CURA Healthcare Center",
                    program="Medicaid",
                    comment="Server-side validation bypass test",
                ),
            )
            .failure(log_error("Failed to fill appointment form (no date)"))
            .success(log_success("Filled form without visit date")),
            act(on_appointment, bypass_visit_date_validation)
            .failure(log_error("Failed to remove required attribute"))
            .success(log_success("Removed client-side required constraint")),
            act(on_appointment, submit_appointment)
            .failure(log_error("Submit click failed"))
            .success(
                log_and_screenshot("Submitted without date (expecting rejection)")
            ),
        ),
        drive_page(
            act(on_confirmation, verify_booking_not_confirmed)
            .failure(
                log_error("Server accepted empty date — no server-side validation")
            )
            .success(
                log_and_screenshot(
                    "Server correctly rejected submission without visit date"
                )
            ),
        ),
    ]


test_server_side_date_bypass = create_selenium_test(
    name="Appointment - Server accepts empty date when client bypass applied",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_server_side_date_bypass(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
)
