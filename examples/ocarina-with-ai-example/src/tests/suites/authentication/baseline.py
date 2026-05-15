"""Authentication baseline suite — the smoke prerequisite for the whole cycle.

If a demo user can't log in, deeper tests aren't worth running.
"""

from typing import TYPE_CHECKING

from lib.ext.ocarina.adapters.selenium.test_suite import TestSuite
from tests.scenarios.login.valid_login import test_valid_login

if TYPE_CHECKING:
    from ocarina.custom_types.selenium.web_drivers_pool import SeleniumWebDriversPool


def create_authentication_baseline_suite(
    *,
    drivers_pool: SeleniumWebDriversPool,
) -> TestSuite:
    """Create the authentication baseline suite."""
    return TestSuite(
        name="Authentication baseline",
        tests=[test_valid_login],
        drivers_pool=drivers_pool,
    )
