"""Events and run manifest: what a run leaves for the tools that read it."""

# ruff: noqa: S101, D103

import json
import threading
from pathlib import Path
from typing import TYPE_CHECKING, Any

import allure
import pytest

from ocarina.custom_types.scenario import Scenario
from ocarina.dsl.testing.oc_test_suite import TestSuite
from ocarina.dsl.testing.watcher import Watcher
from ocarina.dsl.testing_with_railway.constructors.create_act import create_act
from ocarina.infra.screenshotter import Screenshotter, ScreenshotterConfig
from ocarina.opinionated.dsl.drive_page import drive_page
from ocarina.opinionated.infra.run_id import create_run_id
from ocarina.opinionated.loggers.event_logger import EventLogger, EventsLog
from ocarina.opinionated.loggers.file_logger import FileLogger
from ocarina.opinionated.loggers.muted_logger import MutedLogger
from ocarina.opinionated.plugins.reports.run_manifest import (
    RunMetadata,
    generate_run_manifest,
)

from .conftest import (
    FakeDriver,
    RecordingPOM,
    acting,
    make_campaign,
    make_cycle,
    make_pool,
    make_test,
    scenario_of,
)

if TYPE_CHECKING:
    from collections.abc import Sequence

    from ocarina.custom_types.oc_test import TestScenario
    from ocarina.custom_types.oc_test_layers import TestCycleResults
    from ocarina.dsl.testing.oc_test import Test
    from ocarina.opinionated.loggers.event_logger import Event
    from ocarina.ports.ilogger import ILogger

EPIC = "Run manifest"
FEATURE = "Events and manifest"
LAYER = "integration"
RUN_ID = "20260131T100000Z-1a2b3c4d"


class SlowPageError(Exception):
    """The page did not arrive."""


@pytest.fixture(autouse=True)
def _no_backoff(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        "ocarina.dsl.testing.internals.test_flow.time.sleep", lambda _seconds: None
    )


def _take_screenshot(folder: Path) -> Any:  # noqa: ANN401
    def take(driver: FakeDriver, logger: ILogger, category: str) -> None:  # noqa: ARG001
        folder.mkdir(parents=True, exist_ok=True)
        name = f"{category}_{threading.get_ident()}_{len(list(folder.iterdir()))}.png"
        (folder / name).write_bytes(b"png")
        logger.info("Screenshot: %s", folder / name)

    return take


def _flaky(folder: Path, *, failures: int) -> TestScenario[FakeDriver]:
    """Two steps and a shot, a watcher that reports, and the first runs fail."""
    left = [failures]

    def factory(driver: FakeDriver, logger: ILogger) -> Scenario[FakeDriver]:
        reported = threading.Event()

        def watch(watcher: Watcher[FakeDriver]) -> None:
            if not reported.is_set():
                watcher.report("Banner!")
                reported.set()

        fails = left[0] > 0
        left[0] -= 1
        pom = RecordingPOM(
            raise_on={"second"} if fails else set(),
            raises_with={"second": SlowPageError("too slow")},
        )

        def shoot() -> None:
            assert reported.wait(timeout=5)
            logger.success("First step done")
            _take_screenshot(folder)(driver, logger, "PASS")

        first = (
            create_act(pom, lambda p: p.step("first"))
            .failure(lambda exc: None)  # noqa: ARG005
            .success(shoot)
        )
        return Scenario(
            test_chain=[drive_page(first, acting(pom, "second"))],
            watchers=[Watcher(callback=watch, name="banner")],
        )

    return factory


def _run(
    tests: Sequence[Test[FakeDriver]],
    *,
    events: EventsLog,
    folder: Path,
    workers: int = 1,
    max_retries: int = 1,
) -> TestCycleResults:
    suite = TestSuite(
        name="suite",
        tests=tests,
        create_logger=lambda: EventLogger(
            FileLogger(base_dir=folder / "logs", with_flush_effect=False),
            events=events,
        ),
        drivers_pool=make_pool(max_size=workers),
        take_screenshot=_take_screenshot(folder / "shots"),
        transient_errors=(SlowPageError,),
        max_retries_per_test=max_retries,
    )
    campaign = make_campaign("campaign", [suite], max_workers=workers)
    return make_cycle(campaigns=[campaign]).run_all(saturate_workers=False)


def _manifest(
    results: TestCycleResults,
    folder: Path,
    *,
    run: RunMetadata | None = None,
    events: Sequence[Event] | None = None,
) -> dict[str, Any]:
    reports = folder / "reports"
    generate_run_manifest(
        results=results,
        run=run or RunMetadata(run_id=RUN_ID),
        output_dir=reports,
        logger=MutedLogger(),
        events=events,
    )
    latest = json.loads((reports / "latest.json").read_text(encoding="utf-8"))
    content: dict[str, Any] = json.loads(
        (reports / latest["manifest"]).read_text(encoding="utf-8")
    )
    assert content["run"]["run_id"] == latest["run_id"] == RUN_ID
    return content


def _tests(manifest: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return {
        test["name"]: test
        for campaign in manifest["campaigns"]
        for suite in campaign["suites"]
        for test in suite["tests"]
    }


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("The screenshots and watchers of an erased attempt are in the manifest")  # type: ignore[no-untyped-call,untyped-decorator]
def test_retried_test_keeps_everything(tmp_path: Path) -> None:
    events = EventsLog(tmp_path / "events" / "run.jsonl")
    tests = [make_test("flaky", scenario=_flaky(tmp_path / "shots", failures=1))]

    results = _run(tests, events=events, folder=tmp_path)
    manifest = _manifest(results, tmp_path, events=events.events)

    test = _tests(manifest)["flaky"]
    assert (test["status"], test["retried"], test["flaky"]) == ("passed", True, True)
    assert test["step"] == 2  # noqa: PLR2004
    assert [retry["error_type"] for retry in test["retries"]] == ["SlowPageError"]
    assert [
        (line["attempt"], line["step"], line["kind"], line["message"])
        for line in test["log"]
    ] == [
        (1, 1, "success", "First step done"),
        (1, 2, "warning", "flaky -- Test died! Life: 1/2"),
        (2, 1, "success", "First step done"),
    ]
    assert [(w["message"], w["attempt"]) for w in test["warnings"]] == [
        ("flaky -- Test died! Life: 1/2", 1)
    ]
    assert [(s["attempt"], s["step"]) for s in test["screenshots"]] == [(1, 1), (2, 1)]
    assert [
        (w["watcher"], w["message"], w["attempt"], len(w["screenshots"]))
        for w in test["watcher_emissions"]
    ] == [("banner", "Banner!", 1, 1), ("banner", "Banner!", 2, 1)]

    paths = [shot["path"] for shot in test["screenshots"]]
    paths += [path for w in test["watcher_emissions"] for path in w["screenshots"]]
    assert len(set(paths)) == 4  # noqa: PLR2004
    for path in paths:
        assert not Path(path).is_absolute()
        assert (tmp_path / "reports" / path).is_file()

    # The log file, unlike the events, only has the last attempt.
    log = (tmp_path / "logs" / "cycle" / "campaign" / "suite" / "flaky.log").read_text(
        encoding="utf-8"
    )
    assert log.count("Screenshot: ") == 1


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("The events file has the events, line by line, whatever the workers")  # type: ignore[no-untyped-call,untyped-decorator]
def test_events_of_parallel_tests_do_not_mix(tmp_path: Path) -> None:
    path = tmp_path / "events.jsonl"
    events = EventsLog(path)
    names = [f"test {i}" for i in range(12)]
    tests = [make_test(n, scenario=_flaky(tmp_path / n, failures=1)) for n in names]

    results = _run(tests, events=events, folder=tmp_path, workers=4)

    lines = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]
    assert [json.loads(event.to_json()) for event in events.events] == lines
    assert len({line["worker"] for line in lines}) > 1
    for name, test in _tests(
        _manifest(results, tmp_path, events=events.events)
    ).items():
        shots = [shot["path"] for shot in test["screenshots"]]
        assert len(shots) == 2  # noqa: PLR2004
        assert all(f"/{name}/" in shot for shot in shots)
        assert len(test["watcher_emissions"]) == 2  # noqa: PLR2004


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("Failed, skipped and never set up: the status, and why")  # type: ignore[no-untyped-call,untyped-decorator]
def test_statuses_and_reasons(tmp_path: Path) -> None:
    def _broken_setup() -> None:
        msg = "no database"
        raise ConnectionError(msg)

    def unprepared(driver: FakeDriver, logger: ILogger) -> Scenario[FakeDriver]:  # noqa: ARG001
        return Scenario(test_chain=[], setup=_broken_setup)

    events = EventsLog()
    tests = [
        make_test("passes", scenario=scenario_of("one")),
        make_test("fails", scenario=_flaky(tmp_path / "s", failures=9), test_id="F-1"),
        make_test("skipped", skipped=True),
        make_test("unprepared", scenario=unprepared),
    ]

    manifest = _manifest(
        _run(tests, events=events, folder=tmp_path), tmp_path, events=events.events
    )

    assert manifest["summary"] == {
        "passed": 1,
        "failed": 1,
        "skipped": 2,
        "retried": 2,
        "flaky": 0,
    }
    by_name = _tests(manifest)
    assert by_name["fails"]["id"] == "F-1"
    assert {
        name: (t["status"], t["step"], t["error_type"], t["error_message"])
        for name, t in by_name.items()
    } == {
        "passes": ("passed", 1, None, None),
        "fails": ("failed", 2, "SlowPageError", "too slow"),
        "skipped": ("skipped", None, None, None),
        "unprepared": ("skipped", None, "ConnectionError", "no database"),
    }
    assert by_name["skipped"]["started_at"] is None
    assert by_name["skipped"]["screenshots"] == by_name["skipped"]["log"] == []


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("Without events, the lists are null and not empty")  # type: ignore[no-untyped-call,untyped-decorator]
def test_unknown_is_null(tmp_path: Path) -> None:
    results = _run([make_test("t")], events=EventsLog(), folder=tmp_path)
    run = RunMetadata(
        run_id=RUN_ID, browser="firefox", workers=3, logs_dir=tmp_path / "logs"
    )

    manifest = _manifest(results, tmp_path, run=run)

    assert _tests(manifest)["t"]["log"] is None
    assert _tests(manifest)["t"]["warnings"] is None
    assert _tests(manifest)["t"]["screenshots"] is None
    assert _tests(manifest)["t"]["watcher_emissions"] is None
    assert manifest["run"]["logs_dir"] == "../logs"
    assert (manifest["run"]["browser"], manifest["run"]["adapter"]) == ("firefox", None)
    assert not list((tmp_path / "reports").glob("*.tmp"))


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("Nothing ran: no manifest")  # type: ignore[no-untyped-call,untyped-decorator]
def test_no_results_no_manifest(tmp_path: Path) -> None:
    generate_run_manifest(
        results={},
        run=RunMetadata(run_id=RUN_ID),
        output_dir=tmp_path / "reports",
        logger=MutedLogger(),
    )

    assert not (tmp_path / "reports").exists()


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("EventLogger changes nothing in the log file")  # type: ignore[no-untyped-call,untyped-decorator]
def test_event_logger_is_transparent(tmp_path: Path) -> None:
    events = EventsLog()
    plain = FileLogger(base_dir=tmp_path / "plain", with_flush_effect=False)
    wrapped = EventLogger(
        FileLogger(base_dir=tmp_path / "wrapped", with_flush_effect=False),
        events=events,
    )
    loggers: tuple[ILogger, ILogger] = (plain, wrapped)
    for logger in loggers:
        logger.set_prefix(lambda: ">").set_domain_taxonomy(("a", "b"))
        logger.info("%s of %s", 1, 2)
        logger.debug("100%")
        logger.success("ok")
        logger.warning("careful")
        logger.error("bad", exc=ValueError("why"))
        logger.critical("worse")
        logger.exception("worst", exc=ValueError("because"))  # noqa: LOG004
        logger.test_name("name")
        logger.raw("raw", "text")

    assert wrapped.read_log() == plain.read_log() != ""
    assert [(e.kind, e.message, e.error_message) for e in events.events] == [
        ("info", "1 of 2", None),
        ("debug", "100%", None),
        ("success", "ok", None),
        ("warning", "careful", None),
        ("error", "bad", "why"),
        ("critical", "worse", None),
        ("exception", "worst", "because"),
        ("test_name", "name", None),
        ("raw", "raw text", None),
    ]
    assert {(e.test, e.attempt, e.step) for e in events.events} == {(None, None, None)}

    wrapped.cleanup()
    assert wrapped.read_log() == ""
    assert len(events.events) == 9  # noqa: PLR2004
    assert EventLogger(MutedLogger(), events=events).read_log() == ""


class _Camera:
    def save_screenshot(self, path: str) -> bool:
        Path(path).write_bytes(b"png")
        return True


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("A run id gives the screenshots their own folder")  # type: ignore[no-untyped-call,untyped-decorator]
@pytest.mark.parametrize("run_id", [None, create_run_id()], ids=["without", "with"])
def test_run_id_scopes_the_screenshots(tmp_path: Path, run_id: str | None) -> None:
    config = ScreenshotterConfig[_Camera](output_dir=tmp_path, run_id=run_id)

    Screenshotter(_Camera(), MutedLogger(), config).take_screenshot(prefix="PASS")

    (shot,) = tmp_path.rglob("*.png")
    assert shot.parent == (tmp_path / run_id if run_id else tmp_path)


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("The manifest has the text of each attempt, or null without a log file")  # type: ignore[no-untyped-call,untyped-decorator]
def test_manifest_has_the_text_of_each_attempt(tmp_path: Path) -> None:
    def failing(_driver: FakeDriver, logger: ILogger) -> Scenario[FakeDriver]:
        def say(exc: Exception) -> None:
            logger.error("No page", exc=exc)

        pom = RecordingPOM(
            raise_on={"step"}, raises_with={"step": SlowPageError("too slow")}
        )
        act = create_act(pom, lambda p: p.step("step")).failure(say)
        return Scenario(test_chain=[drive_page(act.success(lambda: None))])

    results = _run(
        [make_test("test", scenario=failing)], events=EventsLog(), folder=tmp_path
    )
    test = _tests(_manifest(results, tmp_path))["test"]

    assert test["status"] == "failed"
    assert [log["attempt"] for log in test["attempt_logs"]] == [1, 2]
    for log in test["attempt_logs"]:
        assert "No page" in log["text"]
        assert "Traceback (most recent call last)" in log["text"]
        assert "SlowPageError: too slow" in log["text"]

    muted = TestSuite(
        name="suite",
        tests=[make_test("test", scenario=scenario_of("step"))],
        create_logger=MutedLogger,
        drivers_pool=make_pool(),
        take_screenshot=_take_screenshot(tmp_path / "shots"),
    )
    results = make_cycle(campaigns=[make_campaign("campaign", [muted])]).run_all(
        saturate_workers=False
    )
    test = _tests(_manifest(results, tmp_path))["test"]
    assert test["attempt_logs"] is None


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("The manifest tells a copy from the original test")  # type: ignore[no-untyped-call,untyped-decorator]
def test_manifest_tells_a_copy_from_the_original(tmp_path: Path) -> None:
    suite = TestSuite(
        name="suite",
        tests=[make_test("[1] test", scenario=scenario_of("step"))],
        create_logger=MutedLogger,
        drivers_pool=make_pool(max_size=3),
        take_screenshot=_take_screenshot(tmp_path / "shots"),
        copy_indicator="TWIN",
        put_space_after_copy_indicator=False,
    )
    results = {"campaign": {"suite": suite.run(max_workers=3)}}
    tests = _tests(_manifest(results, tmp_path))

    assert {name: test["copy"] for name, test in tests.items()} == {
        "[1] test": None,
        "[TWIN1] [1] test": {"number": 1, "indicator": "[TWIN1]"},
        "[TWIN2] [1] test": {"number": 2, "indicator": "[TWIN2]"},
    }
