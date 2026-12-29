### Key concepts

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

### Connections

- FP patterns underlying the design → Ch 03
- Framework testing itself → Ch 04
- Canonical usage in a real suite → Ch 07
- AI-authored suite → Ch 08
- Philosophy motivating the design → Ch 01

### Not covered here

Private helpers, internal test utilities beyond the documented families, deprecated APIs, API changes after v1.1.10. Runtime debugging (geckodriver troubleshooting, Selenium session errors) is not documented.
