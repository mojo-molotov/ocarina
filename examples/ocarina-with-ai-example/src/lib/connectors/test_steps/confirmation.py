"""Appointment confirmation test step connectors."""

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Callable

    from pages.confirmation import ConfirmationPage


def verify_booking_confirmed(p: ConfirmationPage) -> ConfirmationPage:
    """Verify the booking confirmation is displayed."""
    return p.verify()


def verify_booking_not_confirmed(p: ConfirmationPage) -> ConfirmationPage:
    """Assert booking was rejected: confirmation must not appear."""
    return p.verify_not_confirmed()


def verify_facility_on_confirmation(
    expected: str,
) -> Callable[[ConfirmationPage], ConfirmationPage]:
    """Assert the confirmed facility matches the expected value."""

    def unwrapped(p: ConfirmationPage) -> ConfirmationPage:
        return p.verify_facility(expected)

    return unwrapped


def verify_program_on_confirmation(
    expected: str,
) -> Callable[[ConfirmationPage], ConfirmationPage]:
    """Assert the confirmed healthcare program matches the expected value."""

    def unwrapped(p: ConfirmationPage) -> ConfirmationPage:
        return p.verify_program(expected)

    return unwrapped


def verify_visit_date_on_confirmation(
    expected: str,
) -> Callable[[ConfirmationPage], ConfirmationPage]:
    """Assert the confirmed visit date matches the expected value."""

    def unwrapped(p: ConfirmationPage) -> ConfirmationPage:
        return p.verify_visit_date(expected)

    return unwrapped


def verify_comment_on_confirmation(
    expected: str,
) -> Callable[[ConfirmationPage], ConfirmationPage]:
    """Assert the confirmed comment matches the expected value."""

    def unwrapped(p: ConfirmationPage) -> ConfirmationPage:
        return p.verify_comment(expected)

    return unwrapped


def verify_readmission_on_confirmation(p: ConfirmationPage) -> ConfirmationPage:
    """Verify hospital readmission is confirmed as 'Yes'."""
    return p.verify_readmission_confirmed()
