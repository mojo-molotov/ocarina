"""Valid login as the demo user.

Flow:
  open login page → enter username + password → submit → verify History link appears
  (presence of History in sidebar proves authenticated nav rendered)

Pre-fragments: (none) — login IS the test
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from constants.credentials import DEMO_PASSWORD, DEMO_USERNAME
from lib.connectors.test_steps.login import (
    login_with_credentials,
    open_login_page,
    verify_login_success,
)
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from pages.login import LoginPage

if TYPE_CHECKING:
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


def _scenario_valid_login(driver: WebDriver, logger: ILogger):
    """Build the valid login test chain."""
    on_login_page = LoginPage(driver=driver, logger=logger)

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)
    log_and_screenshot = create_log_success_and_take_screenshot(
        driver=driver, logger=logger
    )

    chain = (
        drive_page(
            act(on_login_page, open_login_page)
            .failure(log_error("Failed to open login page"))
            .success(log_success("Opened login page")),
            act(on_login_page, login_with_credentials(DEMO_USERNAME, DEMO_PASSWORD))
            .failure(log_error("Failed to submit login"))
            .success(log_success(f"Submitted login as {DEMO_USERNAME}")),
            act(on_login_page, verify_login_success)
            .failure(log_error("Login verification failed"))
            .success(log_and_screenshot("Login verified successfully")),
        ),
    )

    return chain


test_valid_login = create_selenium_test(
    name=f"Valid Login - {DEMO_USERNAME}",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_valid_login(driver, logger)
    ),
    tags=["RI-03"],
)
