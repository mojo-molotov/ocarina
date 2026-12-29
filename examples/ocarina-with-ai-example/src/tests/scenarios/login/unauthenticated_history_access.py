"""History page is inaccessible to unauthenticated visitors.

Flow:
  navigate to history URL (no session) → verify history section inaccessible
  (URL changes away — server redirects on session check)

Pre-fragments: (none) — fresh unauthenticated browser is the entry condition
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from lib.connectors.test_steps.history import (
    open_history_page,
    verify_history_inaccessible,
)
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from pages.history import HistoryPage

if TYPE_CHECKING:
    from ocarina.custom_types.test_components import TestChain
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


def _scenario_unauthenticated_history_access(
    driver: WebDriver, logger: ILogger
) -> TestChain:
    """Build the unauthenticated history access test chain."""
    on_history = HistoryPage(driver=driver)

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)
    log_and_screenshot = create_log_success_and_take_screenshot(
        driver=driver, logger=logger
    )

    chain = (
        drive_page(
            act(on_history, open_history_page)
            .failure(log_error("Navigation to history URL failed"))
            .success(log_success("Navigated to history URL without session")),
            act(on_history, verify_history_inaccessible)
            .failure(log_error("History section accessible without authentication"))
            .success(log_and_screenshot("History section correctly inaccessible")),
        ),
    )

    return chain


test_unauthenticated_history_access = create_selenium_test(
    name="History - Unauthenticated Access Blocked",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_unauthenticated_history_access(driver, logger)
    ),
)
