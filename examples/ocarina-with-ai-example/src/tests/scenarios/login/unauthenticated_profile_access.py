"""Profile page is inaccessible to unauthenticated visitors.

Flow:
  navigate to profile URL (no session) → verify profile section inaccessible
  (login section shown instead — server's session check redirected the page)

Pre-fragments: (none) — fresh unauthenticated browser is the entry condition
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from lib.connectors.test_steps.profile import (
    open_profile_page,
    verify_profile_inaccessible,
)
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from pages.profile import ProfilePage

if TYPE_CHECKING:
    from ocarina.custom_types.test_components import TestChain
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


def _scenario_unauthenticated_profile_access(
    driver: WebDriver, logger: ILogger
) -> TestChain:
    """Build the unauthenticated profile access test chain."""
    on_profile = ProfilePage(driver=driver)

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)
    log_and_screenshot = create_log_success_and_take_screenshot(
        driver=driver, logger=logger
    )

    chain = (
        drive_page(
            act(on_profile, open_profile_page)
            .failure(log_error("Navigation to profile URL failed"))
            .success(log_success("Navigated to profile URL without session")),
            act(on_profile, verify_profile_inaccessible)
            .failure(log_error("Profile section accessible without authentication"))
            .success(log_and_screenshot("Profile section correctly inaccessible")),
        ),
    )

    return chain


test_unauthenticated_profile_access = create_selenium_test(
    name="Profile - Unauthenticated Access Blocked",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_unauthenticated_profile_access(driver, logger)
    ),
)
