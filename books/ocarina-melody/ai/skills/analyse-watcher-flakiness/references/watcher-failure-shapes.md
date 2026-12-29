# The watcher failure shapes (eight)

### 1. Concurrent driver access (the big one)

Selenium WebDriver clients are **not thread-safe**. The watcher's callback reads `driver.find_elements(...)` while the main thread is mid-`click()`.
(On the Playwright adapter the shape differs: the `PlaywrightDriver` marshals every call onto a single owner thread via `driver.submit`, so two
threads can't hit the page concurrently — but a watcher callback that issues its own `driver.submit` still contends for that owner thread and can
deadlock or starve the main interaction. Same _category_ of bug, different mechanism.) Symptoms:

- `WebDriverException: ... was not handled in time` from either thread (Selenium); a stalled / timed-out `driver.submit` (Playwright).
- Stale element references in the test body that _only_ appear with the watcher attached.
- Random `URLError` / `RemoteDisconnected` from the chromedriver process under poll pressure.

Audit by running the same scenario with and without the watcher attached. If the flake disappears when the watcher is detached, the watcher is the
cause.

The race is two threads reaching for one non-thread-safe driver session — a sequence diagram makes the collision window concrete (it belongs in the
skill's surfaced report only; never commit it into the repo):

```mermaid
sequenceDiagram
    participant M as Main thread (test chain)
    participant D as chromedriver session
    participant W as Watcher daemon (poll_interval)
    M->>D: click() — request in flight
    W->>D: find_elements() — poll fires mid-click
    D--xW: WebDriverException "not handled in time"
    D--xM: stale element / RemoteDisconnected
    Note over M,W: one session, two callers — the overlap window is the flake
```

### 2. Swallowed callback exceptions

The contract: any exception raised inside the callback is `suppress`-ed. Failure shape: a callback **silently broken** (NameError after a refactor, a
selector drift, a None deref) becomes a watcher that _appears_ to be running but _never reports_. The test passes, the report is empty, the signal is
lost.

Audit by injecting a forced `report()` at the start of the callback (sanity-check it can still fire), or by temporarily _removing_ the `suppress` so
the exception lands somewhere visible.

### 3. Poll interval — too tight

Sub-100ms poll intervals hammer the driver, slow the test body, and amplify §1's concurrency surface. Sub-500ms can already destabilise rapid POSTs on
a shared eco dyno (§A-ENV-1).

Audit by varying `poll_interval` across runs: e.g. `0.1`, `0.5`, `1.0`, `2.0`. Plot test-body duration / flake rate against interval. A steep curve at
low intervals is the watcher overloading the driver.

### 4. Poll interval — too loose

Inverse problem. A 5-second poll on a sub-second banner means the banner appears and disappears between two poll cycles and is _never seen_. The
watcher exists but produces zero reports.

Audit by adding a known-fast trigger (a banner that flashes for 200ms) and seeing whether each tested interval catches it.

### 5. Cache pathology

`watcher.cache` is a mutable `set[str]`. Two failure shapes:

- **Fingerprint collision** — two distinct signals hash to the same string, second one is silently dropped.
- **Unbounded growth** — a long-running watcher (smoke gate + full campaign) keeps growing the cache, eventually slowing the callback or eating memory
  on the worker.

Audit by dumping `len(watcher.cache)` at `stop()` time. If the count grows linearly with test count and never shrinks, that's the leak.

### 6. report() racing with main-thread screenshots

`report()` calls `take_screenshot` (per the watcher contract). The main thread also takes screenshots on failure (per the Ocarina hooks). Both touch
the same driver and the same screenshot folder. Symptoms:

- Ghost screenshots: a `report()` capture that landed _between_ the test body's last action and the framework's failure capture, blurring the
  timeline.
- File-collision artifacts: two screenshot writes within the same millisecond producing a truncated file.
- A screenshot that shows the page _as the watcher saw it_, not the page that caused the test failure, leading to a misdiagnosis.

Audit by tagging watcher-issued screenshots distinctly (a `[watcher: <name>]` log line right before the call) so the `pick-screenshots` pass can
disambiguate.

### 7. Stop / join boundary

If `stop()` is called but the daemon is in the middle of a slow callback (a `find_element` waiting on an implicit wait), the join may take seconds —
or, if the framework doesn't `join` properly, the daemon outlives the test and starts polling the _next_ test's driver. Cross-test contamination.

Audit by logging `enter_callback` / `exit_callback` at the watcher level and checking whether any `exit_callback` lands after the next test's
`acquire_driver` (per `analyse-fixture-flakiness`).

### 8. Watcher-induced false negatives

A watcher is _expected_ to fire on a known condition (e.g. cookie banner appears). If, in a replay batch, the watcher fires only 7 of 10 times when
the banner appeared all 10, the watcher itself is flaky — usually a combination of §3 (interval too loose) and §1 (driver contention during the
relevant window).

Audit by replay count: same scenario, N replays, count watcher firings. Anything less than 100% on a deterministic trigger is a watcher flake.
