"""Appointment booking test step connectors."""

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Callable

    from pages.appointment import AppointmentPage


def open_appointment_page(p: AppointmentPage) -> AppointmentPage:
    """Open the appointment booking page."""
    return p.open()


def verify_appointment_page(p: AppointmentPage) -> AppointmentPage:
    """Verify the appointment form is loaded (submit button present)."""
    return p.verify()


def fill_appointment(
    facility: str,
    program: str,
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
    facility: str,
    program: str,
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


def bypass_visit_date_validation(p: AppointmentPage) -> AppointmentPage:
    """Remove the HTML5 required attribute from the visit date field."""
    return p.remove_visit_date_required()


def verify_appointment_inaccessible(p: AppointmentPage) -> AppointmentPage:
    """Assert the appointment form is absent (unauthenticated redirect)."""
    return p.verify_appointment_inaccessible()
