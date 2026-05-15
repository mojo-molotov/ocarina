"""Minimal act wrapper for CURA tests."""

from typing import TYPE_CHECKING

from ocarina.dsl.testing_with_railway.constructors.create_act import create_act

if TYPE_CHECKING:
    from collections.abc import Callable

    from ocarina.custom_types.tpom import TPOM
    from ocarina.dsl.testing_with_railway.internals.action_chain import ActionStart


def act(pom: TPOM, action: Callable[[TPOM], TPOM]) -> ActionStart[TPOM]:
    """Wrap a POM action in the railway action chain."""
    return create_act(pom, action)
