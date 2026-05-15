"""Profile page test step connectors."""

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from pages.profile import ProfilePage


def open_profile_page(p: ProfilePage) -> ProfilePage:
    """Open the profile page."""
    return p.open()


def verify_profile_page(p: ProfilePage) -> ProfilePage:
    """Verify the profile section is loaded."""
    return p.verify()


def verify_profile_inaccessible(p: ProfilePage) -> ProfilePage:
    """Assert the profile section is absent (unauthenticated redirect)."""
    return p.verify_profile_inaccessible()


def verify_profile_has_no_form_fields(p: ProfilePage) -> ProfilePage:
    """Assert profile section has no editable form fields."""
    return p.verify_has_no_form_fields()
