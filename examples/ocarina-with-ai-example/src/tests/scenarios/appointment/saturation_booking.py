"""Saturation — many consecutive bookings on distinct dates, all recorded.

Probes whether CURA imposes any per-session rate limit or capacity constraint
on sequential bookings. The bookings use *distinct* visit dates (not one
repeated date) so this stays a saturation probe and does not overlap with the
duplicate-booking gap test.

Flow:
  open history → verify history section loaded
  → verify every booked visit date has its own history card (all recorded)

The bookings themselves are setup, done in the `_saturate_bookings` pre-fragment;
the main chain only opens history and verifies the outcome.

Pre-fragments: login_as_demo_user, _saturate_bookings
Post-fragments: (none)
"""

from typing import TYPE_CHECKING, Any

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from lib.connectors.test_steps.appointment import (
    fill_appointment,
    open_appointment_page,
    submit_appointment,
)
from lib.connectors.test_steps.confirmation import verify_booking_confirmed
from lib.connectors.test_steps.history import (
    open_history_page,
    verify_history_page,
    verify_visit_dates_in_history,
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
    from collections.abc import Sequence

    from ocarina.dsl.testing_with_railway.chain_actions import ChainRunner
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver

_FACILITY = "Hongkong CURA Healthcare Center"
_PROGRAM = "None"
_SATURATION_COUNT = 5
_FIRST_VISIT_OFFSET_DAYS = 90
_VISIT_DATES = [in_days(_FIRST_VISIT_OFFSET_DAYS + n) for n in range(_SATURATION_COUNT)]


def _saturate_bookings(
    driver: WebDriver, logger: ILogger
) -> Sequence[ChainRunner[Any]]:
    """Pre-fragment: book one appointment per distinct date in `_VISIT_DATES`."""
    on_appointment = AppointmentPage(driver=driver)
    on_confirmation = ConfirmationPage(driver=driver)

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)

    def _book(visit_date: str) -> Sequence[ChainRunner[Any]]:
        """Build the two drive_pages that book and confirm one appointment."""
        return [
            drive_page(
                act(on_appointment, open_appointment_page)
                .failure(log_error(f"Failed to open appointment form ({visit_date})"))
                .success(log_success(f"Opened appointment form ({visit_date})")),
                act(
                    on_appointment,
                    fill_appointment(
                        facility=_FACILITY,
                        program=_PROGRAM,
                        visit_date=visit_date,
                        comment=f"Saturation booking for {visit_date}",
                    ),
                )
                .failure(log_error(f"Failed to fill booking ({visit_date})"))
                .success(log_success(f"Filled booking: {_FACILITY} / {visit_date}")),
                act(on_appointment, submit_appointment)
                .failure(log_error(f"Failed to submit booking ({visit_date})"))
                .success(log_success(f"Submitted booking ({visit_date})")),
            ),
            drive_page(
                act(on_confirmation, verify_booking_confirmed)
                .failure(log_error(f"Booking not confirmed ({visit_date})"))
                .success(log_success(f"Booking confirmed ({visit_date})")),
            ),
        ]

    return [page for visit_date in _VISIT_DATES for page in _book(visit_date)]


def _scenario_saturation_booking(
    driver: WebDriver, logger: ILogger
) -> Sequence[ChainRunner[Any]]:
    """Open history and verify every saturation booking was recorded."""
    on_history = HistoryPage(driver=driver)

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)
    log_and_screenshot = create_log_success_and_take_screenshot(
        driver=driver, logger=logger
    )

    return [
        drive_page(
            act(on_history, open_history_page)
            .failure(log_error("Failed to open history page"))
            .success(log_success("Opened history page")),
            act(on_history, verify_history_page)
            .failure(log_error("History section failed to load"))
            .success(log_success("History section loaded")),
            act(on_history, verify_visit_dates_in_history(_VISIT_DATES))
            .failure(log_error("Not every saturation booking was recorded in history"))
            .success(
                log_and_screenshot(
                    f"All {_SATURATION_COUNT} bookings recorded — every booked date"
                    " present in history; no per-session rate limit"
                )
            ),
        ),
    ]


test_saturation_booking = create_selenium_test(
    name=(
        f"Appointments - Saturation ({_SATURATION_COUNT} rapid-fire bookings"
        " same facility)"
    ),
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_saturation_booking(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user, _saturate_bookings],
)
