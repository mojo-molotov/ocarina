"""Back-button after logout must not expose the authenticated history view.

Probes whether pressing the browser back button after logout leaves the
authenticated history page on screen. A browser that honours the page's
`no-store` headers re-requests it on back-navigation, the server sees no
session and redirects, and nothing is exposed. A browser whose back-forward
cache restores the `no-store` snapshot anyway shows the authenticated view
with no server round-trip — the exposure this test asserts against. When the
view is still on screen, the cause is confirmed the standardised way: a forced
reload that redirects proves back() served a local cached snapshot.

Companion to `post_logout_server_invalidation` — that one isolates the server
(a reload always redirects, on every browser); this one isolates the browser
cache layer, which is where the cross-browser divergence lives.

Flow:
  open history (auth) → verify history loaded (back-nav target set)
  → logout → navigate back → verify back-button did not restore the view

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
    verify_back_button_did_not_restore_history,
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


def _scenario_post_logout_bfcache_exposure(
    driver: WebDriver, logger: ILogger
) -> TestChain:
    """Verify the back button does not expose the history view from BFcache.

    Attack vector: an authenticated user visits history, logs out, then presses
    the browser back button. The session is invalid server-side, but the
    browser's back-forward cache may restore the page from a local snapshot
    without re-requesting it — leaving the authenticated view on screen.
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
            act(on_history, verify_back_button_did_not_restore_history)
            .failure(
                log_error(
                    "Back-button restored the authenticated history view"
                    " — back-forward cache exposed it after logout"
                )
            )
            .success(
                log_and_screenshot(
                    "Back-button did not restore the history view"
                    " — browser re-requested and the server redirected"
                )
            ),
        ),
    )

    return chain


test_post_logout_bfcache_exposure = create_selenium_test(
    name="Logout - Back-button does not restore authenticated history view",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_post_logout_bfcache_exposure(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
    tags=["RI-02"],
)
