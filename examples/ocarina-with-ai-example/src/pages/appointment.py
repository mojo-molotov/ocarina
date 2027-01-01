"""Appointment Booking Page Object Model."""

from typing import TYPE_CHECKING, final

from ocarina.custom_errors.test_framework.pages import PageVerificationError
from ocarina.infra.run_seed import get_rng
from ocarina.infra.selenium.mixins import SeleniumTitleMixin
from ocarina.pom.base import POMBase
from selenium.common.exceptions import TimeoutException
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support import expected_conditions as ec
from selenium.webdriver.support.select import Select
from selenium.webdriver.support.wait import WebDriverWait

from constants.booking import MEDICAID, MEDICARE, NO_PROGRAM
from constants.urls import APPOINTMENT_PHP_URL, APPOINTMENT_URL
from lib.errors import UnexpectedResultError
from lib.ext.ocarina.adapters.selenium.cli_getters import get_timeout

if TYPE_CHECKING:
    from ocarina.custom_types.effect import Effect
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver

    from constants.booking import Facility, Program

_PROGRAM_IDS: dict[Program, str] = {
    MEDICARE: "radio_program_medicare",
    MEDICAID: "radio_program_medicaid",
    NO_PROGRAM: "radio_program_none",
}

# How long a submission that should not happen gets to show itself. CURA answers in
# well under a second once its dyno is awake.
_UNWANTED_SUBMIT_WINDOW: float = 2.0


@final
class AppointmentPage(SeleniumTitleMixin, POMBase):
    """CURA Healthcare appointment booking page."""

    _sel_facility = (By.ID, "combo_facility")
    _chk_readmission = (By.ID, "chk_hospotal_readmission")
    _txt_visit_date = (By.ID, "txt_visit_date")
    _calendar = (By.CSS_SELECTOR, ".datepicker.datepicker-dropdown")
    _txt_comment = (By.ID, "txt_comment")
    _btn_submit = (By.ID, "btn-book-appointment")

    def __init__(
        self, *, driver: WebDriver, logger: ILogger, url: str = APPOINTMENT_URL
    ) -> None:
        """Initialize appointment page."""
        self._driver = driver
        self._logger = logger
        self._url = url
        # The form's only text input (txt_visit_date) has a Bootstrap datepicker
        # that intercepts Enter, so there is no Enter-on-text-input path — only
        # the submit button can be driven, by click or by Enter while focused.
        self._submit_dispatchers: dict[str, Effect] = {
            "click_book_appointment_button": lambda: (
                WebDriverWait(self._driver, get_timeout())
                .until(ec.element_to_be_clickable(self._btn_submit))
                .click()
            ),
            "enter_on_focused_book_appointment_button": lambda: (
                WebDriverWait(self._driver, get_timeout())
                .until(ec.element_to_be_clickable(self._btn_submit))
                .send_keys(Keys.ENTER)
            ),
        }

    def open(self) -> AppointmentPage:
        """Open the appointment booking page."""
        self._driver.get(self._url)
        return self

    def verify(self, *, timeout: float | None = None) -> AppointmentPage:
        """Verify the appointment form is loaded."""
        resolved = timeout if timeout is not None else get_timeout()
        try:
            WebDriverWait(self._driver, resolved).until(
                ec.presence_of_element_located(self._btn_submit)
            )
        except TimeoutException as exc:
            msg = "The appointment form is not displayed"
            raise PageVerificationError(msg) from exc
        return self

    def select_facility(self, facility: Facility) -> AppointmentPage:
        """Select a facility from the dropdown."""
        Select(
            WebDriverWait(self._driver, get_timeout()).until(
                ec.element_to_be_clickable(self._sel_facility)
            )
        ).select_by_visible_text(facility)
        return self

    def check_readmission(self) -> AppointmentPage:
        """Check the hospital readmission checkbox if not already checked."""
        cb = WebDriverWait(self._driver, get_timeout()).until(
            ec.element_to_be_clickable(self._chk_readmission)
        )
        if not cb.is_selected():
            cb.click()
        return self

    def select_program(self, program: Program) -> AppointmentPage:
        """Select a healthcare program by name (Medicare, Medicaid, None)."""
        radio_id = _PROGRAM_IDS[program]
        WebDriverWait(self._driver, get_timeout()).until(
            ec.element_to_be_clickable((By.ID, radio_id))
        ).click()
        return self

    def enter_visit_date(self, date: str) -> AppointmentPage:
        """Enter visit date (format: dd/mm/yyyy)."""
        timeout = get_timeout()
        el = WebDriverWait(self._driver, timeout).until(
            ec.presence_of_element_located(self._txt_visit_date)
        )
        self._driver.execute_script(
            "var el = arguments[0]; el.value = arguments[1];"
            " $(el).datepicker('update'); $(el).datepicker('hide');",
            el,
            date,
        )
        # Wait until the field's value actually reflects what we set. Chrome
        # races faster than Firefox: without this guard, a subsequent submit()
        # can fire before the datepicker has committed, leaving the form in an
        # invalid state and the booking never confirming.
        WebDriverWait(self._driver, timeout).until(
            lambda _d: el.get_attribute("value") == date
        )
        return self

    def press_enter_on_visit_date(self) -> AppointmentPage:
        """Send Enter to the visit date field (opens the Bootstrap datepicker)."""
        WebDriverWait(self._driver, get_timeout()).until(
            ec.element_to_be_clickable(self._txt_visit_date)
        ).send_keys(Keys.ENTER)
        return self

    def verify_blocked_by_missing_date(self) -> AppointmentPage:
        """Assert the browser refused to send the form: the visit date is missing.

        Read-only: `validity.valueMissing` is the browser's own verdict on the
        `required` field, and it sends nothing while it is true. It is also true
        when nobody tried to send the form, so the refusal itself must show: the
        browser then moves the focus to the field that is missing.
        """
        el = WebDriverWait(self._driver, get_timeout()).until(
            ec.presence_of_element_located(self._txt_visit_date)
        )
        if not self._driver.execute_script(
            "return arguments[0].validity.valueMissing;", el
        ):
            msg = "The browser does not report the empty visit date as missing"
            raise UnexpectedResultError(msg)
        try:
            WebDriverWait(self._driver, get_timeout()).until(
                lambda d: d.switch_to.active_element == el
            )
        except TimeoutException as exc:
            msg = (
                "Inconclusive: the browser did not point at the missing date. "
                "Check that the form was sent."
            )
            raise PageVerificationError(msg) from exc
        return self

    def verify_enter_opened_the_calendar(self) -> AppointmentPage:
        """Assert Enter on the visit date opened the calendar and sent nothing."""
        try:
            WebDriverWait(self._driver, get_timeout()).until(
                ec.visibility_of_element_located(self._calendar)
            )
        except TimeoutException as exc:
            msg = "The calendar is not displayed after Enter on the visit date"
            raise PageVerificationError(msg) from exc
        try:
            WebDriverWait(self._driver, _UNWANTED_SUBMIT_WINDOW).until(
                ec.url_contains(APPOINTMENT_PHP_URL)
            )
        except TimeoutException:
            return self
        msg = "Enter on the visit date submitted the form"
        raise UnexpectedResultError(msg)

    def enter_comment(self, comment: str) -> AppointmentPage:
        """Enter an optional comment."""
        WebDriverWait(self._driver, get_timeout()).until(
            ec.element_to_be_clickable(self._txt_comment)
        ).send_keys(comment)
        return self

    def submit(self) -> AppointmentPage:
        """Submit the appointment form via a randomly selected interaction path."""
        chosen = get_rng().choice(list(self._submit_dispatchers))
        # Before the act: a submission that fails must still say which path it took.
        self._logger.info("Submit path of the appointment form: %s", chosen)
        self._submit_dispatchers[chosen]()
        return self

    def _shows(self, locator: tuple[str, str]) -> bool:
        """Tell whether the element is on screen now. A timeout alone proves nothing."""
        return any(el.is_displayed() for el in self._driver.find_elements(*locator))

    def verify_appointment_inaccessible(self) -> AppointmentPage:
        """Assert redirect away from appointment URL (unauthenticated access)."""
        try:
            WebDriverWait(self._driver, get_timeout()).until(ec.url_changes(self._url))
        except TimeoutException as exc:
            if self._shows(self._btn_submit):
                msg = "The appointment form opened without a login"
                raise UnexpectedResultError(msg) from exc
            msg = "No redirect to the login, and no appointment form either"
            raise PageVerificationError(msg) from exc
        return self
