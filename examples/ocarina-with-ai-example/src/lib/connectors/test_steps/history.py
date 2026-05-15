"""Appointment history test step connectors."""

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Callable, Sequence

    from pages.history import HistoryPage


def open_history_page(p: HistoryPage) -> HistoryPage:
    """Open the appointment history page."""
    return p.open()


def verify_history_page(p: HistoryPage) -> HistoryPage:
    """Verify the history page is accessible and the section is loaded."""
    return p.verify()


def verify_has_appointments(p: HistoryPage) -> HistoryPage:
    """Assert at least one appointment card is visible in history."""
    return p.verify_has_appointments()


def verify_history_is_empty(p: HistoryPage) -> HistoryPage:
    """Assert no appointment cards are present (REQ-HIST-4 empty state)."""
    return p.verify_is_empty()


def click_go_to_homepage(p: HistoryPage) -> HistoryPage:
    """Click the 'Go to Homepage' button on the empty-history page."""
    return p.click_go_to_homepage()


def verify_facility_in_history(
    expected: str,
) -> Callable[[HistoryPage], HistoryPage]:
    """Assert a booking with the given facility name appears in history."""

    def unwrapped(p: HistoryPage) -> HistoryPage:
        return p.verify_facility_in_history(expected)

    return unwrapped


def verify_visit_dates_in_history(
    expected_dates: Sequence[str],
) -> Callable[[HistoryPage], HistoryPage]:
    """Assert every expected visit date appears as its own card in history."""

    def unwrapped(p: HistoryPage) -> HistoryPage:
        return p.verify_visit_dates_in_history(expected_dates)

    return unwrapped


def navigate_back_to_history(p: HistoryPage) -> HistoryPage:
    """Navigate back via browser history (simulates back-button attack after logout)."""
    return p.navigate_back()


def navigate_forward_from_history(p: HistoryPage) -> HistoryPage:
    """Navigate forward via browser history; no-op if already at latest entry."""
    return p.navigate_forward()


def verify_history_inaccessible(p: HistoryPage) -> HistoryPage:
    """Verify the history section is absent (unauthenticated redirect)."""
    return p.verify_history_inaccessible()


def verify_back_button_did_not_restore_history(p: HistoryPage) -> HistoryPage:
    """Verify back-navigation did not restore the authenticated history view."""
    return p.verify_back_button_did_not_restore_view()


def verify_history_inaccessible_on_reload(p: HistoryPage) -> HistoryPage:
    """Verify a forced reload after logout redirects away from history."""
    return p.verify_inaccessible_on_reload()


def verify_booking_in_history(
    facility: str,
    program: str,
    comment: str,
    *,
    visit_date: str | None = None,
    readmission: bool = False,
) -> Callable[[HistoryPage], HistoryPage]:
    """Assert all booking fields match the expected values in the history card."""

    def unwrapped(p: HistoryPage) -> HistoryPage:
        return p.verify_booking_in_history(
            facility=facility,
            program=program,
            comment=comment,
            visit_date=visit_date,
            readmission=readmission,
        )

    return unwrapped


def verify_history_date_order(
    first_in_list: str,
    second_in_list: str,
) -> Callable[[HistoryPage], HistoryPage]:
    """Assert first_in_list card appears before second_in_list card in history."""

    def unwrapped(p: HistoryPage) -> HistoryPage:
        return p.verify_date_order_in_history(
            first_in_list=first_in_list, second_in_list=second_in_list
        )

    return unwrapped
