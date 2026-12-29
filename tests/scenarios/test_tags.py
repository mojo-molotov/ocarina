"""Tags: inherited, filtered, and kept in the results."""

# ruff: noqa: S101, D103

from typing import TYPE_CHECKING

import allure
import pytest

from ocarina.custom_errors.test_framework.no_test_selected import NoTestSelectedError
from ocarina.dsl.testing.attempts import tags_of
from ocarina.dsl.testing.oc_test import Test
from ocarina.dsl.testing.oc_test_campaign import TestCampaign
from ocarina.dsl.testing.oc_test_suite import TestSuite
from ocarina.opinionated.loggers.muted_logger import MutedLogger

from .conftest import FakeDriver, failing_scenario, make_cycle, make_pool, scenario_of

if TYPE_CHECKING:
    from collections.abc import Sequence

EPIC = "Tags"
FEATURE = "Tags"
LAYER = "integration"


def _campaign(  # noqa: PLR0913
    only_tags: Sequence[str] = (),
    *,
    name: str = "campaign",
    tags: Sequence[str] = ("campaign",),
    exclude_ids: Sequence[str] = (),
    fails: bool = False,
    workers: int = 1,
) -> TestCampaign[FakeDriver]:
    scenario = failing_scenario() if fails else scenario_of("ok")
    suite = TestSuite(
        name="suite",
        tests=[
            Test(name="high", test_scenario=scenario, tags=("Q1", "RI-01")),
            Test(name="low", test_scenario=scenario, tags=["Q4"]),
            Test(name="plain", test_scenario=scenario),
            Test(name="skipped", test_scenario=scenario, tags=("Q1",), skipped=True),
        ],
        create_logger=MutedLogger,
        drivers_pool=make_pool(),
        take_screenshot=lambda driver, logger, category: None,  # noqa: ARG005
        tags=("suite",),
        only_tags=only_tags,
        exclude_ids=exclude_ids,
    )
    return TestCampaign(name=name, suites=[suite], max_workers=workers, tags=tags)


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("A test runs when it has, or inherits, one of the tags")  # type: ignore[no-untyped-call,untyped-decorator]
@pytest.mark.parametrize(
    ("only_tags", "expected"),
    [
        ((), {"high", "low", "plain", "skipped"}),
        (("RI-01",), {"high"}),
        (("Q1", "unknown"), {"high", "skipped"}),
        (("Q1", "Q4"), {"high", "low", "skipped"}),
        (("suite",), {"high", "low", "plain", "skipped"}),
        (("campaign",), {"high", "low", "plain", "skipped"}),
    ],
)
def test_filter(only_tags: Sequence[str], expected: set[str]) -> None:
    results = make_cycle(campaigns=[_campaign(only_tags)]).run_all(
        saturate_workers=False
    )

    assert set(results["campaign"]["suite"]) == expected


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("Tags add up with the IDs, and the copies keep them")  # type: ignore[no-untyped-call,untyped-decorator]
def test_with_ids_and_copies() -> None:
    campaign = _campaign(("Q1", "Q4"), exclude_ids=["low", "skipped"], workers=3)
    suite = make_cycle(campaigns=[campaign]).run_all()["campaign"]["suite"]

    assert set(suite) == {"high", "[COPY 1] high", "[COPY 2] high"}
    assert {tags_of(test) for test in suite.values()} == {
        frozenset({"campaign", "suite", "Q1", "RI-01"})
    }


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("Tests skipped after a red smoke campaign keep their tags")  # type: ignore[no-untyped-call,untyped-decorator]
def test_skipped_by_the_smoke_gate() -> None:
    cycle = make_cycle(
        smoke=[_campaign(["Q1"], name="smoke", fails=True)],
        campaigns=[_campaign(["Q1"])],
    )

    suite = cycle.run_all(saturate_workers=False)["campaign"]["suite"]

    assert {name: test[0] for name, test in suite.items()} == {
        "high": None,
        "skipped": None,
    }
    assert "RI-01" in tags_of(suite["high"])


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("A tag that nothing has stops the run")  # type: ignore[no-untyped-call,untyped-decorator]
def test_typo_is_not_green() -> None:
    with pytest.raises(NoTestSelectedError, match="requested tags"):
        make_cycle(campaigns=[_campaign(["Q11"])]).run_all()


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("A string is refused: it would be one tag per letter")  # type: ignore[no-untyped-call,untyped-decorator]
def test_string_is_refused() -> None:
    with pytest.raises(TypeError, match="sequence of strings"):
        Test[FakeDriver](name="t", test_scenario=scenario_of("ok"), tags="RI-01")
