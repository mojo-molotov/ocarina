"""Logout invalidates the session server-side — a forced reload always redirects.

Companion to `post_logout_bfcache_exposure`. Where that test asserts the
browser must not show a cached authenticated view, this one isolates the
server: after logout, a forced reload (which always hits the server, unlike a
back-forward cache restore) must redirect away from the history page. This
passes on every browser because CURA's server-side session invalidation is
correct — the back-forward cache layer is the only thing that differs.

Flow:
  open history (auth) → verify history loaded → logout → navigate back
  → reload → verify history inaccessible on reload

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from lib.connectors.test_steps.history import (
    navigate_back_to_history,
    open_history_page,
    verify_history_inaccessible_on_reload,
    verify_history_page,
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


def _scenario_post_logout_server_invalidation(
    driver: WebDriver, logger: ILogger
) -> TestChain:
    """Verify the server redirects a forced reload of history after logout.

    A reload always reaches the server, unlike back-navigation, which a
    back-forward cache can satisfy locally. This proves the server-side session
    is genuinely invalidated regardless of what the browser's cache does.
    """
    on_sidebar = Sidebar(driver=driver)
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
            .success(log_success("Opened history page (authenticated)")),
            act(on_history, verify_history_page)
            .failure(log_error("History section did not load"))
            .success(
                log_and_screenshot(
                    "History section loaded — back-navigation target set"
                )
            ),
        ),
        drive_page(
            act(on_sidebar, logout_session)
            .failure(log_error("Failed to logout"))
            .success(log_and_screenshot("Logged out")),
        ),
        drive_page(
            act(on_history, navigate_back_to_history)
            .failure(log_error("Back navigation failed"))
            .success(log_success("Navigated back via browser history")),
            act(on_history, verify_history_inaccessible_on_reload)
            .failure(
                log_error(
                    "History page still reachable on a forced reload after"
                    " logout — server did not invalidate the session"
                )
            )
            .success(
                log_and_screenshot(
                    "Forced reload after logout redirected away from history"
                    " — server-side session invalidation confirmed"
                )
            ),
        ),
    )

    return chain


test_post_logout_server_invalidation = create_selenium_test(
    name="Logout - Server-side session invalidation enforced on reload",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_post_logout_server_invalidation(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
    tags=["RI-02"],
)
