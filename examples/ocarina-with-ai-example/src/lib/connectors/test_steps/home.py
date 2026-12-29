"""Home page test step connectors."""

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from pages.home import HomePage


def open_home_page(p: HomePage) -> HomePage:
    """Open the CURA homepage."""
    return p.open()


def verify_homepage(p: HomePage) -> HomePage:
    """Verify the homepage is displayed (unauthenticated state)."""
    return p.verify()
