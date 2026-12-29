---
title: "02.05.03 — TestFlow[Driver] — retry policy"
description: "TestFlow[Driver]: Ocarina's retry policy, a retry loop with a fresh driver per attempt and linear backoff."
weight: 3
date: 2026-05-20
series: ["orchestration"]
series_order: 3
tags: ["ocarina"]
---

# 02.05.03&nbsp;—&nbsp;`TestFlow[Driver]`&nbsp;—&nbsp;retry policy

> Source file: [`src/ocarina/dsl/testing/internals/test_flow.py`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/dsl/testing/internals/test_flow.py)
>
> **One job**: for a single `Test`, run the retry loop, acquire a fresh driver per attempt, apply the backoff policy.

## Why an intermediate level between `TestSuite` and `TestExecutor`

| Level          | Doesn't know about                              |
| -------------- | ----------------------------------------------- |
| `TestExecutor` | Retries, the driver pool                        |
| **`TestFlow`** | Inter-test concurrency, suite-level aggregation |
| `TestSuite`    | One attempt's execution, retries                |

A _genuinely strict_ separation. `TestFlow` is the only level that knows both the pool and the retry policy&nbsp;—&nbsp;combining them is its whole job.

## Code

Only the essentials are shown here: repeated arguments and log messages are shortened.

```python
def run(self, test: Test[Driver], *, tags: Tags = frozenset()) -> RecordedResult:
    max_attempts = 1 + self._max_retries
    setup_failures = 0
    last_steps_count = -1
    last_result = None
    attempts: list[Attempt] = []

    taxonomy = (self._cycle_name, self._campaign_name, self._suite_name, test.name)
    logger_with_taxonomy = self._create_logger().set_domain_taxonomy(taxonomy)
    logger_without_taxonomy = self._create_logger()

    for attempt in range(1, max_attempts + 1):
        self._act_counter.reset()
        # ... tell the loggers which test and which attempt this is ...

        try:
            with self._drivers_pool.acquire() as driver:
                outcome = self._executor.execute(test, driver=driver, ...)
        except DriverDiedError as exc:
            ...  # the driver didn't start, see below

        if outcome.skipped:
            return RecordedResult(None, -1, test.test_id, tags=tags, copy=test.copy)

        will_retry = outcome.should_retry and attempt < max_attempts
        attempts.append(self._record(attempt, error=outcome.error, retried=will_retry, ...))

        if outcome.setup_failed:
            setup_failures += 1

        last_result = outcome.result
        last_steps_count = outcome.steps_count

        if will_retry:
            logger_with_taxonomy.cleanup()
            time.sleep(attempt)
            continue

        break

    if setup_failures >= max_attempts:
        ...  # the setup never worked, see below

    self._act_counter.reset()
    return RecordedResult(
        last_result, last_steps_count, test.test_id,
        attempts=attempts, tags=tags, copy=test.copy,
    )
```

## Line-by-line anatomy

### Total number of attempts

```python
max_attempts = 1 + self._max_retries
```

`_max_retries` is passed to the constructor and defaults to 8, so a test gets 9 attempts. The Melody nods at this: "_9 lives, like a cat_ 🐱" in the "First real-world hurdles" chapter.

### Both loggers are built _only once_

```python
taxonomy = (cycle, campaign, suite, test_name)
logger_with_taxonomy = self._create_logger().set_domain_taxonomy(taxonomy)
logger_without_taxonomy = self._create_logger()
```

The two loggers are **built once** for all attempts. Between two attempts, `logger.cleanup()` resets the file (see below).

### Main loop

```python
for attempt in range(1, max_attempts + 1):
    self._act_counter.reset()
    with self._drivers_pool.acquire() as driver:
        outcome = self._executor.execute(...)
```

- **`act_counter.reset()`** before each attempt, so the previous attempt's steps don't count.
- **`with pool.acquire() as driver`**: a _fresh_ driver per attempt. `with` guarantees it gets closed on exit, even on an exception.
- **`executor.execute(...)`** takes care of the rest.

### What if the driver doesn't start?

The browser can die before the test has even begun. In that case, `acquire()` is what raises a `DriverDiedError`:

```python
except DriverDiedError as exc:
    will_retry = attempt < max_attempts
    # ... a warning in the log, then attempts.append(...) ...
    if will_retry:
        logger_with_taxonomy.cleanup()
        time.sleep(attempt)
        continue
    # ... one last warning ...
    return RecordedResult(None, -1, test.test_id, attempts=attempts, tags=tags, copy=test.copy)
```

A driver is never reused, so the next one has every chance of working: we retry. If no attempt manages to get a driver, the test is **SKIPPED**, not FAILED, since it never got to run.

### What happens after an attempt?

```python
if outcome.skipped:
    return RecordedResult(None, -1, test.test_id, tags=tags, copy=test.copy)

will_retry = outcome.should_retry and attempt < max_attempts
attempts.append(self._record(...))

if outcome.setup_failed:
    setup_failures += 1

last_result = outcome.result
last_steps_count = outcome.steps_count

if will_retry:
    logger_with_taxonomy.cleanup()
    time.sleep(attempt)
    continue

break
```

| Case                                          | Behavior                                                                                            |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `outcome.skipped` (e.g. `Test(skipped=True)`) | Stop there and return `(None, -1, test_id)`, no retry.                                              |
| `outcome.setup_failed`                        | Bump `setup_failures`. A failed `setup` always asks for a retry, so the next case applies.          |
| `will_retry`                                  | Empty the log (`logger.cleanup()`), wait (`time.sleep(attempt)`), then start again with `continue`. |
| otherwise                                     | `break`: the test passed, or it failed for good.                                                    |

In every case but the first, the attempt is recorded in `attempts` before its log gets erased. What goes in there is explained in [`09-attempts-and-failure-causes.md`](09-attempts-and-failure-causes.md).

### Linear backoff `time.sleep(attempt)`

| Failed attempt | Wait before the next one |
| -------------- | ------------------------ |
| 1              | 1s                       |
| 2              | 2s                       |
| 3              | 3s                       |
| 4              | 4s                       |
| 5              | 5s                       |
| 6              | 6s                       |
| 7              | 7s                       |
| 8              | 8s                       |

Nine attempts mean only eight waits, since nothing follows the last one. Worst case: `1+2+3+4+5+6+7+8 = 36s` in total, on top of actual execution.

Why **linear** instead of **exponential** (`2^attempt`)? Because the worst case would be `2+4+8+16+32+64+128+256 = 510s`, more than eight minutes of waiting for a single test.

### When the `setup` fails every time

```python
if setup_failures >= max_attempts:
    msg = (
        f"{test.name} — Skipped: setup failed on all"
        f" {max_attempts} attempts. Fix the setup before retrying."
    )
    logger_with_taxonomy.warning(msg)
    return RecordedResult(None, -1, test.test_id, attempts=attempts, tags=tags, copy=test.copy)
```

If `setup()` failed on **every** attempt, the test is **SKIPPED**, not FAILED. That doesn't prove the application is broken, only that **the test couldn't run**. So the message tells you what to do: _fix the setup_.

A small thing, but it keeps you from mistaking an _infrastructure_ problem for a real regression.

## The result, and what it carries

`TestFlow` hands `TestSuite` a tuple of three:

```python
type TestSuiteResult = tuple[TestResult, _TestStepsCount, TestId]
```

- `TestResult`: `Ok`, `Fail`, or `None` if the test was skipped.
- `_TestStepsCount`: `int`, `-1` if the test was skipped.
- `TestId`: `str`.

But the attempts and the tags had to get through as well. A fourth element would have broken all the code that says `outcome, _, _ = result`. So, in the version after `1.1.14`, `TestFlow` returns a `RecordedResult`: still a tuple of three, with three extra attributes.

```python
class RecordedResult(tuple["TestResult", int, "TestId"]):
    attempts: tuple[Attempt, ...]
    tags: Tags
    copy: TestCopy | None
```

You unpack it as before. To read the rest, use three small functions, which also accept a plain tuple:

```python
outcome, steps_count, test_id = result   # exactly as before

attempts_of(result)                      # () for a plain tuple
tags_of(result)
copy_of(result)
```

## Why `logger.cleanup()` before the retry

Nobody wants nine log files for a single test. So `cleanup` empties the current file on every retry instead of stacking one more, and the DOCX report only holds the log of the last attempt.

Up to `1.1.14`, the log of a failed attempt went away with that cleanup, and the terminal was all you had left to notice the flakiness. Now `TestFlow` keeps a copy in the `Attempt` right before calling `cleanup`. The file is emptied, but its content ends up in the reports.

For `PrintLogger`, `cleanup` is a no-op.

## `__init__` parameters recap

```python
def __init__(
    self,
    *,
    executor: TestExecutor[Driver],
    drivers_pool: WebDriversPool[Driver],
    create_logger: Thunk[ILogger],
    act_counter: ActCounter,
    cycle_name: str,
    campaign_name: str,
    suite_name: str,
    max_retries: int = _DEFAULT_MAX_RETRIES,   # 8
    is_infra_crash: IsInfraCrash | None = None,
) -> None: ...
```

| Parameter                                   | Where it comes from                                                                                                                     | What it's for                                                              |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `executor`                                  | Built by `TestSuite._build_flow()`, with `create_logger`, `take_screenshot`, `act_counter`, `transient_errors` and `autoscreen_on_fail` | Running one attempt.                                                       |
| `drivers_pool`                              | Built on the project side (`create_selenium_drivers_pool`)                                                                              | Getting fresh drivers.                                                     |
| `create_logger`                             | _Thunk_ that returns a new logger                                                                                                       | Building both loggers, _only once_.                                        |
| `act_counter`                               | `ThreadsBasedActCounter()`, one count per thread                                                                                        | Counting executed `act` calls.                                             |
| `cycle_name`, `campaign_name`, `suite_name` | Handed down by `TestSuite`                                                                                                              | Building the taxonomy for `FileLogger`.                                    |
| `max_retries`                               | Set per project with `TestSuite(max_retries_per_test=...)`                                                                              | 8 by default, hence 9 lives.                                               |
| `is_infra_crash`                            | Provided by the pool, that is by the Selenium or Playwright adapter                                                                     | Recognizing a dead browser, to sort the failure. Never decides on a retry. |
