"""Sidebar navigation test step connectors."""

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from pages.components.sidebar import Sidebar


def logout_session(p: Sidebar) -> Sidebar:
    """Log out by navigating directly to the logout URL (setup/teardown path)."""
    return p.logout()


def logout_via_sidebar(p: Sidebar) -> Sidebar:
    """Log out the way a user does — open the sidebar and click the Logout link."""
    return p.logout_via_sidebar()


def navigate_home_via_sidebar(p: Sidebar) -> Sidebar:
    """Open the sidebar and click the Home link."""
    return p.go_home()


def navigate_to_history_via_sidebar(p: Sidebar) -> Sidebar:
    """Open the sidebar and click the History link."""
    return p.go_to_history()


def navigate_to_profile_via_sidebar(p: Sidebar) -> Sidebar:
    """Open the sidebar and click the Profile link."""
    return p.go_to_profile()


def navigate_to_login_via_sidebar(p: Sidebar) -> Sidebar:
    """Open the sidebar and click the Login link (logged-out state)."""
    return p.go_to_login()
