"""Sidebar navigation — the Login link routes to the login page (logged out).

Companion to `sidebar_navigation.py`, which covers the *authenticated* sidebar
links (History / Profile / Home). The Login link only appears in the
logged-out state, so it needs its own logged-out scenario — without it, that
sidebar link would have no coverage at all.

Flow:
  open homepage (logged out) → verify homepage
  → open sidebar → click Login → verify login page

Pre-fragments: (none) — runs logged out
Post-fragments: (none)
"""

from typing import TYPE_CHECKING

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.selenium.create_test import create_selenium_test
from ocarina.opinionated.dsl.drive_page import drive_page

from lib.connectors.test_steps.home import open_home_page, verify_homepage
from lib.connectors.test_steps.login import verify_login_page
from lib.connectors.test_steps.sidebar import navigate_to_login_via_sidebar
from lib.ext.ocarina.adapters.agnostic.act import act
from lib.ext.ocarina.adapters.selenium.logs import (
    create_just_log_error,
    create_just_log_success,
    create_log_success_and_take_screenshot,
)
from pages.components.sidebar import Sidebar
from pages.home import HomePage
from pages.login import LoginPage

if TYPE_CHECKING:
    from ocarina.custom_types.test_components import TestChain
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


def _scenario_sidebar_login_navigation(driver: WebDriver, logger: ILogger) -> TestChain:
    """Drive the logged-out sidebar Login link and verify it lands on login."""
    on_home = HomePage(driver=driver)
    on_sidebar = Sidebar(driver=driver)
    on_login = LoginPage(driver=driver, logger=logger)

    log_error = create_just_log_error(logger=logger)
    log_success = create_just_log_success(logger=logger)
    log_and_screenshot = create_log_success_and_take_screenshot(
        driver=driver, logger=logger
    )

    chain = (
        drive_page(
            act(on_home, open_home_page)
            .failure(log_error("Failed to open the homepage"))
            .success(log_success("Opened the homepage (logged out)")),
            act(on_home, verify_homepage)
            .failure(log_error("Homepage did not load"))
            .success(log_and_screenshot("Homepage loaded — logged out, sidebar ready")),
        ),
        drive_page(
            act(on_sidebar, navigate_to_login_via_sidebar)
            .failure(log_error("Sidebar Login link did not navigate"))
            .success(log_success("Clicked Login in the sidebar")),
        ),
        drive_page(
            act(on_login, verify_login_page)
            .failure(log_error("Login page did not load from sidebar link"))
            .success(log_and_screenshot("Sidebar Login link → login page")),
        ),
    )

    return chain


test_sidebar_login_navigation = create_selenium_test(
    name="Sidebar - Login link routes to the login page",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_scenario_sidebar_login_navigation(driver, logger)
    ),
)
