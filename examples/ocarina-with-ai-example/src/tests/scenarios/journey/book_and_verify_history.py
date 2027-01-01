"""Cross-feature journey — book an appointment, verify it shows in history.

Flow:
  open appointment form
  → fill (Hongkong, Medicare, in_days(45), comment) → submit
  → verify confirmation displayed → verify facility on confirmation
  → open history → verify history section loaded
  → verify history card matches all booking fields
    (facility, program, comment, visit_date)

Watcher: php-errors, which speaks only if a page prints a PHP error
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
from lib.connectors.test_steps.confirmation import (
    verify_booking_confirmed,
    verify_facility_on_confirmation,
)
from lib.connectors.test_steps.history import (
    open_history_page,
    verify_booking_in_history,
    verify_history_page,
)
from lib.dates import in_days
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from lib.ext.selenium.watchers.php_error_watcher import (
    create_php_error_watcher,
)
from pages.appointment import AppointmentPage
from pages.confirmation import ConfirmationPage
from pages.history import HistoryPage
from tests.scenarios._fragments.auth import login_as_demo_user

if TYPE_CHECKING:
    from ocarina.custom_types.test_components import TestChain
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver

_FACILITY = HONGKONG
_PROGRAM = MEDICARE
_VISIT_DATE = in_days(45)
_COMMENT = "Journey test - book and verify in history"


def _scenario_book_and_verify_history(driver: WebDriver, logger: ILogger) -> TestChain:
    """Book an appointment then verify it persisted in history."""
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
            .failure(log_error("Failed to open appointment page"))
            .success(log_success("Opened appointment page")),
            act(
                on_appointment,
                fill_appointment(_FACILITY, _PROGRAM, _VISIT_DATE, _COMMENT),
            )
            .failure(log_error("Failed to fill appointment form"))
            .success(log_success(f"Filled form: {_FACILITY} / {_PROGRAM}")),
            act(on_appointment, submit_appointment)
            .failure(log_error("Failed to submit appointment"))
            .success(log_and_screenshot("Appointment submitted")),
        ),
        drive_page(
            act(on_confirmation, verify_booking_confirmed)
            .failure(log_error("Booking confirmation not displayed"))
            .success(log_success("Booking confirmation displayed")),
            act(on_confirmation, verify_facility_on_confirmation(_FACILITY))
            .failure(log_error("Facility mismatch on confirmation"))
            .success(log_and_screenshot(f"Confirmed facility: {_FACILITY}")),
        ),
        drive_page(
            act(on_history, open_history_page)
            .failure(log_error("Failed to open history page"))
            .success(log_success("Opened history page")),
            act(on_history, verify_history_page)
            .failure(log_error("History section failed to load"))
            .success(log_success("History section loaded")),
            act(
                on_history,
                verify_booking_in_history(
                    facility=_FACILITY,
                    program=_PROGRAM,
                    comment=_COMMENT,
                    visit_date=_VISIT_DATE,
                ),
            )
            .failure(log_error("History card field mismatch"))
            .success(
                log_and_screenshot(
                    f"All booking fields verified in history: {_FACILITY}"
                )
            ),
        ),
    )

    return chain


test_book_and_verify_history = create_selenium_test(
    name="Journey - Book Appointment and Verify in History",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_book_and_verify_history(driver, logger),
        watchers=[create_php_error_watcher()],
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
    tags=["booking", "history", "RI-08"],
)
