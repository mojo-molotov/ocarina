---
title: "99.01 — Glossary"
description: "The Ocarina ecosystem glossary: ROP, ISTQB, functional programming and AI terminology, with original sources."
weight: 1
date: 2026-05-20
series: ["references"]
series_order: 1
tags: ["references"]
---

# 99.01&nbsp;—&nbsp;Glossary

> Terminology used in the Ocarina ecosystem. Original sources in parentheses.

## Railway Oriented Programming (ROP)

| Term                                                                              | Definition                                                                                                                                                |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ROP** (Wlaschin, F#)                                                            | Functional pattern: success and failure are two parallel _rails_; a failure switches the computation to the failure rail, where it stays (short-circuit). |
| **`Result[T]`**                                                                   | Discriminated union `Ok[T] \| Fail`. Error carried as **value**, not raised exception.                                                                    |
| **`Ok[T]`**                                                                       | Success wrapper, `value: T`.                                                                                                                              |
| **`Fail`**                                                                        | Failure wrapper, `error: Exception`.                                                                                                                      |
| **`is_ok`, `is_fail`**                                                            | `TypeGuard`s that narrow a `Result[T]` to `Ok[T]` or `Fail`.                                                                                              |
| **`Action[T]`**                                                                   | `Thunk[Result[T]]`&nbsp;—&nbsp;argumentless function returning a `Result[T]`.                                                                             |
| **`ActionStart[T]`**                                                              | Initial state of the ROP action builder. Expects `.failure(...)`.                                                                                         |
| **`ActionFailure[T]`**                                                            | After `.failure(...)`. Expects `.success(...)`.                                                                                                           |
| **`ActionSuccess[T]`**                                                            | After `.success(...)`. Expects `.execute()`.                                                                                                              |
| **`ActionChain[T]`**                                                              | After `.execute()`. Carries `has_failed: bool` and `result: Result[T]`. Allows `.then(...)`.                                                              |
| **`NeutralActionStart[T]`, `NeutralActionFailure[T]`, `NeutralActionSuccess[T]`** | _Inert_ states of the failure rail. Stub by no longer doing anything.                                                                                     |
| **`ChainRunner[T]`**                                                              | Lazy encapsulation of an `ActionChain`. Executed by `.run()`.                                                                                             |
| **`drive_page`**                                                                  | Opinionated semantic alias for `chain_actions`. "_Take control of a page_".                                                                               |
| **`match_page` / `when`**                                                         | Conditional branching. First-match wins.                                                                                                                  |
| **`create_act`**                                                                  | Low-level primitive to create `act` (_test step_). Wrapped by the user project.                                                                           |
| **`act`** (project-side)                                                          | User wrapper for `create_act` with a project-specific `on_failure` hook. Represents a _test step_.                                                        |

## ISTQB / test-professional vocabulary

| Term                 | Definition                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------- |
| **ISTQB**            | International Software Testing Qualifications Board. Professional body of software testing. |
| **Test cycle**       | Top level. A complete execution.                                                            |
| **Test campaign**    | Level under the cycle. Not directly defined in ISTQB but recognized in tester vocabulary.   |
| **Test suite**       | Level under the campaign. A collection of _executable_ tests.                               |
| **Test case**        | A test case. Atomic unit.                                                                   |
| **Test step**        | A test step. Atomic action inside a test case.                                              |
| **Smoke test**       | Minimal check proving the system is _running_. If failure, the rest is useless.             |
| **Setup / Teardown** | Pre/post-condition of a test.                                                               |

## Ocarina (orchestration)

| Term                                      | Definition                                                                                                       |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **`Test[Driver]`**                        | ISTQB test. Metadata + scenario factory + fragments + skip.                                                      |
| **`TestSuite[Driver]`**                   | ISTQB suite. Parallelization (_thread pool_), saturation, filtering by ID and by tag, retries.                   |
| **`TestCampaign[Driver]`**                | Campaign. Sequence of suites with shared workers config.                                                         |
| **`TestCycle[Driver]`**                   | ISTQB cycle. Smoke (with `fail-fast` vs `wait-for-all` modes) + main.                                            |
| **`TestExecutor[Driver]`**                | Executes a single attempt of a test. Stateless.                                                                  |
| **`TestFlow[Driver]`**                    | Replay loop (1 + max_retries) with linear backoff.                                                               |
| **`TestRunner[Driver]`**                  | Output of `Test.spawn(driver, logger)`. Aggregator of chain_runners + setup + teardown + watchers.               |
| **`Scenario[Driver]`** (frozen dataclass) | Encapsulates `test_chain`, `setup`, `teardown`, `watchers`.                                                      |
| **`TestChain`**                           | `Sequence[ChainRunner[Any]]`. The sequence to execute to apply the test.                                         |
| **`Watcher[Driver]`**                     | _Daemon thread_ observing something extra on a test. Periodic callback.                                          |
| **`Saturation`**                          | Random test-cloning mechanism to reach `max_workers`. Copies named `[COPY N] <name>` (or `[+N]` per convention). |
| **`Transient errors`**                    | Tuple of exceptions triggering a replay.                                                                         |
| **`max_retries_per_test`**                | Number of replays. Default, 8 ("_9 lives like a cat_ 🐱").                                                       |
| **`Attempt`**                             | One run of the test, from start to end. Keeps its times, its error, the cause of the failure and its log.        |
| **`FailureCause`**                        | `"infra_crash"` when the browser or its driver died, `"app_or_test"` for all the rest.                           |
| **`attempts_of(result)`**                 | Returns the attempts of a test result.                                                                           |
| **`is_retried` / `is_flaky`**             | Tells whether a test was replayed, and whether it is flaky.                                                      |
| **`tags`**                                | Free labels of a test, a suite or a campaign. `--tag` runs only the tests that carry them.                       |
| **`TestCopy`**                            | Tells which copy of a test this is, when saturation made some.                                                   |
| **`NoTestSelectedError`**                 | Raised when a filter leaves no test to run.                                                                      |
| **`autoscreen_on_fail`**                  | Automatic screenshot on failing test step.                                                                       |

## Ocarina (invariants DSL)

| Term                                     | Definition                                                                                       |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **`validate(value, name="...")`**        | Entry point of the invariants DSL.                                                               |
| **`ValidationStartBlock[T]`**            | Initial state. Expects `.assert_that(...)`.                                                      |
| **`ValidationAssertBlock[T]`**           | After `.assert_that(...)`. Accepts `.assert_that`, `.otherwise`, `.then`, `.execute`.            |
| **`.assert_that(predicate)`**            | Adds a logical AND.                                                                              |
| **`.otherwise(predicate)`**              | Adds a logical OR. Combined via `_any_of`.                                                       |
| **`.then(new_value)`**                   | Switches the current value in the chain. Keeps accumulated errors.                               |
| **`.execute()`**                         | Executes the chain, returns a `_ValidationResult` (inert until `.raise_if_invalid()` is called). |
| **`chain_validations(*)`**               | Merge several `ValidationAssertBlock`s into one.                                                 |
| **`InvariantViolationError`**            | Exception raised by predicates.                                                                  |
| **`AggregateInvariantViolationError`**   | Aggregation of multiple `InvariantViolationError`s. Raised by `.raise_if_invalid()`.             |
| **`DuplicatesError`**                    | `InvariantViolationError` subclass raised by `has_unique_elements`.                              |
| **`BusinessInvariantValidator.create`**  | Factory for business invariants.                                                                 |
| **`FrameworkInvariantValidator.create`** | Factory for framework invariants.                                                                |

## Ocarina (infra + ports)

| Term                                                                    | Definition                                                                                                                                                                |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`POMBase`**                                                           | Framework-agnostic ABC. Methods `verify` + `get_current_title`.                                                                                                           |
| **`SeleniumTitleMixin`**                                                | Selenium-specific mixin. Implements `get_current_title` and types `_driver: WebDriver`.                                                                                   |
| **`WebDriversPool[Driver]`**                                            | Thread-safe drivers pool. Semaphore + Queue (_THE QUEUE damn it!_) + warmup with watchdog.                                                                                |
| **`WarmupTimeoutError`**                                                | Raised by `pool.warmup()` when it stalls.                                                                                                                                 |
| **`DriverBuilder[Driver]`**                                             | Builder that manages the profile tmp dir and produces `(driver, dispose)`.                                                                                                |
| **`BuiltWebDriver[Driver]`**                                            | `tuple[Driver, Effect]`&nbsp;—&nbsp;driver + dispose.                                                                                                                     |
| **`Screenshotter[TDriver]`**                                            | Thread-safe screenshot utility. Burst mode, healthcheck.                                                                                                                  |
| **`ScreenshotterConfig[TDriver]`**                                      | Config (frozen dataclass): output_dir, file_ext, health_check, save_full_page, etc.                                                                                       |
| **`ActCounter`**                                                        | Interface. Counts `act`s called per attempt.                                                                                                                              |
| **`ThreadsBasedActCounter`**                                            | Thread-local implementation of `ActCounter`.                                                                                                                              |
| **`ILogger`**                                                           | Logging port (ABC). Methods: `debug`, `info`, `warning`, `error`, `critical`, `success`, `test_name`, `exception`, `raw`, `set_prefix`, `set_domain_taxonomy`, `cleanup`. |
| **`ITakeScreenshot[Driver]`**                                           | Type alias: `(driver, logger, category) -> None`.                                                                                                                         |
| **`IReadableLog`**                                                      | Protocol of a logger whose log can be read back.                                                                                                                          |
| **`IScopedLogger`**                                                     | Protocol of a logger that is told which test and which attempt it reports on.                                                                                             |
| **`PrintLogger` / `FileLogger` / `PrintAndFileLogger` / `MutedLogger`** | 4 canonical implementations of `ILogger`.                                                                                                                                 |
| **`driver_healthcheck(driver)`**                                        | Pings `driver.title`; raises `DriverDiedError` if THE DRIVER IS DEAD.                                                                                                     |
| **`DriverDiedError`**                                                   | Exception raised by `driver_healthcheck`.                                                                                                                                 |
| **`PageVerificationError`**                                             | Exception raised by `POM.verify` when the page isn't the right one.                                                                                                       |
| **`NoMatchingBranchError`**                                             | Exception raised by `match_page` when no `when` matches.                                                                                                                  |

## Ocarina (opinionated)

| Term                                                | Definition                                                                            |
| --------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **`CliBuilder`**                                    | Declarative builder over argparse. Error aggregation.                                 |
| **`CliArg`**                                        | Declaration of a CLI argument.                                                        |
| **`CliStore[TKeys]`**                               | Write-once store for parsed CLI values. `TKeys: Literal[...]` for autocomplete.       |
| **`_CliField[T]`**                                  | Write-once field with validator.                                                      |
| **`phantom_validate`**                              | No-op validator for fields that don't need extra validation.                          |
| **`CliStoreSingleton`**                             | Singleton around `CliStore`.                                                          |
| **`create_selenium_auto_cli_store()`**              | Factory that dispatches by OS.                                                        |
| **`bootstrap(test_cycle, run_plugins, post_exec)`** | Canonical entry point.                                                                |
| **`run_plugins(*plugins, exceptions_logger)`**      | Runs plugins in parallel if N>1.                                                      |
| **`pretty_print_results`**                          | Plugin that prints results to the terminal (ANSI).                                    |
| **`generate_docx_proof`**                           | Plugin to create DOCX test proofs.                                                    |
| **`generate_json_results`**                         | Plugin that transcribes the same results as `pretty_print_results`, in JSON format.   |
| **`generate_run_manifest`**                         | Plugin that writes one JSON file per run: tests, copies, attempts, logs, screenshots. |
| **`generate_dashboard`**                            | Plugin that calls `@ocarina/dashboard` to make a static site of your runs.            |
| **`create_run_id()`**                               | Gives a run its identifier, for example `20261229T101259Z-08fc1647`.                  |
| **`EventLogger`**                                   | Wraps another logger and writes one JSON line per event.                              |
| **`timing`**                                        | Context manager that measures duration.                                               |

## Functional programming

| Term                      | Definition                                                                                      |
| ------------------------- | ----------------------------------------------------------------------------------------------- |
| **`Effect`**              | `Callable[[], None]`&nbsp;—&nbsp;argumentless, returnless function, deferred.                   |
| **`Thunk[T]`**            | `Callable[[], T]`&nbsp;—&nbsp;argumentless function, deferred.                                  |
| **`Closure`**             | Function capturing an environment.                                                              |
| **`Fold` / `reduce`**     | Reduction of a sequence to a single value (_catamorphism_).                                     |
| **`TypeGuard`**           | PEP 647&nbsp;—&nbsp;annotation that _narrows_ a type on the type-checker side.                  |
| **`Discriminated union`** | Union of disjoint types, discriminated by a test (typically `isinstance`).                      |
| **`Sealed union`**        | Discriminated union whose variants are all `@final`.                                            |
| **`@final`**              | PEP 591&nbsp;—&nbsp;declares that a class can't be subclassed (no infinite covariance).         |
| **`Self`**                | PEP 673&nbsp;—&nbsp;return type that refers to the instantiated class (not the declared class). |
| **`Protocol`**            | PEP 544&nbsp;—&nbsp;structural type; any object with the right shape is usable.                 |
| **`PEP 695`**             | Generics syntax `class Foo[T]:` (Python 3.12+).                                                 |

## Author vocabulary

| Term                 | Meaning                                                                                                                                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Slipologist**      | Neologism. Someone who claims to "_know everything_" without practice. Pollutes technical discussions with _wishful thinking_. A pain in the ass who uses ChatGPT or Wikipedia to always have an answer for everything, pretending to master a subject they don't. |
| **Wishful thinking** | Imaginary concept; inapplicable theoretical vision.                                                                                                                                                                                                                |

## Industry / counter-models

| Term    | Definition                                                                                            |
| ------- | ----------------------------------------------------------------------------------------------------- |
| **MRR** | _Monthly Recurring Revenue_. Monthly amount billed to subscription customers. Central SaaS indicator. |
| **ARR** | _Annual Recurring Revenue_. Annual amount earned from SaaS sales.                                     |

## AI, ML, RL

| Term                             | Definition                                                                                                                               |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **LLM**                          | _Large Language Model_. Transformer model pre-trained on a large corpus. Claude, GPT, Gemini, Llama, Mistral.                            |
| **Transformer**                  | Architecture introduced by _Attention Is All You Need_.                                                                                  |
| **Foundation model**             | Pre-trained model reused for multiple tasks via _fine-tuning_ or _prompting_.                                                            |
| **RL (Reinforcement Learning)**  | Learning by interaction with an environment, guided by a _reward signal_. Sutton & Barto 1998.                                           |
| **Constitutional AI (CAI)**      | Anthropic alignment method (Bai et al., 2022). The model critiques and revises its own responses according to a written _constitution_.  |
| **Probe**                        | Empirical learning primitive for AI.                                                                                                     |
| **llms.txt, llms-full.txt**      | Jeremy Howard standard (fast.ai), 2024. Short Markdown index (`llms.txt`) + concatenated full doc (`llms-full.txt`) for agent ingestion. |
| **SKILL.md**                     | Lets an AI agent plug into a project skill.                                                                                              |
| **CLAUDE.md**                    | Provides Claude Code with a set of rules.                                                                                                |
| **Prompt injection**             | Insertion of malicious content into an LLM's context to hijack its behavior. OWASP LLM01:2025. First in the LLM Top 10.                  |
| **MCP (Model Context Protocol)** | Anthropic standard protocol (2024) to expose _tools_ and _resources_ to an LLM. Each third-party MCP server adds an attack surface.      |
| **Hard-won rules**               | Internal project conventions documented in `CLAUDE.md` after costly lessons. Prevents LLMs from repeating errors already encountered.    |
