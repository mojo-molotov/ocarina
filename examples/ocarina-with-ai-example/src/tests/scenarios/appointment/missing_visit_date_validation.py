"""Missing visit date — HTML5 required validation blocks submission.

Flow:
  open appointment form → fill (facility, program, comment) without date → submit
  → verify the browser reports the visit date as missing and sends nothing

The server does not check the date at all (§9.1 gap). That is documented from CURA's
source in IDENTIFIED_GAPS.md §G-DATA-1, not tested: reaching it means changing the
page, which a user cannot do and this suite does not do either.

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from constants.booking import MEDICARE, TOKYO
from lib.connectors.test_steps.appointment import (
    fill_appointment_without_date,
    open_appointment_page,
    submit_appointment,
    verify_blocked_by_missing_date,
)
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from pages.appointment import AppointmentPage
from tests.scenarios._fragments.auth import login_as_demo_user

if TYPE_CHECKING:
    from ocarina.custom_types.test_components import TestChain
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


def _scenario_missing_visit_date(driver: WebDriver, logger: ILogger) -> TestChain:
    """Submit appointment form without a visit date and assert the form is blocked."""
    on_appointment = AppointmentPage(driver=driver, logger=logger)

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
                fill_appointment_without_date(
                    facility=TOKYO,
                    program=MEDICARE,
                    comment="Validation test: no visit date provided",
                    apply_readmission=False,
                ),
            )
            .failure(log_error("Failed to fill appointment form (no date)"))
            .success(log_success("Filled form without visit date")),
            act(on_appointment, submit_appointment)
            .failure(log_error("Submit click failed"))
            .success(log_success("Submit clicked (expecting client-side rejection)")),
            act(on_appointment, verify_blocked_by_missing_date)
            .failure(log_error("The empty visit date did not block the form"))
            .success(log_and_screenshot("Form blocked: the visit date is required")),
        ),
    )

    return chain


test_missing_visit_date_validation = create_selenium_test(
    name="Appointment - Missing visit date is correctly rejected",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_missing_visit_date(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
    tags=["RI-06"],
)
