"""Dataset for the data-driven appointment booking tests."""

from dataclasses import dataclass
from typing import TYPE_CHECKING, final

from lib.dates import in_days

if TYPE_CHECKING:
    from collections.abc import Sequence


@final
@dataclass(frozen=True)
class BookingCase:
    """One row of the booking matrix."""

    facility: str
    program: str
    visit_date: str
    comment: str
    apply_readmission: bool


booking_cases: Sequence[BookingCase] = (
    BookingCase(
        facility="Hongkong CURA Healthcare Center",
        program="Medicare",
        visit_date=in_days(7),
        comment="Happy path booking test",
        apply_readmission=False,
    ),
    BookingCase(
        facility="Tokyo CURA Healthcare Center",
        program="Medicaid",
        visit_date=in_days(14),
        comment="Tokyo Medicaid readmission test",
        apply_readmission=True,
    ),
    BookingCase(
        facility="Seoul CURA Healthcare Center",
        program="None",
        visit_date=in_days(21),
        comment="Seoul None program test",
        apply_readmission=False,
    ),
)
