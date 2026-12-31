"""The report knows on which machine each test ran."""

# ruff: noqa: S101, D103

import platform
import sys
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    import pytest


def test_every_result_names_its_system_and_its_python(
    request: pytest.FixtureRequest,
) -> None:
    labels = {
        mark.kwargs["label_type"]: mark.args
        for mark in request.node.iter_markers("allure_label")
    }
    assert labels["os"] == (platform.system(),)
    assert labels["python"] == (f"{sys.version_info.major}.{sys.version_info.minor}",)
