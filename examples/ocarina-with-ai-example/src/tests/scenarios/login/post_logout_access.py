"""Protected pages are inaccessible after logout.

Flow:
  logout → navigate to history URL → verify history section inaccessible
  (URL changes away from history.php — server redirected on session check)

Pre-fragments: login_as_demo_user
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
from lib.connectors.test_steps.sidebar import logout_session
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from pages.components.sidebar import Sidebar
from pages.history import HistoryPage
from tests.scenarios._fragments.auth import login_as_demo_user

if TYPE_CHECKING:
    from ocarina.custom_types.test_components import TestChain
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


def _scenario_post_logout_access(driver: WebDriver, logger: ILogger) -> TestChain:
    """Verify protected pages are inaccessible after logout."""
    on_sidebar = Sidebar(driver=driver)
    on_history = HistoryPage(driver=driver)

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)
    log_and_screenshot = create_log_success_and_take_screenshot(
        driver=driver, logger=logger
    )

    chain = (
        drive_page(
            act(on_sidebar, logout_session)
            .failure(log_error("Failed to logout"))
            .success(log_and_screenshot("Logged out")),
        ),
        drive_page(
            act(on_history, open_history_page)
            .failure(log_error("Navigation to history URL failed"))
            .success(log_success("Navigated to history URL after logout")),
            act(on_history, verify_history_inaccessible)
            .failure(
                log_error("History accessible after logout — session not invalidated")
            )
            .success(
                log_and_screenshot(
                    "Session invalidated: history inaccessible after logout"
                )
            ),
        ),
    )

    return chain


test_post_logout_access = create_selenium_test(
    name="Logout - Session Invalidated (protected pages blocked)",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_post_logout_access(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
)
