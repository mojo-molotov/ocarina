"""Back/forward stress after logout — the protected page stays locked N cycles.

Stresses the browser back/forward buttons against the logout boundary: a
single back-press might miss a cache edge case that only shows up after the
back-forward cache has been hit and re-hit several times. So this logs out,
then cycles back→forward N times, checking on every back-press that the
authenticated history view is not restored. A final direct navigation
confirms the page is still locked after all the churn.

Flow:
  open history (auth) → verify loaded → logout
  → for N cycles: back → verify history view not restored → forward
  → navigate directly to history → verify still inaccessible
  (N_CYCLES = 3)

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from lib.connectors.test_steps.history import (
    navigate_back_to_history,
    navigate_forward_from_history,
    open_history_page,
    verify_back_button_did_not_restore_history,
    verify_history_inaccessible,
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
    from ocarina.dsl.testing_with_railway.chain_actions import ChainRunner
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver

_N_CYCLES = 3


def _scenario_frenetic_navigation(driver: WebDriver, logger: ILogger) -> TestChain:
    """Log out, then stress back/forward against the history page N times."""
    on_sidebar = Sidebar(driver=driver)
    on_history = HistoryPage(driver=driver)

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)
    log_and_screenshot = create_log_success_and_take_screenshot(
        driver=driver, logger=logger
    )

    steps: list[ChainRunner[HistoryPage] | ChainRunner[Sidebar]] = [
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
            .success(log_and_screenshot("Logged out — session invalidated")),
        ),
    ]

    # Stress cycle: back onto the history page, confirm it is not restored,
    # then forward again to re-arm the back-press for the next cycle.
    steps.extend(
        drive_page(
            act(on_history, navigate_back_to_history)
            .failure(log_error(f"Back navigation failed (cycle {cycle})"))
            .success(log_success(f"Navigated back (cycle {cycle})")),
            act(on_history, verify_back_button_did_not_restore_history)
            .failure(
                log_error(
                    f"Back-button restored the authenticated history view"
                    f" (cycle {cycle})"
                )
            )
            .success(log_and_screenshot(f"History view not restored (cycle {cycle})")),
            act(on_history, navigate_forward_from_history)
            .failure(log_error(f"Forward navigation failed (cycle {cycle})"))
            .success(log_success(f"Navigated forward (cycle {cycle})")),
        )
        for cycle in range(1, _N_CYCLES + 1)
    )

    # Final direct-URL check: a fresh request always reaches the server, so this
    # confirms the session is still dead after all the back/forward churn.
    steps.append(
        drive_page(
            act(on_history, open_history_page)
            .failure(log_error("Failed to navigate to history URL"))
            .success(log_success("Navigated directly to history URL (final check)")),
            act(on_history, verify_history_inaccessible)
            .failure(
                log_error(
                    "History accessible via direct URL after back-forward stress"
                    " — session leak"
                )
            )
            .success(
                log_and_screenshot(
                    "Session held across the back-forward stress — no leak detected"
                )
            ),
        )
    )

    return steps


test_post_logout_frenetic_navigation = create_selenium_test(
    name=f"Logout - Session holds under back-forward stress ({_N_CYCLES} cycles)",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_frenetic_navigation(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
    tags=["RI-02"],
)
