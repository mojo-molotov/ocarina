"""Screenshotter functions."""

from contextlib import suppress
from dataclasses import dataclass
from pathlib import Path
from typing import TYPE_CHECKING, Literal, cast

from ocarina.infra.screenshotter import Screenshotter, ScreenshotterConfig
from ocarina.infra.selenium.driver_healthcheck import driver_healthcheck
from selenium.common import WebDriverException

if TYPE_CHECKING:
    from collections.abc import Callable

    from ocarina.custom_types.effect import Effect
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.firefox.webdriver import WebDriver as FirefoxWebDriver
    from selenium.webdriver.remote.webdriver import WebDriver

_Category = Literal["SUCCESS", "FAIL", "WARNING"]

# The Igoristan shows the API key in clear text while it is being typed, and the
# CI publishes the screenshots: these fields are blacked out in every one of them.
# A filter, and not "visibility: hidden": the test can still use the field.
# The background too: a field without one lets the page show through, and its text
# would stay readable, in black on white.
_FIELDS_TO_MASK = "#otp-api-key, #enter-api-key"
_SET_MASK_JS = """
for (const field of document.querySelectorAll(arguments[0])) {
    field.style.background = arguments[1];
    field.style.filter = arguments[1] ? "brightness(0)" : "";
}
"""


@dataclass(frozen=True)
class _MaskedDriver:
    """The driver, seen by the screenshotter: no way to take an unmasked shot.

    Ocarina calls ``save_screenshot`` when the full page fails, and always does
    on Chrome. Masking the full page alone would leave the secret on that shot.
    """

    driver: WebDriver

    def _shoot(self, shot: Callable[[], bool]) -> bool:
        try:
            self.driver.execute_script(_SET_MASK_JS, _FIELDS_TO_MASK, "black")
        except WebDriverException:
            return False  # Not masked: no shot.
        try:
            return shot()
        except WebDriverException:
            return False
        finally:
            with suppress(WebDriverException):
                self.driver.execute_script(_SET_MASK_JS, _FIELDS_TO_MASK, "")

    def save_full_page(self, path: str) -> bool:
        if not hasattr(self.driver, "save_full_page_screenshot"):
            return False
        firefox = cast("FirefoxWebDriver", self.driver)
        return self._shoot(lambda: firefox.save_full_page_screenshot(path))

    def save_screenshot(self, path: str) -> bool:
        return self._shoot(lambda: self.driver.save_screenshot(path))


def create_masked_screenshotter(
    driver: WebDriver, logger: ILogger
) -> Screenshotter[_MaskedDriver]:
    """Create a Screenshotter that hides the secrets typed on the page."""
    return Screenshotter(
        _MaskedDriver(driver),
        logger,
        ScreenshotterConfig[_MaskedDriver](
            output_dir=Path.cwd() / ".screenshots",
            file_ext=".png",
            health_check=lambda masked: driver_healthcheck(masked.driver),
            save_full_page=_MaskedDriver.save_full_page,
            default_burst_delay=0.5,
        ),
    )


def take_screenshot(*, driver: WebDriver, logger: ILogger, category: _Category) -> None:
    """Take a screenshot (standardized prefixes)."""
    screenshotter = create_masked_screenshotter(driver, logger)
    take_screenshot_dispatchers: dict[_Category, Effect] = {
        "FAIL": lambda: screenshotter.take_screenshot(
            prefix="FAIL", shots=3, burst_delay=0.5
        ),
        "SUCCESS": lambda: screenshotter.take_screenshot(prefix="SUCCESS"),
        "WARNING": lambda: screenshotter.take_screenshot(prefix="WARNING"),
    }

    take_screenshot_dispatchers[category]()
