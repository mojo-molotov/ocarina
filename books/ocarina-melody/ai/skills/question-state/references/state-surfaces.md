# The state surfaces (the load-bearing checklist)

### 1. Heroku dyno warm / cold

CURA runs on a Heroku eco dyno that sleeps after inactivity. A cold dyno makes the first request slow; a `--workers 3` run can hit a half-warm dyno
and one worker gets a slow start. Cold-start cascades into false `TimeoutException`s (which auto-retry per `transient_errors`) and into surprise
greens on gap tests (the silent 2nd-POST drop, §A-ENV-1). Same shape on any SUT hosted on a sleep-after-inactivity tier (Fly.io free, Vercel Hobby,
etc.).

Verification:

```bash
# is the instance awake right now?
curl -sf --max-time 30 https://<sut-url>/ -o /dev/null && echo "awake" || echo "cold or down"

# warm it explicitly before a local run
curl -sf --retry 6 --retry-delay 5 --retry-all-errors --max-time 30 https://<sut-url>/ > /dev/null
```

A mature CI workflow usually does this as a "Warm up hosting" step before the run. Local runs don't — flag if the local run was the first hit after a
long pause.

### 2. Demo account history persistence

CURA's `$_SESSION['history']` is server-side, scoped to PHP session. **A logged-in user's history outlives one Python test process** for as long as
the `PHPSESSID` cookie is valid. Across `--workers 3`, three browser workers can simultaneously log in as `John Doe` — and they share the demo
account's recent history if the server stores it per username rather than per session (CURA stores per session, but session lifecycle is what to
question). Same principle applies to any session-cookie-based SUT (JWT in a cookie, opaque session ID, etc.).

Verification: log in via a one-shot probe, navigate to `/history.php`, inspect what's there before the run started:

```python
# <gitignored>/probe_demo_history.py — see `write-a-probe` skill
# log in → driver.get(HISTORY_URL) → print driver.page_source[:2000]
```

If the history is non-empty for tests that assume empty, that's the cause. `rapid_logout_relogin` and `empty_history` in `ocarina-with-ai-example`
both rely on a fresh-login history being empty — CURA's `_f::logout()` does `session_unset()` + `session_destroy()` (documented in the gap inventory),
so a _new_ login starts fresh. But state from a still-live cookie is a different story.

### 3. Leftover local artifacts

Each run writes to `.reports/`, `.ocarina_logs_*`, `.screenshots/`, and creates a `.webdriver_profile_*/` temp dir per chrome driver. Accumulation:

- **`.reports/json/*.json`** — every prior run's JSON results pile up. The most-recent one is the one to read
  (`ls -t .reports/json/*.json | head -1`).
- **`.reports/docx/<run-id>/`** — same, plus the DOCX proofs.
- **`.ocarina_logs_*/`** — one directory per run.
- **`.webdriver_profile_*/`** — Selenium chrome temp profiles. `DriverBuilder` should clean these on `dispose()`, but force-killed runs leave them.
  (On Playwright, the equivalent leftovers are browser contexts and any `--video-dir` / `--trace-dir` artefacts.)

Verification:

```bash
ls -dt .reports/json/* .reports/docx/* .ocarina_logs_* .webdriver_profile_* 2>/dev/null | head -10
du -sh .reports .ocarina_logs_* .webdriver_profile_* 2>/dev/null
```

The runtime CLI flag `--dont-force-delete-tmp-dirs` controls automatic cleanup on Windows (per Ocarina's `create_cli_store.py`). Leftover artifacts
don't usually cause test failures, but they cause **the audit-of-the-audit problem** — you read a JSON from the wrong run and reach the wrong
conclusion. Always pin which run's JSON you're reading.

### 4. Browser profile cleanliness

Chrome should run with the consumer password manager off (e.g. via the project's `create_drivers_pool.py`). If a probe or a local invocation bypasses
the adapter and launches plain Chrome, the post-login breach modal is back and _every_ downstream action looks like the test framework hanging. The
known environmental finding documented in the gap inventory should call out the resolution; the artifact returns the moment the adapter isn't used.

Verification: which path produced this run's chrome? If the user ran `python src/main.py` then it went through the adapter — good. If a one-off probe
was launched, did it mirror the adapter's options? (The `write-a-probe` skill says it must.)

### 5. `--workers 3` concurrent access to the demo account

Three browsers logging in as `John Doe` at the same time. CURA's `_f::login()` compares with `===` and has no rate limit / lockout (per the gap
inventory's security section). So three simultaneous logins are _fine_ on CURA's side — but on the Heroku eco dyno, three simultaneous POSTs can
produce the `--workers 3` shared-dyno rapid-POST flake (§A-ENV-1). Same shape on any SUT with a tight hosting tier.

Verification: was the symptom a `TimeoutException` on a second-in-a-row POST? Did the test that flaked do a rapid second submission (saturation,
history ordering's second booking)? If yes, §A-ENV-1 is the explanation — not a regression.

### 6. Deployed SUT vs source drift

`https://katalon-demo-cura.herokuapp.com/` is what the suite tests. `https://github.com/katalon-studio/katalon-demo-cura` is the source. They can
drift. CSRF is the canonical CURA example (documented in the gap inventory): the GitHub source calls `$antiCSRF->insertHiddenToken()` before the
appointment form's submit; the deployed app does **not** render the hidden input. Reasoning from the source on assertions about the deployed app is
exactly the misdiagnosis trap. Same principle applies to any open-source SUT — verify against the live deployment.

Verification: read the rendered HTML of the deployed page, not the source:

```bash
curl -s 'https://katalon-demo-cura.herokuapp.com/profile.php' | grep -i csrf
```

When source-reading is load-bearing (per `CLAUDE.md` → "Verify SUT behaviour"), confirm against the live deployment too.

### 7. Driver / browser version skew

`chromedriver` must match the installed Chrome major version; `geckodriver` is more forgiving but still has bounds. The CI workflow installs a fresh
chromedriver matched to the runner's `google-chrome-stable`. Locally, a stale chromedriver against an auto-updated Chrome is a classic source of
"tests pass on CI, fail locally" or vice-versa.

Verification:

```bash
google-chrome --version 2>/dev/null || google-chrome-stable --version 2>/dev/null
$(<chromedriver-path>) --version
```

If majors don't match, that's a strong suspect.

### 8. Recently-updated browser or driver

Chrome auto-updates; Firefox auto-updates. A symptom that began _today_ and the browser updated _yesterday_ is a strong correlation. Check the system
update history:

```bash
# macOS
ls -lt "/Applications/Google Chrome.app" 2>/dev/null | head -1
# or the system log; method varies per OS
```

If a browser update lines up with the symptom appearing, run a probe with the _previous_ driver version (kept in a separate path) to confirm.

### 9. Time-bound contention

The Heroku eco dyno is shared globally — anyone hitting CURA at the same time uses the same dyno. If a flake appeared _only_ during a specific window
(e.g. a popular Katalon tutorial drives CURA and a class is following along), the dyno may be under unusual concurrent load that has nothing to do
with this suite. Same shape for any shared-tenancy hosting tier.

Verification: easier to reproduce later or in a quiet window. If reproduction is intermittent and only at certain times, this is a candidate cause.

### 10. An anti-bot page served to the CI

One browser fails at the first step in the CI and passes locally. Look at the failure screenshots: a "verify you are human" page is not the SUT. The
three signals to check and the two sanctioned paths are in `CLAUDE.md` → "When the CI meets an anti-bot check". Never evade the check, and never hide
the job with `continue-on-error`.
