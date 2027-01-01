"""Appointment History Page Object Model."""

from typing import TYPE_CHECKING, final

from ocarina.custom_errors.test_framework.pages import PageVerificationError
from ocarina.infra.selenium.mixins import SeleniumTitleMixin
from ocarina.pom.base import POMBase
from selenium.common.exceptions import TimeoutException
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as ec
from selenium.webdriver.support.wait import WebDriverWait

from constants.urls import HISTORY_URL
from lib.errors import (
    BackForwardCacheExposureError,
    HistoryNotSortedByDateError,
    UnexpectedResultError,
)
from lib.ext.ocarina.adapters.selenium.browser_navigation import (
    SeleniumBackAndForwardNavigationMixin,
)
from lib.ext.ocarina.adapters.selenium.cli_getters import get_timeout

if TYPE_CHECKING:
    from collections.abc import Sequence

    from selenium.webdriver.remote.webdriver import WebDriver


@final
class HistoryPage(SeleniumBackAndForwardNavigationMixin, SeleniumTitleMixin, POMBase):
    """CURA Healthcare appointment history page."""

    _section = (By.ID, "history")
    _appointment_cards = (By.CSS_SELECTOR, ".panel.panel-info")
    _card_headings = (By.CSS_SELECTOR, ".panel.panel-info .panel-heading")
    _empty_message = (By.XPATH, "//*[normalize-space()='No appointment.']")
    _btn_go_homepage = (By.XPATH, "//a[normalize-space()='Go to Homepage']")

    def __init__(self, *, driver: WebDriver, url: str = HISTORY_URL) -> None:
        """Initialize history page."""
        self._driver = driver
        self._url = url

    def open(self) -> HistoryPage:
        """Open the appointment history page."""
        self._driver.get(self._url)
        return self

    def verify(self, *, timeout: float | None = None) -> HistoryPage:
        """Verify the history section is loaded."""
        resolved = timeout if timeout is not None else get_timeout()
        try:
            WebDriverWait(self._driver, resolved).until(
                ec.presence_of_element_located(self._section)
            )
        except TimeoutException as exc:
            msg = "The appointment history is not displayed"
            raise PageVerificationError(msg) from exc
        return self

    def _shows(self, locator: tuple[str, str]) -> bool:
        """Tell whether the element is on screen now. A timeout alone proves nothing."""
        return any(el.is_displayed() for el in self._driver.find_elements(*locator))

    def verify_is_empty(self) -> HistoryPage:
        """Assert empty-state UI: 'No appointment.' text and homepage button visible."""
        timeout = get_timeout()
        try:
            WebDriverWait(self._driver, timeout).until(
                ec.visibility_of_element_located(self._empty_message)
            )
            WebDriverWait(self._driver, timeout).until(
                ec.visibility_of_element_located(self._btn_go_homepage)
            )
        except TimeoutException as exc:
            if self._shows(self._appointment_cards):
                msg = "The history of a new session already shows appointments"
                raise UnexpectedResultError(msg) from exc
            msg = "The empty state of the history is not displayed"
            raise PageVerificationError(msg) from exc
        return self

    def click_go_to_homepage(self) -> HistoryPage:
        """Click the 'Go to Homepage' button on the empty-history page."""
        WebDriverWait(self._driver, get_timeout()).until(
            ec.element_to_be_clickable(self._btn_go_homepage)
        ).click()
        return self

    def _find_card(self, visit_date: str | None):
        """Return the card matching visit_date, or the first card if None."""
        cards = self._driver.find_elements(*self._appointment_cards)
        if not cards:
            msg = "Expected at least one appointment in history, found none"
            raise UnexpectedResultError(msg)
        if visit_date is None:
            return cards[0]
        for card in cards:
            headings = card.find_elements(By.CSS_SELECTOR, ".panel-heading")
            if headings and headings[0].text.strip() == visit_date:
                return card
        msg = f"No history card found with visit date '{visit_date}'"
        raise UnexpectedResultError(msg)

    def verify_booking_in_history(
        self,
        *,
        facility: str,
        program: str,
        comment: str,
        visit_date: str | None = None,
        readmission: bool = False,
    ) -> HistoryPage:
        """Assert a history card matches the expected booking field values.

        If visit_date is given, the card whose panel heading matches that
        date is used; otherwise the first (most recent) card is checked.
        """
        card = self._find_card(visit_date)
        expected_fields: dict[str, str] = {
            "facility": facility,
            "program": program,
            "comment": comment,
            "hospital_readmission": "Yes" if readmission else "No",
        }
        for field_id, value in expected_fields.items():
            els = card.find_elements(By.XPATH, f".//*[@id='{field_id}']")
            if not els:
                msg = f"History card field '{field_id}' not found"
                raise UnexpectedResultError(msg)
            actual = els[0].text
            if actual != value:
                msg = (
                    f"History card '{field_id}' mismatch:"
                    f" expected '{value}', got '{actual}'"
                )
                raise UnexpectedResultError(msg, expected=value, actual=actual)
        return self

    def verify_facility_in_history(self, expected: str) -> HistoryPage:
        """Assert at least one appointment card contains the expected facility name."""
        facility_els = self._driver.find_elements(By.XPATH, "//*[@id='facility']")
        for el in facility_els:
            if expected in el.text:
                return self
        msg = f"No appointment card found with facility '{expected}'"
        raise UnexpectedResultError(msg)

    def verify_visit_dates_in_history(
        self, expected_dates: Sequence[str]
    ) -> HistoryPage:
        """Assert every expected visit date has its own history card.

        Each card's panel heading is its visit date. Used to verify that a
        batch of bookings was *all* recorded — not merely that one of them was.
        """
        headings = {
            h.text.strip() for h in self._driver.find_elements(*self._card_headings)
        }
        missing = [d for d in expected_dates if d not in headings]
        if missing:
            msg = f"History missing cards for visit dates: {missing}"
            raise UnexpectedResultError(
                msg,
                expected=", ".join(expected_dates),
                actual=", ".join(sorted(headings)),
            )
        return self

    def verify_date_order_in_history(
        self, *, first_in_list: str, second_in_list: str
    ) -> HistoryPage:
        """Assert first_in_list card appears before second_in_list card in history."""
        headings = self._driver.find_elements(*self._card_headings)
        positions: dict[str, int] = {}
        for i, heading in enumerate(headings):
            date = heading.text.strip()
            if date in (first_in_list, second_in_list):
                positions[date] = i
        missing = {first_in_list, second_in_list} - positions.keys()
        if missing:
            msg = f"History cards not found for dates: {missing}"
            raise UnexpectedResultError(msg)
        if positions[first_in_list] >= positions[second_in_list]:
            msg = (
                f"History ordering: expected '{first_in_list}' before"
                f" '{second_in_list}', got indices"
                f" {positions[first_in_list]} vs {positions[second_in_list]}"
            )
            raise HistoryNotSortedByDateError(msg)
        return self

    def verify_history_inaccessible(self) -> HistoryPage:
        """Assert redirect away from history URL (unauthenticated access blocked)."""
        try:
            WebDriverWait(self._driver, get_timeout()).until(ec.url_changes(self._url))
        except TimeoutException as exc:
            if self._shows(self._section):
                msg = "The history opened without a login"
                raise UnexpectedResultError(msg) from exc
            msg = "No redirect to the login, and no history either"
            raise PageVerificationError(msg) from exc
        return self

    def verify_back_button_did_not_restore_view(self) -> HistoryPage:
        """Assert back-navigation did not leave the authenticated view on screen.

        Call directly after `navigate_back()`, which has already waited for the
        URL to settle — so this opens with a point-in-time URL check, not a wait.

        A browser that honours the history page's `no-store` headers re-requests
        it on back-navigation; the server sees no session and redirects, so the
        URL leaves `history.php` and there is no exposure. A browser whose
        back-forward cache restores the `no-store` snapshot anyway shows the
        authenticated view with no server round-trip — the exposure asserted
        against here.

        When the view *is* still on screen, the cause is confirmed the
        standardised way (see CLAUDE.md "Confirming a back-forward-cache
        exposure"): a forced `refresh()` always hits the server, unlike
        back-navigation. If that reload redirects, back() must have served a
        local cached snapshot — a back-forward-cache exposure, raised as
        `BackForwardCacheExposureError` (a dedicated, non-transient exception:
        the finding is deterministic and must never be auto-retried). If the
        reload does not redirect, the server itself is failing to invalidate —
        the worse finding, raised as an `UnexpectedResultError`.
        """
        if "history.php" not in self._driver.current_url:
            return self
        self._driver.refresh()
        try:
            WebDriverWait(self._driver, get_timeout()).until(
                lambda driver: "history.php" not in driver.current_url
            )
        except TimeoutException as exc:
            if self._shows(self._section):
                msg = (
                    "History page still reachable after logout even on a forced"
                    " reload — the server is not invalidating the session"
                )
                raise UnexpectedResultError(msg) from exc
            msg = "No redirect to the login, and no history either"
            raise PageVerificationError(msg) from exc
        msg = (
            "Back-button restored the authenticated history view from the"
            " browser's back-forward cache: the view was on screen after"
            " back-navigation with no server round-trip, yet a forced reload"
            " redirected away — the server-side session is invalid and only the"
            " cache layer exposed it"
        )
        raise BackForwardCacheExposureError(msg)

    def verify_inaccessible_on_reload(self) -> HistoryPage:
        """Assert a forced reload after logout redirects away from the history page.

        Call after `navigate_back()`. `driver.refresh()` always hits the server,
        unlike back-navigation which a back-forward cache can serve locally, so
        this isolates the server's session invalidation from the browser's cache
        behaviour: it passes on every browser because CURA correctly rejects the
        logged-out request and redirects.
        """
        try:
            self._driver.refresh()
            WebDriverWait(self._driver, get_timeout()).until(
                lambda driver: "history.php" not in driver.current_url
            )
        except TimeoutException as exc:
            if self._shows(self._section):
                msg = "After logout, a reload still shows the history"
                raise UnexpectedResultError(msg) from exc
            msg = "No redirect to the login, and no history either"
            raise PageVerificationError(msg) from exc
        return self
