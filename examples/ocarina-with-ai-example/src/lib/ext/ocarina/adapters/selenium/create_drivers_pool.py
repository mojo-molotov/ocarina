"""Drivers-pool adapter — builds chrome with the consumer password manager off.

Ocarina's `create_selenium_driver` builds a plain chrome. Plain chrome ships
Google's password manager, which runs breach detection on every credential it
sees. CURA's demo password (`ThisIsNotAPassword`, public and hardcoded) is in
Google's leaked-credentials database, so after the first login chrome raises a
native "change your password" modal. That modal is browser chrome, not page
DOM: it is invisible to `elementFromPoint`, it does not block JS, but it
captures all real input — every click and keypress, synthetic or trusted.
The next form interaction (e.g. a re-login submit) goes nowhere.

A real user would click "OK" and carry on; the automation can't see the modal
to dismiss it. The correct fix is to present a clean automation browser rather
than a consumer one — disable the password manager and its leak detection at
driver-build time. This is a fixed environment requirement, not a per-run
choice, so it lives here and not behind a CLI flag.

Only chrome needs the treatment; firefox / edge / safari delegate to Ocarina.

Every browser gets an implicit wait of 0. The page objects wait explicitly, and next
to an explicit wait an implicit one makes each empty `find_elements()` last the whole
timeout.
"""

import atexit
from pathlib import Path
from typing import TYPE_CHECKING

from ocarina.infra.driver_builder import DriverBuilder
from ocarina.infra.drivers_pool import WebDriversPool
from ocarina.infra.selenium.create_driver import create_selenium_driver
from selenium.webdriver.chrome.options import Options as ChromeOptions
from selenium.webdriver.chrome.service import Service as ChromeService
from selenium.webdriver.chrome.webdriver import WebDriver as Chrome

if TYPE_CHECKING:
    from ocarina.custom_types.selenium.built_web_driver import BuiltSeleniumWebDriver
    from ocarina.custom_types.selenium.supported_browsers import (
        SupportedSeleniumBrowser,
    )
    from ocarina.custom_types.selenium.web_drivers_pool import SeleniumWebDriversPool


def _build_clean_chrome(
    *, profile_path: str, driver_path: str, headless: bool
) -> Chrome:
    """Build chrome with the consumer password manager and leak detection off."""
    service = ChromeService(executable_path=driver_path)
    options = ChromeOptions()

    if headless:
        options.add_argument("--headless=new")
    if profile_path:
        options.add_argument(f"--user-data-dir={profile_path}")

    # Present a clean automation browser, not a consumer one — see module docstring.
    options.add_experimental_option(
        "prefs",
        {
            "credentials_enable_service": False,
            "profile.password_manager_enabled": False,
            "profile.password_manager_leak_detection": False,
        },
    )
    options.add_argument("--disable-features=PasswordLeakDetection")

    driver = Chrome(service=service, options=options)
    driver.implicitly_wait(0)
    return driver


def create_selenium_drivers_pool(  # noqa: PLR0913
    *,
    browser: SupportedSeleniumBrowser,
    driver_path: str,
    headless: bool,
    wait_timeout: int,
    max_size: int,
    profile_path: str | None = None,
    tmp_dir_prefix: str = ".webdriver_profile_",
    warmup_timeout: float | None = None,
) -> SeleniumWebDriversPool:
    """Create a WebDriversPool; chrome gets the clean-browser treatment.

    Mirrors `ocarina.infra.selenium.create_drivers_pool.create_selenium_drivers_pool`
    — same signature, same pool wiring — but routes chrome through a builder that
    disables the consumer password manager. Every other browser delegates to
    Ocarina's `create_selenium_driver`. No browser keeps an implicit wait.
    """
    if browser == "chrome":
        resolved_driver_path = str(Path(driver_path).resolve())

        def _create_chrome() -> BuiltSeleniumWebDriver:
            return DriverBuilder(
                build_driver=lambda _profile_path: _build_clean_chrome(
                    profile_path=_profile_path,
                    driver_path=resolved_driver_path,
                    headless=headless,
                ),
                profile_path=profile_path,
                tmp_dir_prefix=tmp_dir_prefix,
            ).build()

        create_driver = _create_chrome
    else:

        def _create_other() -> BuiltSeleniumWebDriver:
            driver, dispose = create_selenium_driver(
                browser=browser,
                driver_path=driver_path,
                headless=headless,
                wait_timeout=wait_timeout,
                profile_path=profile_path,
                tmp_dir_prefix=tmp_dir_prefix,
            )
            driver.implicitly_wait(0)
            return driver, dispose

        create_driver = _create_other

    drivers_pool = WebDriversPool(
        create_driver=create_driver,
        max_size=max_size,
        warmup_timeout=warmup_timeout,
    )
    atexit.register(drivers_pool.shutdown)
    return drivers_pool
