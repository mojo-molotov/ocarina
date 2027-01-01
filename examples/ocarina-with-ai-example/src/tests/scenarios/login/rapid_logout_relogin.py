"""Session integrity under rapid logout/re-login cycles (probe).

Probes session bleed, cookie reuse across logout, rapid-login throttling, and
Heroku session-store races. Cycle count matches the back/forward frenetic stress
so the two probes compose cleanly in the matrix.

Flow:
  book one appointment (establish session state) → verify it shows in history
  → for N cycles: logout → relogin → open history → verify empty (no bleed)
  → final open history → verify empty (session integrity held)
  (N_CYCLES = 3)

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from constants.booking import MEDICARE, TOKYO
from constants.credentials import DEMO_PASSWORD, DEMO_USERNAME
from lib.connectors.test_steps.appointment import (
    fill_appointment,
    open_appointment_page,
    submit_appointment,
)
from lib.connectors.test_steps.confirmation import verify_booking_confirmed
from lib.connectors.test_steps.history import (
    open_history_page,
    verify_facility_in_history,
    verify_history_is_empty,
    verify_history_page,
)
from lib.connectors.test_steps.login import (
    login_with_credentials,
    open_login_page,
    verify_login_success,
)
from lib.connectors.test_steps.sidebar import logout_session
from lib.dates import in_days
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from pages.appointment import AppointmentPage
from pages.components.sidebar import Sidebar
from pages.confirmation import ConfirmationPage
from pages.history import HistoryPage
from pages.login import LoginPage
from tests.scenarios._fragments.auth import login_as_demo_user

if TYPE_CHECKING:
    from ocarina.custom_types.test_components import TestChain
    from ocarina.dsl.testing_with_railway.chain_actions import ChainRunner
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver

_N_CYCLES = 3
_FACILITY = TOKYO
_PROGRAM = MEDICARE
_VISIT_DATE = in_days(45)
_COMMENT = "Session rotation probe — initial booking"


def _scenario_rapid_logout_relogin(driver: WebDriver, logger: ILogger) -> TestChain:
    """Book once, then cycle logout/relogin and check history stays empty."""
    on_appointment = AppointmentPage(driver=driver, logger=logger)
    on_confirmation = ConfirmationPage(driver=driver)
    on_history = HistoryPage(driver=driver)
    on_login = LoginPage(driver=driver, logger=logger)
    on_sidebar = Sidebar(driver=driver)

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)
    log_and_screenshot = create_log_success_and_take_screenshot(
        driver=driver, logger=logger
    )

    steps: list[
        ChainRunner[AppointmentPage]
        | ChainRunner[ConfirmationPage]
        | ChainRunner[HistoryPage]
        | ChainRunner[Sidebar]
        | ChainRunner[LoginPage]
    ] = [
        # Establish visible session state: book one appointment.
        drive_page(
            act(on_appointment, open_appointment_page)
            .failure(log_error("Failed to open appointment page"))
            .success(log_success("Opened appointment page")),
            act(
                on_appointment,
                fill_appointment(_FACILITY, _PROGRAM, _VISIT_DATE, _COMMENT),
            )
            .failure(log_error("Failed to fill appointment"))
            .success(log_success(f"Filled appointment: {_FACILITY} / {_VISIT_DATE}")),
            act(on_appointment, submit_appointment)
            .failure(log_error("Failed to submit appointment"))
            .success(log_and_screenshot("Submitted appointment")),
        ),
        drive_page(
            act(on_confirmation, verify_booking_confirmed)
            .failure(log_error("Booking confirmation not displayed"))
            .success(log_and_screenshot("Booking confirmed")),
        ),
        drive_page(
            act(on_history, open_history_page)
            .failure(log_error("Failed to open history page"))
            .success(log_success("Opened history (initial session has state)")),
            act(on_history, verify_history_page)
            .failure(log_error("History section failed to load"))
            .success(log_success("History section loaded")),
            act(on_history, verify_facility_in_history(_FACILITY))
            .failure(log_error(f"Initial booking for {_FACILITY} not found in history"))
            .success(
                log_and_screenshot(f"Initial session shows {_FACILITY} in history")
            ),
        ),
    ]

    # Rapid logout/relogin cycles. After each relogin, history must be empty —
    # if it isn't, state from the previous session has leaked into the new one.
    for cycle in range(1, _N_CYCLES + 1):
        steps.append(
            drive_page(
                act(on_sidebar, logout_session)
                .failure(log_error(f"Failed to log out (cycle {cycle})"))
                .success(log_and_screenshot(f"Logged out (cycle {cycle})")),
            )
        )
        steps.append(
            drive_page(
                act(on_login, open_login_page)
                .failure(log_error(f"Failed to open login page (cycle {cycle})"))
                .success(log_success(f"Opened login page (cycle {cycle})")),
                act(on_login, login_with_credentials(DEMO_USERNAME, DEMO_PASSWORD))
                .failure(log_error(f"Failed to submit login (cycle {cycle})"))
                .success(
                    log_success(f"Submitted login as {DEMO_USERNAME} (cycle {cycle})")
                ),
                act(on_login, verify_login_success)
                .failure(log_error(f"Login verification failed (cycle {cycle})"))
                .success(log_and_screenshot(f"Logged back in (cycle {cycle})")),
            )
        )
        steps.append(
            drive_page(
                act(on_history, open_history_page)
                .failure(log_error(f"Failed to open history (cycle {cycle})"))
                .success(log_success(f"Opened history (cycle {cycle})")),
                act(on_history, verify_history_is_empty)
                .failure(
                    log_error(
                        f"History not empty after cycle {cycle} — previous session"
                        " state leaked into this one"
                    )
                )
                .success(
                    log_and_screenshot(
                        f"History empty after cycle {cycle} — no session bleed"
                    )
                ),
            )
        )

    # Final direct re-check of the empty history page after all the cycles.
    steps.append(
        drive_page(
            act(on_history, open_history_page)
            .failure(log_error("Failed to reopen history for final assertion"))
            .success(log_success("Final history check")),
            act(on_history, verify_history_is_empty)
            .failure(
                log_error(
                    f"History not empty after {_N_CYCLES} cycles — session integrity"
                    " degraded"
                )
            )
            .success(
                log_and_screenshot(
                    f"Session integrity held across {_N_CYCLES} rapid logout/relogin"
                    " cycles — history empty, no bleed"
                )
            ),
        )
    )

    return steps


test_rapid_logout_relogin = create_selenium_test(
    name=(
        f"Logout - Session integrity under rapid logout-relogin ({_N_CYCLES} cycles)"
    ),
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_rapid_logout_relogin(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
)
