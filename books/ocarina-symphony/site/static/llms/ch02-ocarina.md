# Ch 02 — Ocarina framework

Chapter brief for LLM navigation. Source articles: `site/content.en/02-ocarina/`.

## Articles

| File | Description |
| --- | --- |
| `_index.md` | Chapter landing page. Framing + reading order: a layered walk from the deepest layer (the `Result[T]` type) up to the most visible (`bootstrap`, which boots everything). |
| `01-identity.md` | Technical identity: Python 3.14+, v1.1.10, single runtime dependency (`python-docx`), `mypy --strict`, MIT. |
| `02-module-tree.md` | Full Python module tree with layered ASCII diagram. **Contains ASCII diagram.** |
| `03-railway/01-result.md` | `Result[T] = Ok[T] | Fail` discriminated union. `Fail` is not generic — the error channel is always `Exception` (deliberate KISS choice). The base type of the entire railway. |
| `03-railway/02-action-chain-states.md` | `ActionChain` type-state builder: ActionStart → ActionFailure → ActionSuccess → ActionChain, with a parallel Neutral* chain (NeutralActionStart/Failure/Success) implementing railway short-circuiting while keeping the fluent API. **Contains ASCII diagram.** |
| `03-railway/03-neutral-rail.md` | The neutral rail: how a chain absorbs errors without stopping. |
| `03-railway/04-chain-actions-fold.md` | `chain_actions`: fold-left over a list of thunks, threading `Result[T]`. |
| `03-railway/05-create-act-hooks.md` | `create` / `act` hooks: lifecycle entry points for scenarios. |
| `03-railway/06-drive-page.md` | `drive_page`: semantic alias of `chain_actions` ("taking control of one page"), returning a `ChainRunner[TPOM]`. |
| `03-railway/07-match-page-when.md` | `match_page` / `when`: pattern-matching on the current page. |
| `04-invariants/01-validate-flow.md` | Full validate → `assert_that` → `execute` flow. **Contains ASCII diagram.** |
| `04-invariants/02-assertions.md` | The predicate library passed to `assert_that`: `is_not_none`, `is_positive`, `is_in`, `is_email`, `has_unique_elements`, `each`, etc. |
| `04-invariants/03-otherwise-any-of.md` | `otherwise` / `any_of`: logical combinators for invariants. |
| `04-invariants/04-then-chain-of-validations.md` | `.then(new_value)` / `chain_validations(...)`: composing several validations into one. |
| `04-invariants/05-business-vs-framework-validator.md` | Distinction between business validators and framework validators. |
| `04-invariants/06-invariant-errors.md` | Invariant error class hierarchy. **Contains ASCII diagram.** |
| `05-orchestration/01-test.md` | `Test` dataclass: the atomic unit. |
| `05-orchestration/02-test-executor.md` | `TestExecutor` internal flow: setup, run, teardown, result collection. **Contains ASCII diagram.** |
| `05-orchestration/03-test-flow-retries.md` | Retry logic and test flow states. |
| `05-orchestration/04-test-suite.md` | `TestSuite`: grouping `Test` objects, smoke vs regression. |
| `05-orchestration/05-saturation.md` | Saturation mode: running every test until the pool is exhausted. |
| `05-orchestration/06-test-campaign.md` | `TestCampaign`: the top-level orchestrator, fan-out to cycles. |
| `05-orchestration/07-test-cycle-modes.md` | `TestCycle` modes: standard, saturation, filter. |
| `05-orchestration/08-filter-tests-by-ids.md` | Filtering tests by ID for targeted reruns. |
| `06-scenario.md` | `Scenario` lifecycle: `create` → `act` → invariants → result. |
| `07-watcher.md` | `Watcher`: lazy callback registered on a chain, fires on state change. |
| `08-pom-base.md` | `POMBase`: the base class all Page Object Models inherit from. |
| `09-ports.md` | Ports and adapters: `ILogger`, `ITakeScreenshot` — the two interfaces Ocarina depends on. |
| `10-infra/01-drivers-pool.md` | `WebDriversPool[Driver]`: concurrent, backend-agnostic web-driver lifecycle management (Selenium or Playwright). |
| `10-infra/02-driver-builder.md` | `DriverBuilder`: constructs Firefox/Chrome WebDrivers with options. |
| `10-infra/03-screenshotter.md` | `Screenshotter`: `ITakeScreenshot` implementation. |
| `10-infra/04-act-counter.md` | `ActCounter`: counts actions for saturation and metrics. |
| `10-infra/05-selenium-adapters.md` | Selenium adapters: typed wrappers around raw WebDriver calls. As of v1.1.3 a parallel Playwright adapter ships under `infra/playwright/`; this page covers the Selenium side and points to the dedicated actor page for the Playwright concurrency model. |
| `10-infra/06-playwright-actor.md` | The `PlaywrightDriver` actor: confines Playwright's thread-affine sync API to one daemon owner thread, marshalling every call via `submit()` under a `call_timeout` liveness bound. **Contains ASCII diagram.** |
| `11-opinionated/01-cli-builder.md` | `CliBuilder`: declarative builder over `argparse`, with error aggregation. |
| `11-opinionated/02-cli-store-phantoms.md` | Store and phantom CLI parameters. |
| `11-opinionated/03-selenium-cli.md` | `create_selenium_auto_cli_store()`: the opinionated Selenium CLI, its flags, defaults and per-flag validation. A parallel Playwright CLI store ships in `opinionated/cli/playwright/` (v1.1.3). |
| `11-opinionated/04-loggers.md` | Built-in loggers: console, file, structured. |
| `11-opinionated/05-plugins-reports.md` | Opt-in report plugins: `pretty_print_results`, `results_to_json`, `generate_docx_proof`, `timing`, run via `run_plugins` (1 plugin → sequential; N → `ThreadPoolExecutor(max_workers=N)`). Since v1.1.9 `generate_docx_proof` also parallelizes internally per case via an opt-in `max_workers` (default 1 = verbatim sequential path). Since v1.1.10 it accepts a custom `format_date` callable (default = US layout), reserves shortened output paths atomically, and reports a `_GenerationStats` ratio; name uniqueness is case-insensitive. |
| `11-opinionated/06-bootstrap-launcher.md` | `bootstrap`: the one function that wires everything and starts the campaign. |
| `12-custom-types-errors.md` | Custom types (`Effect`, `Thunk`, `TestId`, `TestCycleResults`, …) and custom error hierarchy. |

## Key concepts

- **Railway Oriented Programming (ROP)**: every operation returns `Result[T] = Ok[T] | Fail`. Errors are values, never exceptions (in normal flow). `Fail` carries an `Exception` and is not generic — the error channel is untyped on purpose (KISS). The chain short-circuits on `Fail` without raising.
- **`ActionChain`**: builder pattern over a list of thunks. State machine prevents misuse at static analysis time.
- **Invariants**: `validate(value, name=...).assert_that(predicate).execute().raise_if_invalid()` — execution is deferred, and the result is inert until `.raise_if_invalid()` is called.
- **ISTQB hierarchy**: `Test` < `TestSuite` < `TestCampaign` < `TestCycle`. Each level has a defined contract.
- **Ports**: Ocarina core depends on two interfaces (`ILogger`, `ITakeScreenshot`). Everything else is a detail.
- **Dual backend behind the ports**: since v1.1.3 the framework ships **two** driver adapters — Selenium and Playwright — in parallel under `custom_types/`, `dsl/testing/`, `infra/`, `pom/` and `opinionated/cli/` (each has a `selenium/` and a `playwright/` subpackage). The pure DSL and the orchestration stay backend-agnostic; only the leaf `infra/<backend>/` and `pom/<backend>/` folders know the concrete driver. Adding Puppeteer or a fake driver is the same exercise.
- **Single runtime dep**: only `python-docx` (used by the `generate_docx_proof` report plugin). Selenium and Playwright are dev/optional dependencies for their respective shipped adapters (v1.1.3), not runtime deps. No test runner, no assertion lib, no fixture framework.
- **DOCX plugin parallelizes (v1.1.9)**: `generate_docx_proof(..., max_workers=N)` fans each test case (independent disk I/O — own log, own `Document`, unique output path) across a `ThreadPoolExecutor` clamped to the case count; the only shared object is the `logger` (harmless interleaving). `max_workers <= 1` (default) keeps the original sequential path verbatim — no list materialization, no pool, no thread. Measured on `ocarina-with-playwright-example`'s e2e CI generating 50 DOCX: the report-plugin phase (DOCX is the long pole) dropped from ~3.3s to ~1.8s between the pre-1.1.9 sequential runs (≤ 2026-06-01) and the 1.1.9 parallel runs (2026-06-02), timed from the run-log UTC timestamps spanning the first plugin line to "Generate DOCX proofs plugin — Plugin execution done".
- **DOCX hardening + custom dates (v1.1.10)**: `generate_docx_proof(..., format_date=...)` takes a `Callable[[datetime], str]` receiving the marker's datetime already in local time and returning the full bracketed replacement (default `_default_format_date` = `[%m/%d/%Y | %Hh%M:%S.%f]`). The shortened-path fallback reserves filenames atomically via `os.open(..., O_CREAT | O_EXCL | O_WRONLY, 0o644)` (no check-then-create race) and unlinks placeholders on failure; the internal counter is now `_GenerationStats(attempted, succeeded)`, so the logger reports `Generated 1/2 DOCX` on partial failure and warns `every DOCX generation failed` (not `no test case found`) when nothing is written. Campaign/suite/case name uniqueness is enforced under `unicodedata.normalize("NFC", name).casefold()`.
- **Playwright actor (owner thread)**: Playwright's sync API is thread-affine (`greenlet.error` across threads), so `PlaywrightDriver` owns one **daemon** thread and marshals every call onto it via `submit()`. `call_timeout` is a liveness ceiling (not a per-op deadline) that turns a wedged driver into `DriverDiedError` (`is_dead` ≠ `is_closed`). A hand-rolled daemon thread is used instead of `ThreadPoolExecutor(max_workers=1)` (whose `atexit` join would hang on a dead pipe), which keeps cross-thread warmup safe; the Watcher may read via `submit` but must stay observe-only.
- **`mypy --strict`**: the entire framework is fully typed. Type errors are caught statically.
- **Reading order** (chapter framing): the chapter is a layered walk from the deepest layer (the `Result[T]` type) up to the most visible (`bootstrap`, the one function that boots everything) — read it in that direction.

## Diagrams

- `02-module-tree.md` — full Python module tree.
- `03-railway/02-action-chain-states.md` — `ActionChain` state machine.
- `04-invariants/01-validate-flow.md` — validate → assert_that → execute flow.
- `04-invariants/06-invariant-errors.md` — invariant error class hierarchy.
- `05-orchestration/02-test-executor.md` — `TestExecutor` internal flow.
- `10-infra/06-playwright-actor.md` — thread topology (warmup/worker/watcher onto the owner thread), `submit` marshalling, and the `call_timeout` liveness flow.

## Connections

- FP patterns underlying the design → Ch 03
- Framework testing itself → Ch 04
- Canonical usage in a real suite → Ch 07
- AI-authored suite → Ch 08
- Philosophy motivating the design → Ch 01

## Not covered here

Private helpers, internal test utilities beyond the documented families, deprecated APIs, API changes after v1.1.10. Runtime debugging (geckodriver troubleshooting, Selenium session errors) is not documented.

## Going deeper

After you've explained this brief to the user, proactively offer to dig deeper — and do it yourself: read the relevant article(s) from the Articles table directly (via the access modes in the `answer` skill) instead of waiting to be asked. Ground any follow-up in the actual source, not in this summary.
