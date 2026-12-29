"""Log callback factories for act failure/success handlers."""

from typing import TYPE_CHECKING

from ocarina.infra.selenium.create_screenshotter import create_selenium_screenshotter

if TYPE_CHECKING:
    from collections.abc import Callable

    from ocarina.dsl.testing_with_railway.internals.action_chain import (
        FailureHandler,
        SuccHandler,
    )
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


def create_just_log_error(*, logger: ILogger) -> Callable[[str], FailureHandler]:
    """Build a failure handler that logs the error message."""
    return lambda msg: lambda exc: logger.error(msg, exc=exc)


def create_just_log_success(*, logger: ILogger) -> Callable[[str], SuccHandler]:
    """Build a success handler that logs the success message."""

    def unwrapped(msg: str) -> SuccHandler:
        def _effect() -> None:
            logger.success(msg)

        return _effect

    return unwrapped


def create_log_success_and_take_screenshot(
    *, driver: WebDriver, logger: ILogger
) -> Callable[[str], SuccHandler]:
    """Build a success handler that logs the message and captures a screenshot."""
    screenshotter = create_selenium_screenshotter(driver, logger)

    def unwrapped(msg: str) -> SuccHandler:
        def _effect() -> None:
            logger.success(msg)
            screenshotter.take_screenshot(prefix="PASS", shots=1)

        return _effect

    return unwrapped
