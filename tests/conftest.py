"""What every test shares: the machine it ran on, written in its Allure result.

`allurerc.mjs` turns these two labels into the environments of the report. Without
them, Allure takes the same test on another system or Python for a retry.
"""

import platform
import sys

import pytest

_LABELS = {
    "os": platform.system(),
    "python": f"{sys.version_info.major}.{sys.version_info.minor}",
}


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    """Label every test, the type tests written in YAML included."""
    for item in items:
        for name, value in _LABELS.items():
            item.add_marker(pytest.mark.allure_label(value, label_type=name))
