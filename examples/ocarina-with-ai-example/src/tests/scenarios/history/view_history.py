"""History page is accessible to an authenticated user.

Flow:
  open history → verify history section present (#history element exists)

Appointment presence after booking is covered separately by `book_and_verify_history`;
this scenario only checks that the page renders for an authenticated session.

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from lib.connectors.test_steps.history import (
    open_history_page,
    verify_history_page,
)
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from pages.history import HistoryPage
from tests.scenarios._fragments.auth import login_as_demo_user

if TYPE_CHECKING:
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


def _scenario_view_history(driver: WebDriver, logger: ILogger):
    """Build the view appointment history happy path test chain."""
    on_history = HistoryPage(driver=driver)

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)
    log_and_screenshot = create_log_success_and_take_screenshot(
        driver=driver, logger=logger
    )

    chain = (
        drive_page(
            act(on_history, open_history_page)
            .failure(log_error("Failed to open history page"))
            .success(log_success("Opened history page")),
            act(on_history, verify_history_page)
            .failure(log_error("History section not found"))
            .success(
                log_and_screenshot("History page accessible: section #history present")
            ),
        ),
    )

    return chain


test_view_history = create_selenium_test(
    name="View Appointment History",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_view_history(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
)
