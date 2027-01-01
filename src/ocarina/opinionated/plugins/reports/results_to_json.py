"""Generate JSON test reports.

Serializes test results into structured, machine-readable JSON files.
Designed for integration with CI/CD pipelines, monitoring tools,
or automated reporting systems.

Output format:
    {
      "Campaign": {
        "Suite": {
          "test_case": [
            {"status": "success" | "fail", "error"?: "...", ...timeline},
            counter,
            metadata
          ]
        }
      }
    }

Timeline, for a test that Ocarina has run:
    {
      "started_at": "2026-01-31T10:00:00+00:00",   # first attempt, UTC
      "finished_at": "2026-01-31T10:00:12+00:00",  # last attempt, UTC
      "duration_s": 12.0,
      "retried": true,   # more than one attempt, whatever the reason
      "flaky": true,     # the application or the test gave different answers
      "retries": [       # the attempts that were followed by another one
        {
          "attempt": 1, "started_at": "...", "finished_at": "...",
          "cause": "infra_crash" | "app_or_test",
          "error_type": "...", "error_message": "...",
          "expected": "..." | null, "actual": "..." | null,  # ComparisonError
          "log_excerpt": "..." | null
        }
      ]
    }

A skipped test stays ``[null, -1, metadata]``.

Example:
    >>> results_dir = Path(tempfile.mkdtemp(prefix=".json_results_", dir=Path.cwd()))
    >>> generate_json_results(results, results_dir=results_dir, logger=logger)
    # Creates: results_dir/abcd1234.json

"""

import json
import uuid
from typing import TYPE_CHECKING, Any

from ocarina.custom_errors.test_framework.comparison import comparison_of
from ocarina.dsl.testing.attempts import attempts_of, is_flaky, is_retried
from ocarina.railway.result import is_fail, is_ok

if TYPE_CHECKING:
    from pathlib import Path

    from ocarina.custom_types.oc_test_layers import TestCycleResults, TestSuiteResult
    from ocarina.dsl.testing.attempts import Attempt
    from ocarina.ports.ilogger import ILogger


def _result_to_serializable(v: Any) -> dict[str, str]:  # noqa: ANN401
    if is_ok(v):
        return {"status": "success"}
    if is_fail(v):
        return {"status": "fail", "error": str(v.error)}

    msg = f"Expected Ok or Fail instances, but got: {type(v)}"
    raise TypeError(msg)


def retry_to_serializable(attempt: Attempt) -> dict[str, Any]:
    """Return an attempt as JSON values."""
    return {
        "attempt": attempt.index,
        "started_at": attempt.started_at.isoformat(),
        "finished_at": attempt.finished_at.isoformat(),
        "cause": attempt.cause,
        "error_type": type(attempt.error).__name__,
        "error_message": str(attempt.error),
        **comparison_of(attempt.error),
        "log_excerpt": attempt.log_excerpt,
    }


def _test_to_serializable(test: TestSuiteResult) -> list[Any]:
    result, steps_count, test_id = test
    attempts = attempts_of(test)
    if result is None or not attempts:
        return [result, steps_count, test_id]

    started_at, finished_at = attempts[0].started_at, attempts[-1].finished_at
    timeline = {
        "started_at": started_at.isoformat(),
        "finished_at": finished_at.isoformat(),
        "duration_s": round((finished_at - started_at).total_seconds(), 3),
        "retried": is_retried(attempts),
        "flaky": is_flaky(attempts),
        "retries": [retry_to_serializable(attempt) for attempt in attempts[:-1]],
    }
    return [_result_to_serializable(result) | timeline, steps_count, test_id]


def generate_json_results(
    *,
    results: TestCycleResults,
    output_dir: Path,
    logger: ILogger,
) -> None:
    """Write test results to a JSON file in results_dir.

    Args:
        results: Hierarchical test results structure.
        output_dir: Directory where the JSON file will be written.
        logger: Logger for progress and error reporting.

    Raises:
        RuntimeError: If a unique filename cannot be generated.

    """
    output_dir.mkdir(parents=True, exist_ok=True)

    max_stem_length = 8
    max_attempts = 500
    for _ in range(max_attempts):
        filename = f"{uuid.uuid4().hex[:max_stem_length]}.json"
        file_path = output_dir / filename

        if not file_path.exists():
            break
    else:
        msg = f"Can't generate unique JSON filename in: {output_dir}."
        raise RuntimeError(msg)

    payload = {
        campaign_name: {
            suite_name: {
                test_name: _test_to_serializable(test)
                for test_name, test in tests.items()
            }
            for suite_name, tests in suites.items()
            if tests
        }
        for campaign_name, suites in results.items()
        if any(tests for tests in suites.values())
    }

    if not payload:
        logger.warning("No test results to write.")
        return

    try:
        with file_path.open("w", encoding="utf-8") as f:
            json.dump(payload, f, indent=2, default=_result_to_serializable)
    except Exception as exc:
        msg = f"Can't write JSON file: {file_path}"
        logger.exception(msg, exc=exc)
        return

    msg = f"Plugin execution done. Output: {file_path}"
    logger.info(msg)
