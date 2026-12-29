"""Dataset for the data-driven appointment booking tests."""

from dataclasses import dataclass
from typing import TYPE_CHECKING, final

from constants.booking import HONGKONG, MEDICAID, MEDICARE, NO_PROGRAM, SEOUL, TOKYO
from lib.dates import in_days

if TYPE_CHECKING:
    from collections.abc import Sequence

    from constants.booking import Facility, Program


@final
@dataclass(frozen=True)
class BookingCase:
    """One row of the booking matrix."""

    facility: Facility
    program: Program
    visit_date: str
    comment: str
    apply_readmission: bool


booking_cases: Sequence[BookingCase] = (
    BookingCase(
        facility=HONGKONG,
        program=MEDICARE,
        visit_date=in_days(7),
        comment="Happy path booking test",
        apply_readmission=False,
    ),
    BookingCase(
        facility=TOKYO,
        program=MEDICAID,
        visit_date=in_days(14),
        comment="Tokyo Medicaid readmission test",
        apply_readmission=True,
    ),
    BookingCase(
        facility=SEOUL,
        program=NO_PROGRAM,
        visit_date=in_days(21),
        comment="Seoul None program test",
        apply_readmission=False,
    ),
)
