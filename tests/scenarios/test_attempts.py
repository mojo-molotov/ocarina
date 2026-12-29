"""Attempts: what each one leaves behind, and how the failures are sorted."""

# ruff: noqa: S101, D103

import json
from datetime import UTC
from typing import TYPE_CHECKING, Any

import allure
import pytest

from ocarina.custom_errors.test_framework.driver_died import DriverDiedError
from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.attempts import attempts_of, is_flaky, is_retried
from ocarina.dsl.testing.classify_failure import classify_failure
from ocarina.infra.drivers_pool import WarmupTimeoutError, WebDriversPool
from ocarina.opinionated.dsl.drive_page import drive_page
from ocarina.opinionated.loggers.file_logger import FileLogger
from ocarina.opinionated.loggers.muted_logger import MutedLogger
from ocarina.opinionated.plugins.reports.pretty_print_results import (
    pretty_print_results,
)
from ocarina.opinionated.plugins.reports.results_to_json import generate_json_results

from .conftest import (
    FakeDriver,
    RecordingPOM,
    acting,
    make_built_driver,
    make_pool,
    make_suite,
    make_test,
)

if TYPE_CHECKING:
    from collections.abc import Callable
    from pathlib import Path

    from ocarina.custom_types.oc_test import TestScenario
    from ocarina.custom_types.oc_test_layers import TestSuiteResult
    from ocarina.ports.ilogger import ILogger

EPIC = "Attempts"
FEATURE = "Timeline and flaky tests"
LAYER = "integration"


class SlowPageError(Exception):
    """The page did not arrive."""


class OtherPageError(Exception):
    """Another page arrived."""


class ToolCrashError(Exception):
    """What an adapter's tool raises when its browser dies."""


_TRANSIENT = (SlowPageError, OtherPageError, ToolCrashError)


@pytest.fixture(autouse=True)
def _no_backoff(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("ocarina.dsl.testing.internals.test_flow.time.sleep", _noop)


def _noop(_seconds: float) -> None: ...


def _scenario(*errors: Exception | None) -> TestScenario[FakeDriver]:
    """Fail with each error in turn; None passes."""
    remaining = list(errors)

    def factory(driver: FakeDriver, logger: ILogger) -> Scenario[FakeDriver]:  # noqa: ARG001
        error = remaining.pop(0)
        logger.info("trace of %r", error)
        pom = (
            RecordingPOM()
            if error is None
            else RecordingPOM(raise_on={"step"}, raises_with={"step": error})
        )
        return Scenario(test_chain=[drive_page(acting(pom, "step"))])

    return factory


def _run(
    *errors: Exception | None,
    pool: WebDriversPool[FakeDriver] | None = None,
    create_logger: Callable[[], ILogger] = MutedLogger,
) -> TestSuiteResult:
    suite = make_suite(
        "suite",
        [make_test("test", scenario=_scenario(*errors))],
        pool=pool,
        transient_errors=_TRANSIENT,
        max_retries_per_test=len(errors) - 1,
        create_logger=create_logger,
    )
    return suite.run(max_workers=1, saturate_workers=False)["test"]


def _write_json(result: TestSuiteResult, folder: Path) -> list[Any]:
    generate_json_results(
        results={"campaign": {"suite": {"test": result}}},
        output_dir=folder,
        logger=MutedLogger(),
    )
    (file,) = folder.glob("*.json")
    content = json.loads(file.read_text(encoding="utf-8"))
    entry: list[Any] = content["campaign"]["suite"]["test"]
    return entry


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("A result is still a tuple of three, with UTC times on the side")  # type: ignore[no-untyped-call,untyped-decorator]
def test_result_keeps_its_shape_and_gains_utc_times() -> None:
    entry = _run(None)

    outcome, steps_count, test_id = entry
    assert entry == (outcome, steps_count, test_id)
    (attempt,) = attempts_of(entry)
    assert attempt.started_at.tzinfo is UTC
    assert attempt.started_at <= attempt.finished_at
    assert (attempt.error, attempt.cause, attempt.log_excerpt) == (None, None, None)


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("Retried and flaky, for each sequence of attempts")  # type: ignore[no-untyped-call,untyped-decorator]
@pytest.mark.parametrize(
    ("errors", "retried", "flaky"),
    [
        pytest.param([None], False, False, id="passes at once"),
        pytest.param([RuntimeError()], False, False, id="fails at once"),
        pytest.param([SlowPageError(), None], True, True, id="app then pass"),
        pytest.param([DriverDiedError(), None], True, False, id="crash then pass"),
        pytest.param([ToolCrashError(), None], True, False, id="tool crash then pass"),
        pytest.param(
            [DriverDiedError(), SlowPageError(), None],
            True,
            True,
            id="crash, app, ok",
        ),
        pytest.param(
            [SlowPageError(), SlowPageError()], True, False, id="always the same error"
        ),
        pytest.param(
            [SlowPageError(), OtherPageError()], True, True, id="two different errors"
        ),
        pytest.param(
            [SlowPageError(), DriverDiedError()], True, False, id="app then crash"
        ),
        pytest.param(
            [DriverDiedError(), RuntimeError()], True, False, id="crash then fail"
        ),
    ],
)
def test_retried_and_flaky(
    errors: list[Exception | None],
    retried: bool,  # noqa: FBT001
    flaky: bool,  # noqa: FBT001
) -> None:
    pool = WebDriversPool(
        create_driver=make_built_driver,
        max_size=1,
        is_infra_crash=lambda exc: isinstance(exc, ToolCrashError),
    )

    attempts = attempts_of(_run(*errors, pool=pool))

    assert [attempt.index for attempt in attempts] == list(range(1, len(errors) + 1))
    assert (is_retried(attempts), is_flaky(attempts)) == (retried, flaky)


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("A driver that dies at its creation is a crash, not a flaky test")  # type: ignore[no-untyped-call,untyped-decorator]
def test_driver_died_on_acquisition() -> None:
    boots = iter([DriverDiedError("boot"), None])

    def boot() -> tuple[FakeDriver, Callable[[], None]]:
        if (error := next(boots)) is not None:
            raise error
        return make_built_driver()

    suite = make_suite(
        "suite", [make_test("test")], pool=make_pool(1, driver_factory=boot)
    )

    attempts = attempts_of(suite.run(max_workers=1, saturate_workers=False)["test"])

    assert [attempt.cause for attempt in attempts] == ["infra_crash", None]
    assert not is_flaky(attempts)


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("A failed setup is an attempt like any other")  # type: ignore[no-untyped-call,untyped-decorator]
def test_failed_setup_is_recorded() -> None:
    setups = iter([SlowPageError("setup"), None])

    def setup() -> None:
        if (error := next(setups)) is not None:
            raise error

    def factory(driver: FakeDriver, logger: ILogger) -> Scenario[FakeDriver]:  # noqa: ARG001
        chain = [drive_page(acting(RecordingPOM(), "step"))]
        return Scenario(test_chain=chain, setup=setup)

    suite = make_suite("suite", [make_test("test", scenario=factory)])

    attempts = attempts_of(suite.run(max_workers=1, saturate_workers=False)["test"])

    assert [type(attempt.error) for attempt in attempts] == [SlowPageError, type(None)]
    assert is_flaky(attempts)


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("No wait and no erased log after the last failed setup")  # type: ignore[no-untyped-call,untyped-decorator]
def test_last_failed_setup_is_not_followed_by_a_wait(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    waits: list[float] = []
    monkeypatch.setattr(
        "ocarina.dsl.testing.internals.test_flow.time.sleep", waits.append
    )

    def setup() -> None:
        raise SlowPageError

    def factory(driver: FakeDriver, logger: ILogger) -> Scenario[FakeDriver]:  # noqa: ARG001
        return Scenario(test_chain=[], setup=setup)

    suite = make_suite(
        "suite",
        [make_test("test", scenario=factory)],
        max_retries_per_test=2,
        create_logger=lambda: FileLogger(base_dir=tmp_path, with_flush_effect=False),
    )

    result = suite.run(max_workers=1, saturate_workers=False)["test"]

    assert result[0] is None
    assert waits == [1, 2]
    assert attempts_of(result)[-1].log_excerpt is None
    (log,) = tmp_path.rglob("*.log")
    assert "Setup failed (attempt 3/3)" in log.read_text(encoding="utf-8")


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("The cause is also looked for behind the page object's own error")  # type: ignore[no-untyped-call,untyped-decorator]
def test_classification_follows_the_explicit_causes() -> None:
    wrapped = SlowPageError()
    wrapped.__cause__ = DriverDiedError()
    loop = SlowPageError()
    loop.__cause__ = loop

    assert classify_failure(wrapped) == "infra_crash"
    assert classify_failure(WarmupTimeoutError()) == "infra_crash"
    assert classify_failure(loop) == "app_or_test"


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("The JSON keeps the log of the attempt that the next one erased")  # type: ignore[no-untyped-call,untyped-decorator]
def test_json_exposes_the_timeline_and_the_erased_log(tmp_path: Path) -> None:
    def create_logger() -> ILogger:
        return FileLogger(base_dir=tmp_path / "logs", with_flush_effect=False)

    result = _run(SlowPageError("too slow"), None, create_logger=create_logger)
    details, steps_count, test_id = _write_json(result, tmp_path / "json")

    assert (details["status"], steps_count, test_id) == ("success", 1, "test")
    assert (details["retried"], details["flaky"]) == (True, True)
    assert details["started_at"].endswith("+00:00")
    assert details["started_at"] <= details["finished_at"]
    assert details["duration_s"] >= 0
    (retry,) = details["retries"]
    assert (retry["attempt"], retry["cause"]) == (1, "app_or_test")
    assert (retry["error_type"], retry["error_message"]) == (
        "SlowPageError",
        "too slow",
    )
    assert "trace of SlowPageError" in retry["log_excerpt"]
    (log,) = (tmp_path / "logs").rglob("*.log")
    assert "SlowPageError" not in log.read_text(encoding="utf-8")


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("The summary shows the failed attempts of a green test")  # type: ignore[no-untyped-call,untyped-decorator]
def test_summary_shows_the_failed_attempts(capsys: pytest.CaptureFixture[str]) -> None:
    results = {
        "campaign": {
            "suite": {
                "flaky": _run(SlowPageError(), None),
                "crashed": _run(DriverDiedError(), None),
                "steady": _run(None),
            }
        }
    }

    pretty_print_results(results)

    lines = capsys.readouterr().out.splitlines()
    assert "      ↻ Attempt 1: SlowPageError (app_or_test)" in lines
    assert "      ↻ Attempt 1: DriverDiedError (infra_crash)" in lines
    assert lines[-2:] == ["3 PASSED", "2 RETRIED, 1 FLAKY"]


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("Every attempt keeps its own log, the last one too")  # type: ignore[no-untyped-call,untyped-decorator]
def test_every_attempt_keeps_its_own_log(tmp_path: Path) -> None:
    def create_logger() -> ILogger:
        return FileLogger(base_dir=tmp_path, with_flush_effect=False)

    _run(None, create_logger=create_logger)  # Another run, in the same folder.
    (file,) = tmp_path.rglob("*.log")
    assert "trace of None" in file.read_text(encoding="utf-8")

    first, last = attempts_of(
        _run(SlowPageError(), OtherPageError(), create_logger=create_logger)
    )

    assert first.log is not None
    assert "trace of SlowPageError" in first.log
    assert "trace of None" not in first.log
    assert last.log is not None
    assert "trace of OtherPageError" in last.log
    assert "SlowPageError" not in last.log
    assert last.log_excerpt is None


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("A log that can't be read never changes the result")  # type: ignore[no-untyped-call,untyped-decorator]
def test_unreadable_log_never_fails_a_test(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    def broken(_self: FileLogger) -> str:
        raise PermissionError

    monkeypatch.setattr(FileLogger, "read_log", broken)
    entry = _run(None, create_logger=lambda: FileLogger(base_dir=tmp_path))

    (attempt,) = attempts_of(entry)
    assert (attempt.error, attempt.log) == (None, None)
