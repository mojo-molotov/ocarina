"""CLI getters from Ocarina's opinionated Selenium launcher."""

from typing import TYPE_CHECKING

from ocarina.opinionated.cli.selenium.cli_store_singleton import (
    SeleniumCliStoreSingleton,
)

if TYPE_CHECKING:
    from ocarina.custom_types.selenium.supported_browsers import (
        SupportedSeleniumBrowser,
    )
    from ocarina.opinionated.loggers.custom_types.supported_loggers import (
        SupportedLogger,
    )


def get_timeout() -> int:
    """Get timeout in seconds from CLI."""
    return SeleniumCliStoreSingleton().get("wait_timeout")


def get_logger_mode() -> SupportedLogger:
    """Get logger mode from CLI."""
    return SeleniumCliStoreSingleton().get("logger")


def get_max_workers() -> int:
    """Get max workers amount from CLI."""
    return SeleniumCliStoreSingleton().get("workers")


def get_only() -> list[str]:
    """Get only test ids from CLI."""
    return SeleniumCliStoreSingleton().get("only")


def get_exclude() -> list[str]:
    """Get excluded test ids from CLI."""
    return SeleniumCliStoreSingleton().get("exclude")


def get_browser() -> SupportedSeleniumBrowser:
    """Get browser from CLI."""
    return SeleniumCliStoreSingleton().get("browser")


def get_driver_path() -> str:
    """Get driver path from CLI."""
    return SeleniumCliStoreSingleton().get("driver_path")


def get_profile_path() -> str | None:
    """Get browser profile path from CLI (None when --profile-path is omitted)."""
    return SeleniumCliStoreSingleton().get("profile_path")


def get_headless() -> bool:
    """Get headless flag from CLI."""
    return SeleniumCliStoreSingleton().get("headless")
