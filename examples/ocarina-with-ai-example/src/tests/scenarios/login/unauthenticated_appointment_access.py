"""Appointment form is inaccessible to unauthenticated visitors.

Flow:
  navigate directly to /appointment.php (no session)
  → verify URL changes away (server redirects to homepage on session check)

Pre-fragments: (none) — fresh unauthenticated browser is the entry condition
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from constants.urls import APPOINTMENT_PHP_URL
from lib.connectors.test_steps.appointment import (
    open_appointment_page,
    verify_appointment_inaccessible,
)
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from pages.appointment import AppointmentPage

if TYPE_CHECKING:
    from ocarina.custom_types.test_components import TestChain
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


def _scenario_unauthenticated_appointment_access(
    driver: WebDriver, logger: ILogger
) -> TestChain:
    """Build the unauthenticated appointment access test chain."""
    on_appointment = AppointmentPage(
        driver=driver, logger=logger, url=APPOINTMENT_PHP_URL
    )

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)
    log_and_screenshot = create_log_success_and_take_screenshot(
        driver=driver, logger=logger
    )

    chain = (
        drive_page(
            act(on_appointment, open_appointment_page)
            .failure(log_error("Navigation to appointment.php failed"))
            .success(log_success("Navigated to appointment.php without session")),
            act(on_appointment, verify_appointment_inaccessible)
            .failure(log_error("Appointment form accessible without authentication"))
            .success(log_and_screenshot("Appointment form correctly inaccessible")),
        ),
    )

    return chain


test_unauthenticated_appointment_access = create_selenium_test(
    name="Appointment - Unauthenticated Access Blocked",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_unauthenticated_appointment_access(driver, logger)
    ),
)
