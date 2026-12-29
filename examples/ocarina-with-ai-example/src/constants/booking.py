"""The facilities and healthcare programs that CURA's booking form offers."""

from typing import Final, Literal

type Facility = Literal[
    "Tokyo CURA Healthcare Center",
    "Hongkong CURA Healthcare Center",
    "Seoul CURA Healthcare Center",
]
type Program = Literal["Medicare", "Medicaid", "None"]

TOKYO: Final[Facility] = "Tokyo CURA Healthcare Center"
HONGKONG: Final[Facility] = "Hongkong CURA Healthcare Center"
SEOUL: Final[Facility] = "Seoul CURA Healthcare Center"

MEDICARE: Final[Program] = "Medicare"
MEDICAID: Final[Program] = "Medicaid"
NO_PROGRAM: Final[Program] = "None"
