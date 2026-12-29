"""Profile page is accessible to an authenticated user (no editable fields).

Flow:
  open profile page → verify #profile section present
  → verify no editable form fields inside the section (placeholder page, §9.2)

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from lib.connectors.test_steps.profile import (
    open_profile_page,
    verify_profile_has_no_form_fields,
    verify_profile_page,
)
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from pages.profile import ProfilePage
from tests.scenarios._fragments.auth import login_as_demo_user

if TYPE_CHECKING:
    from ocarina.custom_types.test_components import TestChain
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


def _scenario_view_profile(driver: WebDriver, logger: ILogger) -> TestChain:
    """Verify the profile page is accessible to an authenticated user."""
    on_profile = ProfilePage(driver=driver)

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)
    log_and_screenshot = create_log_success_and_take_screenshot(
        driver=driver, logger=logger
    )

    chain = (
        drive_page(
            act(on_profile, open_profile_page)
            .failure(log_error("Failed to navigate to profile page"))
            .success(log_success("Navigated to profile page")),
            act(on_profile, verify_profile_page)
            .failure(log_error("Profile section not found — page not accessible"))
            .success(log_success("Profile page accessible: section #profile present")),
            act(on_profile, verify_profile_has_no_form_fields)
            .failure(log_error("Profile has editable fields"))
            .success(log_and_screenshot("Profile confirmed: no editable fields")),
        ),
    )

    return chain


test_view_profile = create_selenium_test(
    name="Profile - Authenticated access",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_view_profile(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
)
