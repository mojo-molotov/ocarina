"""Data-driven failed-login scenarios — one test per row in `_failed_login_cases`.

Flow (each case):
  open login page → submit (case.username, case.password) → verify error alert
  (`p.lead.text-danger` "Login failed!" visible)

Cases (inline dataset — tiny, lives only here):
- Invalid Credentials             — invalid_user / invalid_password
- Empty Credentials               — empty username + empty password
- Wrong-Case Username (lowercase) — the demo username in lowercase, right password
  (CURA's `===` comparison is case-sensitive)
- Wrong-Case Username (uppercase) — the same in uppercase

Pre-fragments: (none) — fresh unauthenticated browser is the entry condition
Post-fragments: (none)
"""

from dataclasses import dataclass
from typing import TYPE_CHECKING, final

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from constants.credentials import DEMO_PASSWORD, DEMO_USERNAME
from lib.connectors.test_steps.login import (
    login_with_credentials,
    open_login_page,
    verify_login_failed,
)
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from pages.login import LoginPage

if TYPE_CHECKING:
    from collections.abc import Sequence

    from ocarina.custom_types.selenium.oc_test_scenario import SeleniumTestScenario
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


@final
@dataclass(frozen=True)
class FailedLoginCase:
    """One failed-login case."""

    label: str  # e.g. "Invalid Credentials" — used in test name and log lines
    username: str
    password: str


_failed_login_cases: Sequence[FailedLoginCase] = (
    FailedLoginCase(
        label="Invalid Credentials",
        username="invalid_user",
        password="invalid_password",  # noqa: S106
    ),
    FailedLoginCase(
        label="Empty Credentials",
        username="",
        password="",
    ),
    FailedLoginCase(
        label="Wrong-Case Username (lowercase)",
        username=DEMO_USERNAME.lower(),
        password=DEMO_PASSWORD,
    ),
    FailedLoginCase(
        label="Wrong-Case Username (uppercase)",
        username=DEMO_USERNAME.upper(),
        password=DEMO_PASSWORD,
    ),
)


def _create_failed_login_scenario(case: FailedLoginCase) -> SeleniumTestScenario:
    """Build a scenario factory bound to a specific failed-login case."""

    def _scenario(driver: WebDriver, logger: ILogger) -> Scenario[WebDriver]:
        on_login = LoginPage(driver=driver, logger=logger)

        log_error = create_just_log_error(logger=logger)
        log_success = create_just_log_success(logger=logger)
        log_and_screenshot = create_log_success_and_take_screenshot(
            driver=driver, logger=logger
        )

        chain = (
            drive_page(
                act(on_login, open_login_page)
                .failure(log_error("Failed to open login page"))
                .success(log_success("Opened login page")),
                act(on_login, login_with_credentials(case.username, case.password))
                .failure(log_error("Failed to submit login form"))
                .success(log_success(f"Submitted login: {case.label.lower()}")),
                act(on_login, verify_login_failed)
                .failure(
                    log_error(f"Error message not shown after {case.label.lower()}")
                )
                .success(log_and_screenshot("Login error message displayed")),
            ),
        )

        return Scenario(test_chain=chain)

    return _scenario


failed_login_tests = [
    create_selenium_test(
        name=f"Login - {case.label}",
        test_scenario=_create_failed_login_scenario(case),
    )
    for case in _failed_login_cases
]
