<p align="center">
  <img src="https://github.com/mojo-molotov/ocarina/blob/main/ocarina-logo.png?raw=true" alt="description" width="904"/>
</p>

# Ocarina

A Python browser test automation framework built on Railway Oriented Programming (ROP).

## Overview

Ocarina is a pure-Python framework that provides a
declarative DSL for composing browser tests.

Its defining characteristic is that
every test step is a link in a Railway chain: on failure, the rest of the chain
short-circuits and the error is captured as a value rather than propagated as an
exception.

This keeps test code flat and the failure path explicit.

Notable features:

- Railway-based action chains with first-class success/failure handlers.
- Hierarchical test orchestration: `Test` → `TestSuite` → `TestCampaign` → `TestCycle`.
- Parallel execution with a thread-safe WebDriver pool.
- Automatic retries on transient errors. Each failed attempt stays in the JSON report, with its times, its cause and the end of its log: a browser crash (`infra_crash`) is told apart from a flaky test (`app_or_test`).
- Optional `tags` on a test, a suite or a campaign: `--tag quadrant:Q1` runs the riskiest tests first. A tag that no test has stops the run, instead of an empty green one. Tag the smoke campaign too, or it is left out.
- Optional [run manifest](src/ocarina/opinionated/plugins/reports/run_manifest.py): one JSON file per run, with the status, times, retries, screenshots and watcher messages of each test. The last two come from the optional [`EventLogger`](src/ocarina/opinionated/loggers/event_logger.py), which records each log line as a JSON event.
- Optional [dashboard](js/packages/dashboard/README.md): a static site of the runs, for GitHub Pages or a local folder. A separate Node.js tool, that [`generate_dashboard`](src/ocarina/opinionated/plugins/reports/dashboard.py) calls.
- Conditional branching via `match_page` for pages that can render in multiple states.
- Fluent assertion chains via `validate`.
- Built-in reporters: pretty-print (ANSI), JSON, DOCX proof documents, timing, screenshots.
- Framework-agnostic `POMBase`; Selenium and Playwright integrations ship as adapters.
- Ships its own test runner: Ocarina is NOT a pytest plugin.

## Requirements

- Python **3.14+**
- (SELENIUM) A matching WebDriver binary on disk (`chromedriver`, `geckodriver`, `msedgedriver`) for the browser you intend to use. Safari uses the native macOS `safaridriver` and needs no binary on disk.
- (PLAYWRIGHT) The Playwright browser binaries, installed once with `playwright install` (no per-browser driver on disk; Playwright bundles its own).

## Documentation

See [**The Ocarina Holy Book**](https://mojo-molotov.github.io/ocarina-holy-book)

## Installation

```bash
pip install ocarina
```

## Core concepts

- **POM** — page objects subclass [`POMBase`](src/ocarina/pom/base.py); the base class is browser-agnostic.
- **Scenario** — a factory `(driver, logger) -> Scenario(test_chain, setup, teardown, watchers)` built from [`Scenario`](src/ocarina/custom_types/scenario.py).
- **Railway chain** — actions are wrapped with [`create_act`](src/ocarina/dsl/testing_with_railway/constructors/create_act.py), which returns a builder with `.failure(...)`, `.success(...)`, and `.execute()`.
- **drive_page** — [`drive_page`](src/ocarina/opinionated/dsl/drive_page.py) composes multiple acts into a single chain.
- **match_page** — [`match_page`](src/ocarina/dsl/testing_with_railway/match_page.py) branches on which of several states a page is in.
- **validate** — [`validate`](src/ocarina/dsl/invariants/validate.py) is a fluent assertion chain with alternatives and aggregated errors.
- **Test orchestrators** — `Test` (one case), `TestSuite` (parallel + retry policy), `TestCampaign` (sequential suites), `TestCycle` (smoke campaigns before main campaigns).

## CLI flags (opinionated Selenium launcher)

Parsed by [`create_selenium_auto_cli_store`](src/ocarina/opinionated/cli/selenium/create_cli_store.py). Headless mode is the default; use `--not-headless` to opt out.

| Flag                           | Default         | Notes                                                           |
|--------------------------------|-----------------|-----------------------------------------------------------------|
| `--driver-path`                | `""`            | Path to the WebDriver binary (not used on Safari).              |
| `--browser`                    | *required*      | `chrome`, `firefox`, `edge` (Windows), `safari` (macOS).        |
| `--not-headless`               | off             | Shows the browser UI.                                           |
| `--workers`                    | `5`             | Parallel workers (size of the driver pool).                     |
| `--wait-timeout`               | `10`            | Selenium implicit wait seconds (max `60`).                      |
| `--profile-path`               | `None`          | Browser profile directory (not supported on Safari).            |
| `--logger`                     | `terminal+file` | One of `terminal`, `file`, `terminal+file`, `muted`.            |
| `--dont-force-delete-tmp-dirs` | off             | Skip the post-run cleanup of Selenium temp profiles on Windows. |
| `--exclude`                    | []              | Exclude tests by IDs.                                           |
| `--only`                       | []              | Select tests by IDs.                                            |
| `--tag`                        | []              | Select tests by tags.                                           |

## CLI flags (opinionated Playwright launcher)

Parsed by [`create_playwright_auto_cli_store`](src/ocarina/opinionated/cli/playwright/create_cli_store.py). Playwright ships its own browsers, so there is no `--driver-path`. Headless mode is the default; use `--not-headless` to opt out.

| Flag             | Default         | Notes                                                            |
|------------------|-----------------|------------------------------------------------------------------|
| `--browser`      | *required*      | `chromium`, `firefox`, `webkit` (all platforms).                 |
| `--not-headless` | off             | Shows the browser UI.                                            |
| `--workers`      | `5`             | Parallel workers (size of the driver pool).                      |
| `--wait-timeout` | `10`            | Default auto-wait timeout in seconds (max `60`), set per page.   |
| `--profile-path` | `None`          | Profile directory; copied into a managed persistent context.     |
| `--logger`       | `terminal+file` | One of `terminal`, `file`, `terminal+file`, `muted`.             |
| `--video-dir`    | `None`          | If set, record a session video per driver into this directory.   |
| `--trace-dir`    | `None`          | If set, write a Playwright trace per driver (`playwright show-trace`). |
| `--exclude`      | []              | Exclude tests by IDs.                                            |
| `--only`         | []              | Select tests by IDs.                                             |
| `--tag`          | []              | Select tests by tags.                                            |

### Playwright adapter notes

The Playwright sync API binds every object to the thread that created it, which would otherwise clash with Ocarina's threaded pool, warmup, and watchers. The adapter confines each session to a private owner thread ([`PlaywrightDriver`](src/ocarina/infra/playwright/driver.py)) and marshals every call onto it, so pools and warmup work unchanged. Page objects drive the browser via `driver.submit(lambda page: ...)`. Consequences:

- **Watchers are observe-only** — a watcher MAY read the page from its callback via `watcher.driver.submit(...)` (marshalled, safe from its daemon thread), but must never mutate it (click/fill), exactly as in Selenium. Reads serialise on the owner thread, so they cost a little at high poll rates.
- **`wait_timeout`** maps to Playwright's per-page default timeout, set once at driver creation. For one-off edge cases, use Playwright's native per-call `timeout=` argument at the call site.
- **Debug artifacts (opt-in, off by default)** — pass `record_video_dir` / `trace_dir` to [`create_playwright_driver`](src/ocarina/infra/playwright/create_driver.py) or `create_playwright_drivers_pool` (or `--video-dir` / `--trace-dir`) to capture a per-driver video and/or trace. Files are written to disk when the driver is disposed and **kept** — they accumulate across runs, nothing is overwritten or auto-cleaned. Network interception works today with no extra wiring: `driver.submit(lambda page: page.route(...))` (the route handler runs on the owner thread — use `route`/`request` directly, never a re-entrant `submit`).

## Reporting

The `opinionated/plugins/reports` package ships four reporters that can be passed to `bootstrap` via `run_plugins`:

- **pretty-print** — hierarchical ANSI summary on stdout.
- **JSON results** — structured results.
- **DOCX proofs** — Word document assembled from logs (requires FileLogger).
- **timing** — context manager that prints total test duration.

Screenshots are captured automatically on failure (when `autoscreen_on_fail=True` on a suite) and can also be triggered explicitly through the `ITakeScreenshot` port.

## Full example

For a complete, runnable project:
- CI workflow,
- Real page objects,
- OTP-based login coordinated through Redis,
- Data-driven suites,
- File upload tests,
- Chaos scenarios

See [**ocarina-example**](https://github.com/mojo-molotov/ocarina-example).

## Full AI example

See [**ocarina-with-ai-example**](https://github.com/mojo-molotov/ocarina-with-ai-example).

## Development

From a clone of this repo:

```bash
make install              # create .venv and install with dev deps
make test                 # pytest + coverage + allure results
make check-coding-style   # mypy + ruff
make ruff-format          # apply formatting
make serve-htmlcov        # open the HTML coverage report
make serve-allure         # open the Allure report
```

## Misc

[Allure report](https://mojo-molotov.github.io/ocarina/allure-report/)

## License

MIT — Igor Casanova.

---

Built by [@mojo-molotov](https://github.com/mojo-molotov)  
Fueled by figatellu and Квас.
