"""Describe a whole run in one JSON file.

Everything is linked by the run itself: no need to match files by date.

Format (every path is relative to the manifest's own directory):
    {
      "schema_version": 1,
      "run": {
        "run_id": "20260131T100000Z-1a2b3c4d",
        "started_at": "...", "finished_at": "...", "duration_s": 12.0,
        "adapter": "selenium", "browser": "firefox", "workers": 3,
        "headless": true, "wait_timeout": 10,
        "commit": "...", "app_version": "...", "seed": 1234,
        "logs_dir": "...", "docx_dir": "...", "events_file": "..."
      },
      "summary": {"passed": 1, "failed": 0, "skipped": 0, "retried": 1, "flaky": 1},
      "campaigns": [{"name": "...", "suites": [{"name": "...", "tests": [test]}]}]
    }

A test:
    {
      "name": "[COPY 1] Login", "id": "Login",
      "copy": {"number": 1, "indicator": "[COPY 1]"},  # null for the original
      "tags": ["RI-01", "quadrant:Q1"],  # with those of the suite and campaign
      "status": "passed" | "failed" | "skipped",
      "step": 4,                 # acts started in the last attempt
      "started_at": "...", "finished_at": "...", "duration_s": 12.0,
      "error_type": null, "error_message": null, "cause": null,
      "expected": null, "actual": null,  # what a ComparisonError compared
      "retried": true, "flaky": true,
      "retries": [...],          # same as in ``results_to_json``
      "log": [                   # every attempt, in order: what each step said
        {"kind": "success", "message": "Opened the page!", "at": "...",
         "attempt": 1, "step": 1, "error_type": null, "error_message": null}
      ],
      "attempt_logs": [          # the same as text, as printed, tracebacks too
        {"attempt": 1, "text": "..."}
      ],
      "warnings": [{"message": "...", "at": "...", "attempt": 1, "step": 2}],
      "screenshots": [{"path": "...", "at": "...", "attempt": 1, "step": 2}],
      "watcher_emissions": [
        {"watcher": "...", "message": "...", "at": "...", "attempt": 1,
         "screenshots": ["..."]}
      ]
    }

What is not known is ``null``, never 0. The log, the warnings, the screenshots and
the watchers come from the ``EventLogger``: without its events, they are ``null``.
The text of the attempts comes from the log files: ``null`` with a logger that
writes none.

"""

import json
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import TYPE_CHECKING, Any, Final, final

from ocarina.custom_errors.test_framework.comparison import comparison_of
from ocarina.dsl.testing.attempts import (
    attempts_of,
    copy_of,
    is_flaky,
    is_retried,
    tags_of,
)
from ocarina.opinionated.plugins.reports.results_to_json import retry_to_serializable
from ocarina.railway.result import is_fail

if TYPE_CHECKING:
    from collections.abc import Iterable, Sequence

    from ocarina.custom_types.oc_test_layers import TestCycleResults, TestSuiteResult
    from ocarina.dsl.testing.attempts import Attempt
    from ocarina.opinionated.loggers.event_logger import Event
    from ocarina.ports.ilogger import ILogger

SCHEMA_VERSION: Final[int] = 1


@final
@dataclass(frozen=True, slots=True, kw_only=True)
class RunMetadata:
    """What the results do not say about the run. None when unknown."""

    run_id: str
    adapter: str | None = None
    browser: str | None = None
    workers: int | None = None
    headless: bool | None = None
    wait_timeout: float | None = None
    logs_dir: Path | None = None
    docx_dir: Path | None = None
    events_file: Path | None = None
    commit: str | None = None  # Of the tests: ``get_suite_commit``.
    app_version: str | None = None  # Of the application that is tested.
    seed: int | None = None  # Of the random choices: ``get_run_seed``.


def _relative(path: str | Path | None, base: Path) -> str | None:
    if path is None:
        return None
    absolute = Path(path).resolve()
    try:
        return absolute.relative_to(base.resolve(), walk_up=True).as_posix()
    except ValueError:  # Another drive, on Windows.
        return absolute.as_posix()


def _timeline(attempts: Sequence[Attempt]) -> dict[str, Any]:
    if not attempts:
        return {"started_at": None, "finished_at": None, "duration_s": None}
    started_at = min(attempt.started_at for attempt in attempts)
    finished_at = max(attempt.finished_at for attempt in attempts)
    return {
        "started_at": started_at.isoformat(),
        "finished_at": finished_at.isoformat(),
        "duration_s": round((finished_at - started_at).total_seconds(), 3),
    }


def _log(events: Iterable[Event]) -> list[dict[str, Any]]:
    """Keep what every attempt said, the passed ones too.

    The screenshots and the watchers have their own lists. The name of the test is
    already known.
    """
    return [
        {
            "kind": event.kind,
            "message": event.message,
            "at": event.at.isoformat(),
            "attempt": event.attempt,
            "step": event.step,
            "error_type": event.error_type,
            "error_message": event.error_message,
        }
        for event in events
        if event.watcher is None and event.kind not in {"screenshot", "test_name"}
    ]


def _attempt_logs(attempts: Iterable[Attempt]) -> list[dict[str, Any]] | None:
    return [
        {"attempt": attempt.index, "text": attempt.log}
        for attempt in attempts
        if attempt.log is not None
    ] or None


def _warnings(events: Iterable[Event]) -> list[dict[str, Any]]:
    """Keep what a green result would hide, such as a known flake that was met."""
    return [
        {
            "message": event.message,
            "at": event.at.isoformat(),
            "attempt": event.attempt,
            "step": event.step,
        }
        for event in events
        if event.kind == "warning" and event.watcher is None
    ]


def _screenshots(events: Iterable[Event], base: Path) -> list[dict[str, Any]]:
    return [
        {
            "path": _relative(event.path, base),
            "at": event.at.isoformat(),
            "attempt": event.attempt,
            "step": event.step,
        }
        for event in events
        if event.kind == "screenshot" and event.watcher is None
    ]


def _watcher_emissions(events: Iterable[Event], base: Path) -> list[dict[str, Any]]:
    """Attach each screenshot of a watcher to the message that it follows."""
    emissions: list[dict[str, Any]] = []
    last: dict[tuple[str, int | None], dict[str, Any]] = {}
    for event in events:
        if event.watcher is None:
            continue
        key = (event.watcher, event.attempt)
        if event.kind != "screenshot":
            last[key] = {
                "watcher": event.watcher,
                "message": event.message,
                "at": event.at.isoformat(),
                "attempt": event.attempt,
                "screenshots": [],
            }
            emissions.append(last[key])
        elif key in last:
            last[key]["screenshots"].append(_relative(event.path, base))
    return emissions


def _status(test: TestSuiteResult) -> str:
    result = test[0]
    if result is None:
        return "skipped"
    return "failed" if is_fail(result) else "passed"


def _test(
    name: str, test: TestSuiteResult, events: Sequence[Event] | None, base: Path
) -> dict[str, Any]:
    result, steps_count, test_id = test
    attempts = attempts_of(test)
    # A test whose setup never passes is skipped: its last attempt says why.
    error = attempts[-1].error if attempts else getattr(result, "error", None)
    return {
        "name": name,
        "id": test_id,
        "copy": None if (copy := copy_of(test)) is None else asdict(copy),
        "tags": sorted(tags_of(test)),
        "status": _status(test),
        "step": steps_count if steps_count >= 0 else None,
        **_timeline(attempts),
        "error_type": None if error is None else type(error).__name__,
        "error_message": None if error is None else str(error),
        **comparison_of(error),
        "cause": attempts[-1].cause if attempts else None,
        "retried": is_retried(attempts),
        "flaky": is_flaky(attempts) if attempts else False,
        "retries": [retry_to_serializable(attempt) for attempt in attempts[:-1]],
        "log": None if events is None else _log(events),
        "attempt_logs": _attempt_logs(attempts),
        "warnings": None if events is None else _warnings(events),
        "screenshots": None if events is None else _screenshots(events, base),
        "watcher_emissions": (
            None if events is None else _watcher_emissions(events, base)
        ),
    }


def _write(path: Path, content: dict[str, Any]) -> None:
    """Write next to the file, then rename: a reader never sees half of it."""
    draft = path.with_name(f"{path.name}.tmp")
    draft.write_text(f"{json.dumps(content, indent=2)}\n", encoding="utf-8")
    draft.replace(path)


def generate_run_manifest(  # noqa: PLR0913
    *,
    results: TestCycleResults,
    run: RunMetadata,
    output_dir: Path,
    logger: ILogger,
    events: Iterable[Event] | None = None,
    with_latest: bool = True,
) -> None:
    """Write ``<run_id>.json``, and ``latest.json`` that points to it.

    Args:
        results:     Results of the cycle.
        run:         What the results do not say.
        output_dir:  Directory of the manifests.
        logger:      Logger for progress and error reporting.
        events:      ``EventsLog.events``. None when the run did not record them.
        with_latest: Write ``latest.json``. Default: True.

    """
    by_test: dict[tuple[str, ...], list[Event]] | None = None
    if events is not None:
        by_test = {}
        for event in events:
            if event.test is not None:
                # Without the cycle: the results do not have its name.
                by_test.setdefault(event.test[1:], []).append(event)

    def _events_of(*test: str) -> list[Event] | None:
        return None if by_test is None else by_test.get(test, [])

    campaigns = [
        {
            "name": campaign_name,
            "suites": [
                {
                    "name": suite_name,
                    "tests": [
                        _test(
                            name,
                            test,
                            _events_of(campaign_name, suite_name, name),
                            output_dir,
                        )
                        for name, test in tests.items()
                    ],
                }
                for suite_name, tests in suites.items()
                if tests
            ],
        }
        for campaign_name, suites in results.items()
        if any(suites.values())
    ]
    if not campaigns:
        logger.warning("No test results to write.")
        return

    every_test = [
        test
        for suites in results.values()
        for tests in suites.values()
        for test in tests.values()
    ]
    statuses = [_status(test) for test in every_test]
    manifest = {
        "schema_version": SCHEMA_VERSION,
        "run": {
            "run_id": run.run_id,
            **_timeline([a for test in every_test for a in attempts_of(test)]),
            "adapter": run.adapter,
            "browser": run.browser,
            "workers": run.workers,
            "headless": run.headless,
            "wait_timeout": run.wait_timeout,
            "commit": run.commit,
            "app_version": run.app_version,
            "seed": run.seed,
            "logs_dir": _relative(run.logs_dir, output_dir),
            "docx_dir": _relative(run.docx_dir, output_dir),
            "events_file": _relative(run.events_file, output_dir),
        },
        "summary": {
            "passed": statuses.count("passed"),
            "failed": statuses.count("failed"),
            "skipped": statuses.count("skipped"),
            "retried": sum(is_retried(attempts_of(test)) for test in every_test),
            "flaky": sum(
                is_flaky(attempts)
                for test in every_test
                if (attempts := attempts_of(test))
            ),
        },
        "campaigns": campaigns,
    }

    file_path = output_dir / f"{run.run_id}.json"
    try:
        output_dir.mkdir(parents=True, exist_ok=True)
        _write(file_path, manifest)
        if with_latest:
            _write(
                output_dir / "latest.json",
                {"run_id": run.run_id, "manifest": file_path.name},
            )
    except OSError as exc:
        msg = f"Can't write the run manifest: {file_path}"
        logger.exception(msg, exc=exc)
        return

    msg = f"Plugin execution done. Output: {file_path}"
    logger.info(msg)
