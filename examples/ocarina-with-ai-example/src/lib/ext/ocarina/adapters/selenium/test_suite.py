"""TestSuite adapter for CURA tests."""

from typing import TYPE_CHECKING, final

from ocarina.dsl.testing.oc_test_suite import TestSuite as OriginalTestSuite
from ocarina.infra.selenium.create_screenshotter import (
    create_selenium_screenshotter,
)

from constants.transient_errors import transient_errors
from lib.ext.ocarina.adapters.agnostic.run import create_recording_logger
from lib.ext.ocarina.adapters.selenium.cli_getters import (
    get_exclude,
    get_logger_mode,
    get_only,
    get_tags,
)

if TYPE_CHECKING:
    from collections.abc import Sequence

    from ocarina.custom_types.selenium.web_drivers_pool import SeleniumWebDriversPool
    from ocarina.custom_types.thunk import Thunk
    from ocarina.dsl.testing.oc_test import Test
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver

# Enough for a cold Heroku dyno or a POST that it drops under load
# (IDENTIFIED_GAPS.md §A-ENV-1). More would hide a real flake.
_MAX_RETRIES = 4


def _take_screenshot_on_fail(driver: WebDriver, logger: ILogger, prefix: str) -> None:
    """Take 4 screenshots of a failure, and one of what a watcher reports."""
    create_selenium_screenshotter(driver, logger).take_screenshot(
        prefix=prefix, burst_delay=0.350, shots=4 if prefix == "FAIL" else 1
    )


@final
class TestSuite(OriginalTestSuite["WebDriver"]):
    """TestSuite adapter."""

    def __init__(  # noqa: PLR0913
        self,
        *,
        name: str,
        tests: Sequence[Test[WebDriver]],
        drivers_pool: SeleniumWebDriversPool,
        create_logger: Thunk[ILogger] | None = None,
        autoscreen_on_fail: bool = True,
        saturate_workers: bool | None = None,
        tags: Sequence[str] = (),
    ) -> None:
        """Initialize the TestSuite."""
        if create_logger is None:

            def _create_logger() -> ILogger:
                return create_recording_logger(get_logger_mode())

            create_logger = _create_logger

        super().__init__(
            name=name,
            tests=tests,
            only_ids=get_only(),
            exclude_ids=get_exclude(),
            max_retries_per_test=_MAX_RETRIES,
            create_logger=create_logger,
            drivers_pool=drivers_pool,
            autoscreen_on_fail=autoscreen_on_fail,
            take_screenshot=_take_screenshot_on_fail,
            transient_errors=transient_errors,
            saturate_workers=saturate_workers,
            tags=tags,
            only_tags=get_tags(),
        )
