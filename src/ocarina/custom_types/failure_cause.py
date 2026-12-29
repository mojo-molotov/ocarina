"""Why an attempt failed: the tools, or the application and its test."""

from collections.abc import Callable
from typing import Literal

type FailureCause = Literal["infra_crash", "app_or_test"]
"""``infra_crash``: the browser or its driver died. ``app_or_test``: all the rest."""

type IsInfraCrash = Callable[[BaseException], bool]
"""Tells whether an error of the adapter's tool means that the browser died."""
