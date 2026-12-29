---
title: "02.05.09 — One test, several attempts: why it didn't work the first time"
description: "What Ocarina remembers of every attempt of a test, and how it tells a dead browser from a flaky test."
weight: 9
date: 2026-12-29
series: ["orchestration"]
series_order: 9
tags: ["ocarina", "selenium"]
---

# 02.05.09&nbsp;—&nbsp;One test, several attempts: why it didn't work the first time

> Source files: [`src/ocarina/dsl/testing/attempts.py`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/dsl/testing/attempts.py) and [`src/ocarina/dsl/testing/classify_failure.py`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/dsl/testing/classify_failure.py)
>
> Added after `1.1.14`.

## Behind a pass, there may be two failures

A test is reported as passed. Did it pass the first time? Not necessarily: `TestFlow` may have retried it several times before it got there (see [`03-test-flow-retries.md`](03-test-flow-retries.md)).

That is what happened to this test from `ocarina-example`. It opens a page of the Igoristan where it expects a 404 error. But every now and then, on purpose, the site shows a 500 error instead. Here is what the terminal says at the end of the run:

```
  › Random error page render
    » PASSED
      ↻ Attempt 1: HttpErrorPageReachedError (app_or_test)
      ↻ Attempt 2: HttpErrorPageReachedError (app_or_test)

...

Test results:
47 PASSED
1 RETRIED, 1 FLAKY
```

The test ran into the 500 error twice, then passed on its third attempt. With `1.1.14`, this summary stopped at `PASSED`. To find out about the two failures, you had to scroll all the way up the terminal, looking for the `Test died! Life: 1/9` lines.

Now every failed attempt is listed under its test, along with its error. The word in parentheses is the **cause** of the failure. It answers the first question you ask about a retried test: did the browser crash, or did the application answer something wrong?

## What we keep of an attempt

At the end of each attempt, `TestFlow` writes down what has just happened in an `Attempt`:

```python
@final
@dataclass(frozen=True, slots=True, kw_only=True)
class Attempt:
    index: int
    started_at: datetime
    finished_at: datetime
    error: Exception | None = None
    cause: FailureCause | None = None
    log_excerpt: str | None = None
    log: str | None = None
```

| Field         | What you find there                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------- |
| `index`       | The number of the attempt, starting at 1.                                                         |
| `started_at`  | When it started, in the UTC time zone. Time spent waiting for a free driver doesn't count.        |
| `finished_at` | When it ended, in the UTC time zone, once the `teardown` is over.                                 |
| `error`       | The error that made the attempt fail, or `None` if it passed.                                     |
| `cause`       | `"infra_crash"` or `"app_or_test"`, or `None` if the attempt passed.                              |
| `log`         | Everything the attempt wrote to the log, tracebacks included.                                     |
| `log_excerpt` | The last 50 lines of that log, only if the test was retried afterwards. Handy for a short report. |

The log file is erased before each retry, so `TestFlow` reads it just before that and keeps a copy. The logger still has to be able to read back what it wrote: `FileLogger` can, `PrintLogger` can't. With the latter, `log` stays `None` and the test runs as usual.

To get the attempts of a result, use `attempts_of`:

```python
for attempt in attempts_of(result):
    if attempt.error is not None:
        print(attempt.index, type(attempt.error).__name__, attempt.cause)

# 1 HttpErrorPageReachedError app_or_test
# 2 HttpErrorPageReachedError app_or_test
```

A test declared with `skipped=True` has no attempts, since it never started. But a test that was skipped because its `setup` failed every time has kept all of them. That is where you will look for what's wrong with the `setup`.

## Was it the browser that crashed?

There are only two possible causes:

```python
type FailureCause = Literal["infra_crash", "app_or_test"]
```

- **`infra_crash`**: the browser or its driver died, or never started. The test couldn't check anything, and the application probably has nothing to do with it.
- **`app_or_test`**: everything else. A page that is too slow, a 500 error, a selector that no longer finds anything, a bug in the test.

`classify_failure` makes the call:

```python
_ALWAYS_INFRA = (DriverDiedError, WarmupTimeoutError)


def classify_failure(
    exc: BaseException, *, is_infra_crash: IsInfraCrash | None = None
) -> FailureCause:
    for error in _with_causes(exc):
        if isinstance(error, _ALWAYS_INFRA):
            return "infra_crash"
        if is_infra_crash is not None and is_infra_crash(error):
            return "infra_crash"
    return "app_or_test"
```

`_with_causes` yields the error it was given, then the one it came from, and so on up the `raise ... from` chain. Each error gets two questions. Is it one of the two errors that Ocarina itself raises when a driver dies or doesn't start? If not, does the adapter, which knows Selenium or Playwright well, recognize a crash in it?

### When you forget the `from`

Why follow the `raise ... from` chain? Because a POM often raises its own error in place of the browser's. Forget the `from`, and the crash goes unnoticed.

We tried it with a real Chromium, crashing the tab on the first attempt:

```python
# * Good: our error is linked to Playwright's
try:
    driver.submit(open_checkout)
except Error as exc:
    raise CheckoutError("checkout page not reached") from exc

# ↻ Attempt 1: CheckoutError (infra_crash)
```

```python
# * Bad: Playwright's error gets lost on the way
try:
    driver.submit(open_checkout)
except Error:
    raise CheckoutError("checkout page not reached")  # <- [!]

# ↻ Attempt 1: CheckoutError (app_or_test)
```

The crash is the same. But in the second case the test counts as _flaky_, and somebody is going to waste time searching the application for a problem that isn't there.

Even without `from`, Python does keep track of the original error, in `__context__`. But it fills that field on its own, whenever an error occurs while another one is being handled, and the two may be unrelated. So Ocarina doesn't rely on it. With `from`, the author of the code is the one saying that one error comes from the other.

## Recognizing a dead browser

A browser gives no warning when it dies. You find out on the next command, and the error you get depends on the tool and on what exactly died. Here is what you get when you kill a real Firefox driven by Selenium:

| What you kill | Next command                                                    | The one after               |
| ------------- | --------------------------------------------------------------- | --------------------------- |
| Firefox       | `WebDriverException: Failed to decode response from marionette` | `InvalidSessionIdException` |
| `geckodriver` | `MaxRetryError`, which comes from `urllib3`, not from Selenium  | `MaxRetryError`             |

That's why each adapter has its own function to sort this out.

### Selenium

[`is_selenium_infra_crash`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/infra/selenium/is_infra_crash.py) looks at the type of the error first. Some types leave no doubt: `InvalidSessionIdException`, `NoSuchDriverException`, `SessionNotCreatedException`, and the two `urllib3` errors you get when the driver no longer answers, `MaxRetryError` and `ProtocolError`.

But a crash sometimes shows up as a plain `WebDriverException`, as in the first row of the table. Then only the message is left, and the function looks for known phrases in it: `tab crashed`, `chrome not reachable`, `failed to decode response from marionette`…

### Playwright

[`is_playwright_infra_crash`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/infra/playwright/is_infra_crash.py) only has the message, because Playwright has no public class for crashes. And it reads nothing but the first line:

```python
headline = exc.message.partition("\n")[0].lower()
return any(needle in headline for needle in _CRASH_MESSAGES)
```

The following lines tell what Playwright was doing, and they can quote the page. If the application displays "Target crashed" somewhere, that text must not be mistaken for a crash.

### A timeout is not a crash

Both functions leave timeouts out. When a wait expires, the browser is still there, and it's the page that isn't the one you expected. So the cause is `app_or_test`.

## When in doubt, `app_or_test`

Sometimes there is no way to know. We came across such a case while trying things out with Chromium: the command that crashed the tab only answered `net::ERR_ABORTED`. Nothing in there mentions a crash, so the cause was `app_or_test`. It took one more command to get `Page crashed`.

When Ocarina hesitates, it always picks `app_or_test`, because the two possible mistakes don't cost the same:

- **A crash taken for a flaky test**: you open the log, see that the browser died, and move on. You lost a few minutes.
- **A flaky test taken for a crash**: nobody opens the log, because it's "just the browser again". The real problem is still there, and nobody is looking for it.

## The cause never triggers a retry

You might think that an `infra_crash` is always retried. It isn't: the cause is there to **sort** failures once they have happened. To decide on a retry, Ocarina sticks to its usual rules: a `setup` that fails, a `DriverDiedError`, or an error listed in the suite's `transient_errors`.

We crashed a tab the same way, this time in a suite without `transient_errors`. The test fails on the first attempt and isn't retried, even though the cause is indeed `infra_crash`. So for a crash to be retried, its error has to be in the list. With Playwright, `Error` is enough. With Selenium, `WebDriverException` covers the death of the browser, but not that of `geckodriver`: for that one, add `MaxRetryError` from `urllib3`.

## Retried or flaky?

The summary counts them separately, `1 RETRIED, 1 FLAKY`, because a retried test isn't necessarily _flaky_:

```python
def is_retried(attempts: Sequence[Attempt]) -> bool:
    return len(attempts) > 1


def is_flaky(attempts: Sequence[Attempt]) -> bool:
    if not any(attempt.cause == "app_or_test" for attempt in attempts[:-1]):
        return False
    if attempts[-1].error is None:
        return True
    errors = {type(a.error) for a in attempts if a.cause == "app_or_test"}
    return len(errors) > 1
```

A test is _retried_ as soon as it needs more than one attempt, whatever the reason. It is _flaky_ when the application or the test didn't always give the same answer:

| Attempts                                          | Retried | Flaky | Why                                                                          |
| ------------------------------------------------- | :-----: | :---: | ---------------------------------------------------------------------------- |
| pass                                              |   no    |  no   | Nothing to report.                                                           |
| 500&nbsp;error&nbsp;→&nbsp;pass                   |   yes   |  yes  | Same test, two different answers.                                            |
| crash&nbsp;→&nbsp;pass                            |   yes   |  no   | The browser went down, the application did nothing wrong.                    |
| crash&nbsp;→&nbsp;500&nbsp;error&nbsp;→&nbsp;pass |   yes   |  yes  | The crash doesn't count, but the 500 error does.                             |
| 500&nbsp;error&nbsp;→&nbsp;page too slow          |   yes   |  yes  | The test fails every time, but not for the same reason.                      |
| 500&nbsp;error on every attempt                   |   yes   |  no   | The error is always the same, so there is nothing unstable about the result. |

When the same error comes back on every attempt, as in the last row, retrying the test doesn't change the diagnosis: there is clearly a bug to fix.

To decide whether two errors are the same, Ocarina compares their classes, not their messages. A message often contains a time or an identifier, so it changes on every attempt.

## With a tool other than Selenium or Playwright

If you plug Ocarina into another tool, give the pool your own function:

```python
drivers_pool = WebDriversPool(
    create_driver=create_my_driver,
    max_size=3,
    is_infra_crash=lambda exc: isinstance(exc, MyToolCrashedError),
)
```

Without it, only `DriverDiedError` and `WarmupTimeoutError` count as crashes, and everything else is sorted as `app_or_test`.
