"""Authentication failure modes suite — bad credentials and unauthorized access."""

from typing import TYPE_CHECKING

from lib.ext.ocarina.adapters.selenium.test_suite import TestSuite
from tests.scenarios.login.failed_logins import failed_login_tests
from tests.scenarios.login.unauthenticated_appointment_access import (
    test_unauthenticated_appointment_access,
)
from tests.scenarios.login.unauthenticated_history_access import (
    test_unauthenticated_history_access,
)
from tests.scenarios.login.unauthenticated_profile_access import (
    test_unauthenticated_profile_access,
)

if TYPE_CHECKING:
    from ocarina.custom_types.selenium.web_drivers_pool import SeleniumWebDriversPool


def create_authentication_failure_modes_suite(
    *,
    drivers_pool: SeleniumWebDriversPool,
) -> TestSuite:
    """Create the authentication failure modes suite."""
    return TestSuite(
        name="Failure modes",
        tests=[
            *failed_login_tests,
            test_unauthenticated_history_access,
            test_unauthenticated_appointment_access,
            test_unauthenticated_profile_access,
        ],
        drivers_pool=drivers_pool,
    )
