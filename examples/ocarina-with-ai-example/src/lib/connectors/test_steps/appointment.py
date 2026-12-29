"""Appointment booking test step connectors."""

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Callable

    from constants.booking import Facility, Program
    from pages.appointment import AppointmentPage


def open_appointment_page(p: AppointmentPage) -> AppointmentPage:
    """Open the appointment booking page."""
    return p.open()


def fill_appointment(
    facility: Facility,
    program: Program,
    visit_date: str,
    comment: str,
    *,
    apply_readmission: bool = False,
) -> Callable[[AppointmentPage], AppointmentPage]:
    """Fill the appointment form (closure pattern)."""

    def unwrapped(p: AppointmentPage) -> AppointmentPage:
        result = p.select_facility(facility).select_program(program)
        if apply_readmission:
            result = result.check_readmission()
        return result.enter_visit_date(visit_date).enter_comment(comment)

    return unwrapped


def fill_appointment_without_date(
    facility: Facility,
    program: Program,
    comment: str,
    *,
    apply_readmission: bool = False,
) -> Callable[[AppointmentPage], AppointmentPage]:
    """Fill the appointment form but skip the visit date (closure pattern)."""

    def unwrapped(p: AppointmentPage) -> AppointmentPage:
        result = p.select_facility(facility).select_program(program)
        if apply_readmission:
            result = result.check_readmission()
        return result.enter_comment(comment)

    return unwrapped


def submit_appointment(p: AppointmentPage) -> AppointmentPage:
    """Submit the appointment form."""
    return p.submit()


def press_enter_on_visit_date(p: AppointmentPage) -> AppointmentPage:
    """Send Enter to the visit date field."""
    return p.press_enter_on_visit_date()


def verify_blocked_by_missing_date(p: AppointmentPage) -> AppointmentPage:
    """Assert the browser refused to send the form without a visit date."""
    return p.verify_blocked_by_missing_date()


def verify_enter_opened_the_calendar(p: AppointmentPage) -> AppointmentPage:
    """Assert Enter on the visit date opened the calendar and sent nothing."""
    return p.verify_enter_opened_the_calendar()


def verify_appointment_inaccessible(p: AppointmentPage) -> AppointmentPage:
    """Assert the appointment form is absent (unauthenticated redirect)."""
    return p.verify_appointment_inaccessible()
