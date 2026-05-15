"""Login test step connectors."""

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Callable

    from pages.login import LoginPage


def open_login_page(p: LoginPage) -> LoginPage:
    """Open the login page."""
    return p.open()


def verify_login_page(p: LoginPage) -> LoginPage:
    """Verify the login form is present (we are on the login page)."""
    return p.verify()


def login_with_credentials(
    username: str,
    password: str,
) -> Callable[[LoginPage], LoginPage]:
    """Login with provided credentials (closure pattern)."""

    def unwrapped(p: LoginPage) -> LoginPage:
        return p.enter_username(username).enter_password(password).submit_login()

    return unwrapped


def verify_login_success(p: LoginPage) -> LoginPage:
    """Verify login was successful."""
    return p.verify_login_success()


def verify_login_failed(p: LoginPage) -> LoginPage:
    """Verify login failure error message is shown."""
    return p.verify_login_failed()
