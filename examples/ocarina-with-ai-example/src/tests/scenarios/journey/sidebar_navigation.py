"""Sidebar navigation — every authenticated sidebar link routes to its page.

The sidebar is site-wide chrome, but until now only its Logout link was ever
clicked; every other test reaches History / Profile / Home by direct URL. This
test owns the sidebar's navigation links: it logs in, then drives each link a
real user would click and confirms it lands on the right page. (Logout has its
own owning test — see `login/logout.py`.)

Flow:
  open sidebar → click History → verify history page
  → open sidebar → click Profile → verify profile page
  → open sidebar → click Home → verify homepage

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from lib.connectors.test_steps.history import verify_history_page
from lib.connectors.test_steps.home import verify_homepage
from lib.connectors.test_steps.profile import verify_profile_page
from lib.connectors.test_steps.sidebar import (
    navigate_home_via_sidebar,
    navigate_to_history_via_sidebar,
    navigate_to_profile_via_sidebar,
)
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from pages.components.sidebar import Sidebar
from pages.history import HistoryPage
from pages.home import HomePage
from pages.profile import ProfilePage
from tests.scenarios._fragments.auth import login_as_demo_user

if TYPE_CHECKING:
    from ocarina.custom_types.test_components import TestChain
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


def _scenario_sidebar_navigation(driver: WebDriver, logger: ILogger) -> TestChain:
    """Drive each authenticated sidebar link and verify it lands on its page."""
    on_sidebar = Sidebar(driver=driver)
    on_history = HistoryPage(driver=driver)
    on_profile = ProfilePage(driver=driver)
    on_home = HomePage(driver=driver)

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)
    log_and_screenshot = create_log_success_and_take_screenshot(
        driver=driver, logger=logger
    )

    chain = (
        drive_page(
            act(on_sidebar, navigate_to_history_via_sidebar)
            .failure(log_error("Sidebar History link did not navigate"))
            .success(log_success("Clicked History in the sidebar")),
        ),
        drive_page(
            act(on_history, verify_history_page)
            .failure(log_error("History page did not load from sidebar link"))
            .success(log_and_screenshot("Sidebar History link → history page")),
        ),
        drive_page(
            act(on_sidebar, navigate_to_profile_via_sidebar)
            .failure(log_error("Sidebar Profile link did not navigate"))
            .success(log_success("Clicked Profile in the sidebar")),
        ),
        drive_page(
            act(on_profile, verify_profile_page)
            .failure(log_error("Profile page did not load from sidebar link"))
            .success(log_and_screenshot("Sidebar Profile link → profile page")),
        ),
        drive_page(
            act(on_sidebar, navigate_home_via_sidebar)
            .failure(log_error("Sidebar Home link did not navigate"))
            .success(log_success("Clicked Home in the sidebar")),
        ),
        drive_page(
            act(on_home, verify_homepage)
            .failure(log_error("Homepage did not load from sidebar link"))
            .success(log_and_screenshot("Sidebar Home link → homepage")),
        ),
    )

    return chain


test_sidebar_navigation = create_selenium_test(
    name="Sidebar - Navigation links route to their pages",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_sidebar_navigation(driver, logger)
    ),
    pre_test_scenarios_fragments=[login_as_demo_user],
)
