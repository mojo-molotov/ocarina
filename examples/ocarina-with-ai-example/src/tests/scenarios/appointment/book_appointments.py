"""Data-driven appointment booking — one test per row in `booking_cases`.

Flow (each case):
  open appointment form
  → fill (case.facility, case.program, case.date, case.comment)
  → submit → verify confirmation displayed
  → verify facility → verify program → verify visit date → verify comment
  (readmission cases insert verify_readmission_on_confirmation after facility)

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
    submit_appointment,
)
from lib.connectors.test_steps.confirmation import (
    verify_booking_confirmed,
    verify_comment_on_confirmation,
    verify_facility_on_confirmation,
    verify_program_on_confirmation,
    verify_readmission_on_confirmation,
    verify_visit_date_on_confirmation,
)
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from pages.appointment import AppointmentPage
from pages.confirmation import ConfirmationPage
from tests.scenarios._fragments.auth import login_as_demo_user
from tests.scenarios.appointment.datasets.booking_cases import (
    BookingCase,
    booking_cases,
)

if TYPE_CHECKING:
    from ocarina.custom_types.selenium.oc_test_scenario import SeleniumTestScenario
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


def _create_book_appointment_scenario(case: BookingCase) -> SeleniumTestScenario:
    """Build a scenario factory bound to a specific booking case."""

    def _scenario(driver: WebDriver, logger: ILogger) -> Scenario[WebDriver]:
        on_appointment = AppointmentPage(driver=driver)
        on_confirmation = ConfirmationPage(driver=driver)

        log_error = create_just_log_error(logger=logger)
        log_success = create_just_log_success(logger=logger)
        log_and_screenshot = create_log_success_and_take_screenshot(
            driver=driver, logger=logger
        )

        confirmation_acts = [
            act(on_confirmation, verify_booking_confirmed)
            .failure(log_error("Booking confirmation not displayed"))
            .success(log_success("Booking confirmation displayed")),
            act(on_confirmation, verify_facility_on_confirmation(case.facility))
            .failure(log_error("Facility mismatch on confirmation"))
            .success(log_success(f"Confirmed facility: {case.facility}")),
        ]

        if case.apply_readmission:
            confirmation_acts.append(
                act(on_confirmation, verify_readmission_on_confirmation)
                .failure(log_error("Readmission not confirmed"))
                .success(log_success("Readmission confirmed as Yes"))
            )

        confirmation_acts += [
            act(on_confirmation, verify_program_on_confirmation(case.program))
            .failure(log_error("Program mismatch on confirmation"))
            .success(log_success(f"Confirmed program: {case.program}")),
            act(on_confirmation, verify_visit_date_on_confirmation(case.visit_date))
            .failure(log_error("Visit date mismatch on confirmation"))
            .success(log_success(f"Confirmed visit date: {case.visit_date}")),
            act(on_confirmation, verify_comment_on_confirmation(case.comment))
            .failure(log_error("Comment mismatch on confirmation"))
            .success(log_and_screenshot("All confirmation fields verified")),
        ]

        return Scenario(
            test_chain=[
                drive_page(
                    act(on_appointment, open_appointment_page)
                    .failure(log_error("Failed to open appointment page"))
                    .success(log_success("Opened appointment page")),
                    act(
                        on_appointment,
                        fill_appointment(
                            case.facility,
                            case.program,
                            case.visit_date,
                            case.comment,
                            apply_readmission=case.apply_readmission,
                        ),
                    )
                    .failure(log_error("Failed to fill appointment form"))
                    .success(
                        log_success(f"Filled form: {case.facility} / {case.program}")
                    ),
                    act(on_appointment, submit_appointment)
                    .failure(log_error("Failed to submit appointment"))
                    .success(log_and_screenshot("Appointment submitted")),
                ),
                drive_page(*confirmation_acts),
            ]
        )

    return _scenario


def _test_name(case: BookingCase) -> str:
    facility_short = case.facility.split(" ", 1)[0]
    suffix = " - Readmission" if case.apply_readmission else ""
    return f"Book Appointment - {facility_short} - {case.program}{suffix}"


book_appointment_tests = [
    create_selenium_test(
        name=_test_name(case),
        test_scenario=_create_book_appointment_scenario(case),
        pre_test_scenarios_fragments=[login_as_demo_user],
    )
    for case in booking_cases
]
