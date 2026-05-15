"""Data-driven logout — one test per logout mechanism in `logout_cases`.

Logout has two entry points and both must clear the session: the sidebar
Logout link a user clicks, and a direct navigation to the logout URL (the
teardown path every other test relies on). This file owns both — if either
stops clearing the session, one of these tests fails loudly.

Flow (each case):
  log out (case.logout — sidebar click | logout URL) → verify homepage shown

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""

from dataclasses import dataclass
from typing import TYPE_CHECKING, final

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from lib.connectors.test_steps.home import verify_homepage
from lib.connectors.test_steps.sidebar import logout_session, logout_via_sidebar
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from pages.components.sidebar import Sidebar
from pages.home import HomePage
from tests.scenarios._fragments.auth import login_as_demo_user

if TYPE_CHECKING:
    from collections.abc import Callable, Sequence

    from ocarina.custom_types.selenium.oc_test_scenario import SeleniumTestScenario
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


@final
@dataclass(frozen=True)
class LogoutCase:
    """One logout mechanism to exercise."""

    name: str
    logout: Callable[[Sidebar], Sidebar]


logout_cases: Sequence[LogoutCase] = (
    LogoutCase(name="sidebar link", logout=logout_via_sidebar),
    LogoutCase(name="logout URL", logout=logout_session),
)


def _create_logout_scenario(case: LogoutCase) -> SeleniumTestScenario:
    """Build a scenario factory bound to a specific logout mechanism."""

    def _scenario(driver: WebDriver, logger: ILogger) -> Scenario[WebDriver]:
        on_sidebar = Sidebar(driver=driver)
        on_home = HomePage(driver=driver)

        log_error = create_just_log_error(logger=logger)
        log_success = create_just_log_success(logger=logger)
        log_and_screenshot = create_log_success_and_take_screenshot(
            driver=driver, logger=logger
        )

        return Scenario(
            test_chain=[
                drive_page(
                    # `case.logout` drives the Sidebar component; the homepage
                    # it lands on is the very next drive_page's subject, so the
                    # screenshot lives there, not here (see CLAUDE.md screenshot
                    # rules — the component-drive_page exception).
                    act(on_sidebar, case.logout)
                    .failure(log_error("Failed to logout"))
                    .success(log_success("Logged out")),
                ),
                drive_page(
                    act(on_home, verify_homepage)
                    .failure(log_error("Homepage not displayed after logout"))
                    .success(
                        log_and_screenshot("Homepage displayed — session cleared")
                    ),
                ),
            ]
        )

    return _scenario


logout_tests = [
    create_selenium_test(
        name=f"Logout - Session Cleared (via {case.name})",
        test_scenario=_create_logout_scenario(case),
        pre_test_scenarios_fragments=[login_as_demo_user],
    )
    for case in logout_cases
]
