"""Enter on visit date field — datepicker widget intercepts, no form submission.

Flow:
  open appointment form → fill (facility, program, valid date, comment)
  → press Enter on the visit date field → verify NOT confirmed
  (passes when the datepicker widget intercepts Enter as expected)

The Bootstrap datepicker over the visit-date input swallows Enter to toggle its
calendar overlay instead of submitting the enclosing form. This scenario asserts
that behaviour — which is also why `AppointmentPage.submit()` has no
Enter-on-field dispatcher (see the dispatcher table in CURA_TEST_STRATEGY.md §4).

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from lib.connectors.test_steps.appointment import (
    fill_appointment,
    open_appointment_page,
    press_enter_on_visit_date,
)
from lib.connectors.test_steps.confirmation import verify_booking_not_confirmed
from lib.dates import in_days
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


def _scenario_enter_on_visit_date_no_submit(
    driver: WebDriver, logger: ILogger
) -> TestChain:
    """Press Enter on the visit date field and verify the form is not submitted."""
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
                fill_appointment(
                    facility="Tokyo CURA Healthcare Center",
                    program="Medicare",
                    visit_date=in_days(7),
                    comment="Datepicker Enter key test",
                ),
            )
            .failure(log_error("Failed to fill appointment form"))
            .success(log_success("Filled form with valid date")),
            act(on_appointment, press_enter_on_visit_date)
            .failure(log_error("Failed to send Enter to visit date field"))
            .success(log_and_screenshot("Sent Enter to visit date field")),
        ),
        drive_page(
            act(on_confirmation, verify_booking_not_confirmed)
            .failure(
                log_error(
                    "Form submitted via Enter on visit date — datepicker"
                    " intercept not working"
                )
            )
            .success(
                log_and_screenshot(
                    "Enter on visit date field did not submit the form:"
                    " datepicker intercepted correctly"
                )
            ),
        ),
    ]


test_enter_on_visit_date_no_submit = create_selenium_test(
    name="Appointment - Enter on visit date field does not submit the form",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_enter_on_visit_date_no_submit(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
)
