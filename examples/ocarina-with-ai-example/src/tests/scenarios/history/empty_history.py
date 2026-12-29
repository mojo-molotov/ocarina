"""Empty history state on a fresh login (REQ-HIST-4).

CURA's session is created at login and destroyed at logout; the history list lives
in $_SESSION, so each fresh login starts empty until a booking is made.

Flow:
  open history (right after login, no booking yet) → verify history section loaded
  → verify empty state ("No appointment." + "Go to Homepage" button visible)
  → click "Go to Homepage" → verify homepage section visible

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from lib.connectors.test_steps.history import (
    click_go_to_homepage,
    open_history_page,
    verify_history_is_empty,
    verify_history_page,
)
from lib.connectors.test_steps.home import verify_homepage
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from pages.history import HistoryPage
from pages.home import HomePage
from tests.scenarios._fragments.auth import login_as_demo_user

if TYPE_CHECKING:
    from ocarina.custom_types.test_components import TestChain
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


def _scenario_empty_history(driver: WebDriver, logger: ILogger) -> TestChain:
    """Verify empty-state history and 'Go to Homepage' navigation (REQ-HIST-4)."""
    on_history = HistoryPage(driver=driver)
    on_home = HomePage(driver=driver)

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)
    log_and_screenshot = create_log_success_and_take_screenshot(
        driver=driver, logger=logger
    )

    chain = (
        drive_page(
            act(on_history, open_history_page)
            .failure(log_error("Failed to navigate to history page"))
            .success(log_success("Navigated to history page")),
            act(on_history, verify_history_page)
            .failure(log_error("History section not found"))
            .success(log_success("History section loaded")),
            act(on_history, verify_history_is_empty)
            .failure(log_error("History not empty — session state persisted"))
            .success(
                log_and_screenshot(
                    "Empty state confirmed: no appointments, button present"
                )
            ),
            act(on_history, click_go_to_homepage)
            .failure(log_error("Failed to click 'Go to Homepage'"))
            .success(log_success("Clicked 'Go to Homepage'")),
        ),
        drive_page(
            act(on_home, verify_homepage)
            .failure(log_error("Homepage not shown after 'Go to Homepage'"))
            .success(
                log_and_screenshot(
                    "Homepage reached via empty-history button (REQ-HIST-4)"
                )
            ),
        ),
    )

    return chain


test_empty_history = create_selenium_test(
    name="History - Empty state on fresh login (REQ-HIST-4)",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_empty_history(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
)
