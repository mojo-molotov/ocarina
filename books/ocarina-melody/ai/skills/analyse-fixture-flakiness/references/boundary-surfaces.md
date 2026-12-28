# The boundary surfaces (where flakes hide)

Eight surfaces, in roughly the order they execute around a test:

### 1. Driver pool acquisition

Ocarina pulls a driver from a pool (`create_drivers_pool.py`). Flake shapes here:

- Pool exhaustion (more concurrent tests than drivers) — symptom: timeout before the first action.
- Stale driver returned (previous test left it in a dirty state) — symptom: first action fails on a page that "shouldn't" exist.
- Driver crashed between tests (Chrome / geckodriver subprocess died) — symptom: first WebDriver call raises `WebDriverException: invalid session id`.

### 2. Browser warm-up

The driver is open but the browser hasn't navigated yet:

- Cold profile vs warm profile (clean Chrome with password-manager off vs profile-reuse).
- Hosting-tier cold-start, e.g. Heroku eco dyno (the _server_ not warm — surfaces as a slow first GET).

### 3. Login fixture / authentication state

The test arrives expecting `DEMO_USERNAME` to be logged in (or expecting _not_ to be):

- Previous test logged out cleanly? Or left a session cookie?
- The login dance itself flaked (the `§A-ENV-2` password-modal symptom is exactly this).
- A redirect didn't complete — the test "is logged in" but lands on the wrong page.

### 4. Base URL / starting page

The test assumes the browser is at `LOGIN_URL` / `HOME_URL` / wherever. Flake shape:

- Previous test left the browser elsewhere; setup forgot to navigate.
- The fixture navigated but Chrome's BFcache served a stale snapshot (§B-BROWSER-1 shape).

### 5. Test body executes — out of scope here, see `analyse-flakiness`.

### 6. Teardown — post-action cleanup

- Did logout actually fire?
- Did the test leave state in a shared backend (a record, an artifact)? Leaked state contaminates downstream history-like tests.
- Did the test set cookies that the next test will mis-interpret?
- Did the screenshot-on-failure step itself fail silently and lose evidence?

### 7. Driver release back to the pool

- Did the driver close cleanly? Or is it returned in a half-broken state?
- Did the worker correctly mark the slot free?
- Did the driver leak processes (orphan chromedriver / geckodriver)?

### 8. Worker idle → next acquisition

Between two tests on the same worker, what's the state? An "empty" gap is the easiest place for a bug to hide — there's no test running, so there's no
log line to surface it.
