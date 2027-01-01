"""Appointment Confirmation Page Object Model."""

from typing import TYPE_CHECKING, final

from ocarina.custom_errors.test_framework.pages import PageVerificationError
from ocarina.infra.selenium.mixins import SeleniumTitleMixin
from ocarina.pom.base import POMBase
from selenium.common.exceptions import TimeoutException
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as ec
from selenium.webdriver.support.wait import WebDriverWait

from constants.urls import APPOINTMENT_PHP_URL
from lib.errors import UnexpectedResultError
from lib.ext.ocarina.adapters.selenium.cli_getters import get_timeout

if TYPE_CHECKING:
    from selenium.webdriver.remote.webdriver import WebDriver

    from lib.errors import KnownGapError

# Fixed assertion window — independent of --wait-timeout so bumping that flag
# for driver stability doesn't inflate every gap test by the same delta.
_REJECTION_WINDOW: float = 10.0


@final
class ConfirmationPage(SeleniumTitleMixin, POMBase):
    """CURA Healthcare appointment confirmation page (section #summary)."""

    _heading = (By.XPATH, "//h2[normalize-space()='Appointment Confirmation']")
    _lbl_facility = (By.ID, "facility")
    _lbl_readmission = (By.ID, "hospital_readmission")
    _lbl_program = (By.ID, "program")
    _lbl_visit_date = (By.ID, "visit_date")
    _lbl_comment = (By.ID, "comment")

    def __init__(self, *, driver: WebDriver) -> None:
        """Initialize confirmation page."""
        self._driver = driver

    def verify(self, *, timeout: float | None = None) -> ConfirmationPage:
        """Verify the confirmation section is visible."""
        resolved = timeout if timeout is not None else get_timeout()
        try:
            WebDriverWait(self._driver, resolved).until(
                ec.visibility_of_element_located(self._heading)
            )
        except TimeoutException as exc:
            msg = "The appointment confirmation is not displayed"
            raise PageVerificationError(msg) from exc
        return self

    def verify_facility(self, expected: str) -> ConfirmationPage:
        """Assert the confirmed facility matches the expected value."""
        actual = (
            WebDriverWait(self._driver, get_timeout())
            .until(ec.visibility_of_element_located(self._lbl_facility))
            .text
        )
        if actual != expected:
            msg = f"Facility mismatch: expected '{expected}', got '{actual}'"
            raise UnexpectedResultError(msg, expected=expected, actual=actual)
        return self

    def verify_visit_date(self, expected: str) -> ConfirmationPage:
        """Assert the confirmed visit date matches the expected value."""
        actual = (
            WebDriverWait(self._driver, get_timeout())
            .until(ec.visibility_of_element_located(self._lbl_visit_date))
            .text
        )
        if actual != expected:
            msg = f"Visit date mismatch: expected '{expected}', got '{actual}'"
            raise UnexpectedResultError(msg, expected=expected, actual=actual)
        return self

    def verify_program(self, expected: str) -> ConfirmationPage:
        """Assert the confirmed healthcare program matches the expected value."""
        actual = (
            WebDriverWait(self._driver, get_timeout())
            .until(ec.visibility_of_element_located(self._lbl_program))
            .text
        )
        if actual != expected:
            msg = f"Program mismatch: expected '{expected}', got '{actual}'"
            raise UnexpectedResultError(msg, expected=expected, actual=actual)
        return self

    def verify_comment(self, expected: str) -> ConfirmationPage:
        """Assert the confirmed comment matches the expected value."""
        actual = (
            WebDriverWait(self._driver, get_timeout())
            .until(ec.visibility_of_element_located(self._lbl_comment))
            .text
        )
        if actual != expected:
            msg = f"Comment mismatch: expected '{expected}', got '{actual}'"
            raise UnexpectedResultError(msg, expected=expected, actual=actual)
        return self

    def verify_rejected(
        self, *, gap: type[KnownGapError], message: str
    ) -> ConfirmationPage:
        """Assert CURA rejected the booking, or raise the known gap it proves.

        Only for bookings that CURA should refuse. While the gap exists, the
        confirmation arrives at once: `gap` is raised with `message`, and not retried.

        This method never passes yet. CURA has never refused a booking, so there is
        no refusal to look for, and no confirmation proves nothing: the click may have
        done nothing, or the server may be slow. The day CURA refuses, wait here for
        what it shows, and return on that.
        """
        try:
            WebDriverWait(self._driver, _REJECTION_WINDOW).until(
                ec.url_contains(APPOINTMENT_PHP_URL)
            )
        except TimeoutException as exc:
            msg = (
                "Inconclusive: no confirmation, and no known sign of a refusal. "
                "Check that the booking was sent."
            )
            raise PageVerificationError(msg) from exc
        raise gap(message)

    def verify_readmission_confirmed(self) -> ConfirmationPage:
        """Assert hospital readmission is confirmed as 'Yes'."""
        actual = (
            WebDriverWait(self._driver, get_timeout())
            .until(ec.visibility_of_element_located(self._lbl_readmission))
            .text
        )
        if actual != "Yes":
            msg = f"Readmission mismatch: expected 'Yes', got '{actual}'"
            raise UnexpectedResultError(msg, expected="Yes", actual=actual)
        return self
