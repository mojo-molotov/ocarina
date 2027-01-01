"""Cross-feature journey — book two dates, check history order (§9.8 gap probe).

Per REQ-HIST-3, history should be sorted by visit date (most recent first). CURA
renders in submission order instead (§9.8 gap, intentional FAIL).

Flow:
  open appointment form → fill (Tokyo, Medicare, EARLIER_DATE) → submit
  → verify confirmed
  → open appointment form → fill (Tokyo, Medicare, LATER_DATE) → submit
  → verify confirmed
  → open history → verify history loaded
  → verify LATER_DATE appears before EARLIER_DATE in card order
    (assertion fires the §9.8 gap: CURA shows earlier-booked card first)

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
from lib.connectors.test_steps.confirmation import verify_booking_confirmed
from lib.connectors.test_steps.history import (
    open_history_page,
    verify_history_date_order,
    verify_history_page,
)
from lib.dates import in_days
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
_PROGRAM = MEDICARE
_EARLIER_DATE = in_days(130)
_LATER_DATE = in_days(260)
_COMMENT_A = "Ordering test - earlier date"
_COMMENT_B = "Ordering test - later date"


def _scenario_history_ordering(driver: WebDriver, logger: ILogger) -> TestChain:
    """Book two appointments on different dates; verify most-recent date first."""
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
                fill_appointment(_FACILITY, _PROGRAM, _EARLIER_DATE, _COMMENT_A),
            )
            .failure(log_error("Failed to fill form (earlier date)"))
            .success(log_success(f"Filled form: {_EARLIER_DATE}")),
            act(on_appointment, submit_appointment)
            .failure(log_error("Failed to submit first appointment"))
            .success(log_and_screenshot("First appointment submitted")),
        ),
        drive_page(
            act(on_confirmation, verify_booking_confirmed)
            .failure(log_error("First booking confirmation not displayed"))
            .success(log_and_screenshot(f"First booking confirmed: {_EARLIER_DATE}")),
        ),
        drive_page(
            act(on_appointment, open_appointment_page)
            .failure(log_error("Failed to reopen appointment page"))
            .success(log_success("Reopened appointment page")),
            act(
                on_appointment,
                fill_appointment(_FACILITY, _PROGRAM, _LATER_DATE, _COMMENT_B),
            )
            .failure(log_error("Failed to fill form (later date)"))
            .success(log_success(f"Filled form: {_LATER_DATE}")),
            act(on_appointment, submit_appointment)
            .failure(log_error("Failed to submit second appointment"))
            .success(log_and_screenshot("Second appointment submitted")),
        ),
        drive_page(
            act(on_confirmation, verify_booking_confirmed)
            .failure(log_error("Second booking confirmation not displayed"))
            .success(log_and_screenshot(f"Second booking confirmed: {_LATER_DATE}")),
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
                verify_history_date_order(
                    first_in_list=_LATER_DATE,
                    second_in_list=_EARLIER_DATE,
                ),
            )
            .failure(log_error("History not ordered most-recent date first"))
            .success(
                log_and_screenshot(
                    f"History ordered correctly: {_LATER_DATE} before {_EARLIER_DATE}"
                )
            ),
        ),
    )

    return chain


test_history_ordering = create_selenium_test(
    name="Journey - History ordered most-recent date first",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_history_ordering(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
    tags=["history", "RI-09"],
)
