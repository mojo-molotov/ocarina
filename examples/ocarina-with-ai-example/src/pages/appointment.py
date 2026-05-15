"""Appointment Booking Page Object Model."""

import random
from typing import TYPE_CHECKING, final

from ocarina.infra.selenium.mixins import SeleniumTitleMixin
from ocarina.pom.base import POMBase
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support import expected_conditions as ec
from selenium.webdriver.support.select import Select
from selenium.webdriver.support.wait import WebDriverWait

from constants.urls import APPOINTMENT_URL
from lib.ext.ocarina.adapters.selenium.cli_getters import get_timeout

if TYPE_CHECKING:
    from ocarina.custom_types.effect import Effect
    from selenium.webdriver.remote.webdriver import WebDriver

_PROGRAM_IDS: dict[str, str] = {
    "Medicare": "radio_program_medicare",
    "Medicaid": "radio_program_medicaid",
    "None": "radio_program_none",
}


@final
class AppointmentPage(SeleniumTitleMixin, POMBase):
    """CURA Healthcare appointment booking page."""

    _sel_facility = (By.ID, "combo_facility")
    _chk_readmission = (By.ID, "chk_hospotal_readmission")
    _txt_visit_date = (By.ID, "txt_visit_date")
    _txt_comment = (By.ID, "txt_comment")
    _btn_submit = (By.ID, "btn-book-appointment")

    def __init__(self, *, driver: WebDriver, url: str = APPOINTMENT_URL) -> None:
        """Initialize appointment page."""
        self._driver = driver
        self._url = url
        timeout = get_timeout()
        # The form's only text input (txt_visit_date) has a Bootstrap datepicker
        # that intercepts Enter, so there is no Enter-on-text-input path — only
        # the submit button can be driven, by click or by Enter while focused.
        self._submit_dispatchers: dict[str, Effect] = {
            "click_book_appointment_button": lambda: (
                WebDriverWait(self._driver, timeout)
                .until(ec.element_to_be_clickable(self._btn_submit))
                .click()
            ),
            "enter_on_focused_book_appointment_button": lambda: (
                WebDriverWait(self._driver, timeout)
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
        WebDriverWait(self._driver, resolved).until(
            ec.presence_of_element_located(self._btn_submit)
        )
        return self

    def select_facility(self, facility: str) -> AppointmentPage:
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

    def select_program(self, program: str) -> AppointmentPage:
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

    def remove_visit_date_required(self) -> AppointmentPage:
        """Remove the HTML5 required attribute from the visit date field."""
        el = WebDriverWait(self._driver, get_timeout()).until(
            ec.presence_of_element_located(self._txt_visit_date)
        )
        self._driver.execute_script("arguments[0].removeAttribute('required')", el)
        return self

    def enter_comment(self, comment: str) -> AppointmentPage:
        """Enter an optional comment."""
        WebDriverWait(self._driver, get_timeout()).until(
            ec.element_to_be_clickable(self._txt_comment)
        ).send_keys(comment)
        return self

    def submit(self) -> AppointmentPage:
        """Submit the appointment form via a randomly selected interaction path."""
        self._submit_dispatchers[
            random.choice(list(self._submit_dispatchers.keys()))  # noqa: S311
        ]()
        return self

    def verify_appointment_inaccessible(self) -> AppointmentPage:
        """Assert redirect away from appointment URL (unauthenticated access)."""
        WebDriverWait(self._driver, get_timeout()).until(ec.url_changes(self._url))
        return self
