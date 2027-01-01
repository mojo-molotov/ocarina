"""Reusable scenario fragments for authentication preconditions."""

from typing import TYPE_CHECKING

from ocarina.opinionated.dsl.drive_page import drive_page

from constants.credentials import DEMO_PASSWORD, DEMO_USERNAME
from lib.connectors.test_steps.login import (
    login_with_credentials,
    open_login_page,
    verify_login_success,
)
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
)
from pages.login import LoginPage

if TYPE_CHECKING:
    from collections.abc import Sequence

    from ocarina.dsl.testing_with_railway.chain_actions import ChainRunner
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


def login_as_demo_user(
    driver: WebDriver, logger: ILogger
) -> Sequence[ChainRunner[LoginPage]]:
    """Authenticate as the demo user. Use as a pre_test_scenarios_fragment.

    No screenshot on the verify step — login here is setup, not the focus
    of the test, so it stays out of the per-test DOCX proof.
    """
    on_login = LoginPage(driver=driver, logger=logger)

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)

    chain = (
        drive_page(
            act(on_login, open_login_page)
            .failure(log_error("Failed to open login page"))
            .success(log_success("Opened login page")),
            act(on_login, login_with_credentials(DEMO_USERNAME, DEMO_PASSWORD))
            .failure(log_error("Failed to submit login"))
            .success(log_success(f"Submitted login as {DEMO_USERNAME}")),
            act(on_login, verify_login_success)
            .failure(log_error("Login verification failed"))
            .success(log_success("Login verified")),
        ),
    )

    return chain
