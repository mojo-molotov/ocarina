---
title: "04.03 — Scenario tests (pytest + allure)"
description: "Ocarina's scenario tests under pytest and allure: the DSL, the orchestration, the attempts, the reports and the Playwright actor."
weight: 3
date: 2026-05-20
series: ["internal-tests"]
series_order: 3
---

# 04.03&nbsp;—&nbsp;Scenario tests (pytest + allure)

> The 21 `test_*.py` files in `tests/scenarios/` really run Ocarina: the DSL, the orchestration, the reports and the Playwright actor.

## Listing

```
tests/scenarios/
├── conftest.py                              # FakeDriver, RecordingPOM, make_*
├── test_railway_and_action_chain.py         # create_act, drive_page, Result, ChainRunner
├── test_match_page.py                       # match_page / when (first/last branches, exceptions)
├── test_validate.py                         # validate, assert_that, otherwise, then, chain_validations
├── test_invariants_properties.py            # hypothesis (see 06-hypothesis-properties)
├── test_drivers_pool.py                     # WebDriversPool (acquire, warmup, shutdown, semaphore leaks)
├── test_screenshotter.py                    # Screenshotter (single shot, burst, healthcheck, threadsafety)
├── test_driver_builder.py                   # DriverBuilder (profile tmp dir, dispose)
├── test_watcher.py                          # Watcher (start, stop, callback errors swallowed, dedup cache)
├── test_playwright_driver_actor.py          # PlaywrightDriver actor (sync_playwright mocked, no browser)
├── test_playwright_adapter.py               # real-browser smoke (skipped if no Chromium installed)
├── test_test_suite.py                       # TestSuite (parallel, saturation, only/exclude, transient_errors)
├── test_test_cycle_and_bootstrap.py         # TestCycle, mode fail-fast vs wait-for-all, bootstrap
├── test_loggers_and_reports.py              # PrintLogger, FileLogger, pretty_print, JSON
├── test_docx_tests_proofs.py                # generate_docx_proof (parse logs, insert images)
└── test_env.py                              # smoke test: versions, Python 3.14+
```

The list has grown since:

| File                       | What it checks                                                 |
| -------------------------- | -------------------------------------------------------------- |
| `test_attempts.py`         | What each attempt leaves behind, and the cause of the failures |
| `test_tags.py`             | Tags: inherited, filtered, kept in the results                 |
| `test_run_manifest.py`     | The events and the manifest of a run                           |
| `test_dashboard_plugin.py` | The call to the dashboard, which must never fail a run         |
| `test_is_infra_crash.py`   | The errors that mean the browser is dead                       |
| `test_assertions.py`       | The built-in invariants, with chosen examples                  |

As for `test_env.py`, it tests `EnvGetters`, which reads the environment variables.

## Example internal test

```python
@allure.epic("Railway / action chain")
@allure.feature("Action chain")
@allure.tag("act", "handlers", "happy-path")
@allure.severity(allure.severity_level.CRITICAL)
@allure.label("layer", "unit")
@allure.title("A successful act reports success; the success handler fires once")
def test_success_act_fires_success_handler() -> None:
    pom = RecordingPOM()
    calls = {"success": 0, "failure": 0}

    chain = (
        create_act(pom, lambda p: p.step("click"))
        .failure(lambda _: calls.__setitem__("failure", calls["failure"] + 1))
        .success(lambda: calls.__setitem__("success", calls["success"] + 1))
        .execute()
    )

    assert chain.is_ok()
    assert pom.calls == ["click"]
    assert calls == {"success": 1, "failure": 0}
```

| Assertion                               | Target                              |
| --------------------------------------- | ----------------------------------- |
| `chain.is_ok()`                         | Public API                          |
| `pom.calls == ["click"]`                | Observable POM behavior (recording) |
| `calls == {"success": 1, "failure": 0}` | Right handler called                |

## Allure annotations

| Category              | Typical values                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `epic`                | "Railway / action chain", "Invariants DSL", "TestSuite", "Attempts", "Tags", "Run manifest", "Watcher", "WebDriversPool" |
| `feature`             | "Action chain", "Lazy printing", "Lazy writing", "Invariants (PBT)"                                                      |
| `tag`                 | "act", "handlers", "happy-path", "error-handling", "retry", "transient", "smoke", "skip", "saturation", "parallel"       |
| `severity`            | CRITICAL > NORMAL > MINOR > TRIVIAL                                                                                      |
| `label("layer", ...)` | "unit", "integration"                                                                                                    |

## `test_test_suite.py`

- Tests run one by one or in parallel, with the same results.
- A transient error is retried. Any other error isn't.
- With 8 retries, a test that always fails gets 9 attempts, and not one more.
- A driver that dies at startup is replaced. If it never starts, the test is _skipped_.
- The `teardown` runs even when the test fails.
- Two tests can't have the same name, not even with a different case or an accent encoded differently. IDs are unique too.
- `--only` and `--exclude` filter, and exclude each other. An unknown ID gives a warning.

## `test_match_page.py`

| Case                                                          | What is checked                                                       |
| ------------------------------------------------------------- | --------------------------------------------------------------------- |
| Several possible branches                                     | The first one whose condition is true runs, the next ones are ignored |
| No branch matches                                             | A failure, with `NoMatchingBranchError`                               |
| A condition raises an ordinary exception                      | It counts as false, and the next branch is tried                      |
| A condition raises an exception listed in `raised_exceptions` | The exception goes up                                                 |

## `test_drivers_pool.py`

- A borrowed driver is closed once you are done with it.
- When every driver is taken, the next one waits until one is given back.
- `warmup` prepares exactly `max_size` drivers, without stalling.
- If creating a driver never ends, you get a `WarmupTimeoutError`, not a frozen run.

## `test_docx_tests_proofs.py`

- Each test case gives its own `.docx`, with the campaign, the suite and the test as headings.
- A `Screenshot: <path>` line becomes a picture. If the file is gone, the document is still made.
- `[UTC_DATE::...]` becomes a date in local time.
- A file name too long for the system is shortened.
- With several workers, no document is missing and nothing is mixed up.
- If writing fails, the message says so, and counts only what was written.

This test produces real `.docx` files, which `python-docx` then reads back.

## The two Playwright tests

The [Playwright actor](../02-ocarina/10-infra/06-playwright-actor.md) is the riskiest piece of the adapter: cross-thread marshalling, liveness timeouts, driver death. So it is covered at **two levels**, which need different environments.

| File                              | Real browser?      | What it guards                                                    |
| --------------------------------- | ------------------ | ----------------------------------------------------------------- |
| `test_playwright_driver_actor.py` | **No** (mock)      | The owner-thread marshalling logic, in isolation.                 |
| `test_playwright_adapter.py`      | **Yes** (Chromium) | The real end-to-end: warmup, pool, mixin, screenshotter, watcher. |

### `test_playwright_driver_actor.py`&nbsp;—&nbsp;the actor without a browser

`sync_playwright` is patched with a mock: **no Chromium is launched**. The file runs on any machine where the `playwright` package is importable (CI included), with no browser binary. It exercises the pure owner-thread logic:

- `submit()` returns its value from a non-owner thread;
- a re-entrant `submit()` (from the owner thread) raises instead of deadlocking;
- the healthcheck returns silently for a _voluntarily disposed_ driver, but raises if a live driver actually crashes;
- boot and `submit` calls overrunning their `call_timeout`&nbsp;→&nbsp;`DriverDiedError` **without hanging** (asserted with an elapsed-real-time ceiling);
- a dead driver rejects all further use;
- no owner-thread _leak_ on normal disposal, nor after a driver dies.

### `test_playwright_adapter.py`&nbsp;—&nbsp;real-browser smoke

Skipped when Playwright's Chromium is not installed: a missing browser doesn't fail CI. The adapter is excluded from coverage (like the Selenium one) because it can only be exercised against a real browser. These tests guard the genuinely novel parts of the adapter, with no Selenium equivalent:

- the single-owner-thread actor surviving cross-thread use;
- pool warmup handing a driver from the warmup thread to a worker thread;
- the `PlaywrightTitleMixin` and screenshotter marshalling through the owner thread;
- a watcher reading the page via `submit` (observe-only);
- actually writing a `trace_<id>.zip` and a session video.

## Conventions

All tests:

- Are in `snake_case`.
- Begin with `test_`.
- Have a **descriptive** name (`test_success_act_fires_success_handler` rather than `test_act_1`).
- Are annotated with Allure (readable title, severity, tag).

The Allure report ends up **navigable like a book**&nbsp;—&nbsp;every test reads as a self-documenting chapter.

## `pytest --hypothesis-show-statistics`

```
pytest --alluredir=$(ALLURE_RESULTS) -vv --hypothesis-show-statistics
```

The `--hypothesis-show-statistics` option adds, at the end of the run, how many examples were tried for each property. A real output is shown in [`06-hypothesis-properties.md`](06-hypothesis-properties.md).
