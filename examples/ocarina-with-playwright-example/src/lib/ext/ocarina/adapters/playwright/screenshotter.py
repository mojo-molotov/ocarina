"""Screenshotter functions."""

from dataclasses import dataclass
from pathlib import Path
from typing import TYPE_CHECKING, Literal

from ocarina.infra.playwright.driver_healthcheck import playwright_driver_healthcheck
from ocarina.infra.screenshotter import Screenshotter, ScreenshotterConfig
from playwright.sync_api import Error as PlaywrightError

if TYPE_CHECKING:
    from ocarina.custom_types.effect import Effect
    from ocarina.infra.playwright.driver import PlaywrightDriver
    from ocarina.ports.ilogger import ILogger
    from playwright.sync_api import Page

_Category = Literal["SUCCESS", "FAIL", "WARNING"]

# The Igoristan shows the API key in clear text while it is being typed, and the
# CI publishes the screenshots: these fields are covered in every one of them.
_FIELDS_TO_MASK = "#otp-api-key, #enter-api-key"


@dataclass(frozen=True)
class _MaskedDriver:
    """The driver, seen by the screenshotter: no way to take an unmasked shot.

    Ocarina calls ``save_screenshot`` when the full page fails. Masking the full
    page alone would leave the secret on that second shot.
    """

    driver: PlaywrightDriver

    def _shoot(self, path: str, *, full_page: bool) -> bool:
        def _shot(page: Page) -> None:
            page.screenshot(
                path=path, full_page=full_page, mask=[page.locator(_FIELDS_TO_MASK)]
            )

        try:
            self.driver.submit(_shot)
        except PlaywrightError:
            return False
        return True

    def save_full_page(self, path: str) -> bool:
        return self._shoot(path, full_page=True)

    def save_screenshot(self, path: str) -> bool:
        return self._shoot(path, full_page=False)


def create_masked_screenshotter(
    driver: PlaywrightDriver, logger: ILogger
) -> Screenshotter[_MaskedDriver]:
    """Create a Screenshotter that hides the secrets typed on the page."""
    return Screenshotter(
        _MaskedDriver(driver),
        logger,
        ScreenshotterConfig[_MaskedDriver](
            output_dir=Path.cwd() / ".screenshots",
            file_ext=".png",
            health_check=lambda masked: playwright_driver_healthcheck(masked.driver),
            save_full_page=_MaskedDriver.save_full_page,
            default_burst_delay=0.5,
        ),
    )


def take_screenshot(
    *, driver: PlaywrightDriver, logger: ILogger, category: _Category
) -> None:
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
