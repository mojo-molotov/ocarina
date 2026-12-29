# CURA — Identified Gaps

A high-signal index of gaps found in the CURA Healthcare Service application during this test campaign. Each entry pairs the **observable symptom**
(what a black-box test can see) with the **source-code evidence** (the line(s) in the deployed PHP that explain it). The intent is that a reviewer
arriving fresh can confirm any claim in under a minute via
`gh api repos/katalon-studio/katalon-demo-cura/contents/<file>.php --jq '.content' | base64 -d`.

Mapping to other docs:

- `CURA_FRD.md` §9 contains the user-facing functional version of each gap (impact, recommendation, test reference).
- `CURA_TEST_STRATEGY.md` §5 + §8 contain the test classification (intentional fail / unhappy path / edge case).
- This file is the **technical inventory**: what is broken in the PHP, where, and how that surfaces in the browser.

---

## Security gaps

### G-SEC-1 — No CSRF token on deployed forms

- **Where:** `views/page_login.php` (login form), `views/page_appointment.php` (appointment form) on `https://katalon-demo-cura.herokuapp.com/`.
- **Github source vs deployment:** `page_appointment.php` in the github repo calls `$antiCSRF->insertHiddenToken()` before the submit button. The
  **deployed** Heroku app does not render a hidden token input — verified by reading the live `<form>` HTML; the only fields are
  `facility / hospital_readmission / programs / visit_date / comment`. Reproduce by driving a Selenium browser through login → appointment and reading
  `document.querySelector('form').outerHTML`.
- **Authentication side:** `authenticate.php` performs no CSRF validation on login either — it directly calls
  `_f::login(_f::post("username"), _f::post("password"))` without consulting `$antiCSRF`.
- **Bonus bug:** Even if the form _did_ include a token, `appointment.php` checks `$antiCSRF->isValidRequest()` where `$antiCSRF` is never defined in
  that file (`security.php`'s class isn't instantiated there). The expression evaluates against an undefined variable; the check is no-op.
- **Impact:** Cross-origin POSTs to `appointment.php` and `authenticate.php` with the right field names succeed unconditionally for the demo account.
- **FRD ref:** §9.9.

### G-SEC-2 — `_f::logout()` does not expire the session cookie

- **Where:** `functions.php` — `public function logout() { session_unset(); $this->antiCSRF->unsetToken(); return session_destroy(); }`.
- **Symptom:** After hitting `authenticate.php?logout`, the browser's `PHPSESSID` cookie is still present with the same value. The session data is
  gone server-side, but the cookie remains until the user closes the browser or the server overwrites it on the next request.
- **Why it matters:** Combined with G-SEC-1 (no CSRF) and a fixation attack, a malicious page that can predict or set `PHPSESSID` before the user logs
  in could ride the resulting authenticated session. Heroku's randomness mitigates the practical risk; the implementation is still wrong.
- **Recommendation:** Call `setcookie(session_name(), '', time() - 42000, '/')` before `session_destroy()`.

### G-SEC-3 — Case-sensitive equality but no rate-limit, no lockout, no CAPTCHA

- **Where:** `_f::login()` in `functions.php` — `if ($user === USERNAME && $password === PASSWORD) { ... }`.
- **Symptom:** Login compares with `===`. Failed attempts log an error to the session but place no throttle on subsequent attempts; a script can
  brute-force at full request rate. Out of scope to exploit on a demo app; documented because the implementation has no defensive depth.

---

## Data-integrity gaps

### G-DATA-1 — No server-side visit-date validation

- **Where:** `appointment.php` performs a key check
  (`array_diff_key($_POST, array("facility" => "", "hospital_readmission" => "", "programs" => "", "visit_date" => "", "comment" => ""))`) but never
  validates the _value_ of `visit_date`.
- **Symptom:** Submitting yesterday's date produces a confirmation. An empty date would too, by reading the code above: the browser's `required`
  attribute is the only guard. The booking is appended to history with whatever string the client sent.
- **Tests:** `Appointment - Past date booking accepted` (FRD §9.7). The empty date has no test: a user cannot send it, and this suite does not modify
  the page to get there (FRD §9.1).
- **FRD ref:** §9.1, §9.7.

### G-DATA-2 — No uniqueness or conflict check on bookings

- **Where:** `appointment.php` — `array_push($_SESSION['history'], $_POST);`. Unconditional append.
- **Symptom:** Two identical bookings (same facility, date, programme) both succeed and both appear in history. Two same-day bookings at different
  facilities both succeed.
- **Tests:** `Appointments - Duplicate booking`, `Appointments - Overlapping appointments` (both FRD §9.6).
- **FRD ref:** §9.6.

---

## Spec / behaviour gaps

### G-SPEC-1 — History sort order: submission order, not date order

- **Where:** `views/page_history.php` — `foreach ($_SESSION['history'] as $appointment)`. No sort step exists anywhere; `appointment.php` appends with
  `array_push`.
- **Spec violated:** REQ-HIST-3 ("most recent calendar date first").
- **Symptom:** Bookings appear in submission order, regardless of `visit_date`. A booking for next year submitted today and a booking for tomorrow
  submitted later will render with the next-year card _above_ the tomorrow card.
- **Test:** `Journey - History ordered most-recent date first` (FRD §9.8).
- **FRD ref:** §9.8.

### G-SPEC-2 — Profile page is a placeholder

- **Where:** `views/page_profile.php` renders the `#profile` section but contains no editable fields, no form, no API endpoint.
- **Symptom:** Logged-in users see "Profile" in the nav, navigate, and find nothing actionable.
- **FRD ref:** §9.2.

### G-SPEC-3 — Unauthenticated access redirects to `/`, not to login

- **Where:** `appointment.php` and `history.php` both redirect to `SITE_URL` (homepage) when the session check fails, rather than to
  `profile.php#login`.
- **Symptom:** A user who deep-links to `/appointment.php` or `/history.php` while logged out lands on the marketing homepage and has to click "Make
  Appointment" again to reach the login form.
- **FRD ref:** §9.3.

---

## Browser-behaviour findings (not CURA gaps, but real and matrix-visible)

### B-BROWSER-1 — Chrome restores `no-store` authenticated pages from the back-forward cache

- **Symptom:** After logout, pressing the browser back button to a previously-visited authenticated page (`history.php`) leaves that page's
  authenticated view on screen in Chrome — URL stays on `history.php`, the server is never contacted. Firefox does not: it re-requests the page, the
  server sees no session and 302-redirects to the homepage.
- **Not a CURA gap:** `history.php` _does_ send `Cache-Control: no-store, no-cache, must-revalidate`, `Pragma: no-cache`, and a past `Expires` (PHP's
  `session_start()` emits these — confirmed by a logged-out `GET`). CURA's server-side session invalidation is also correct. Chrome's back-forward
  cache restores the page from a local snapshot _anyway_ — modern Chrome admits even `no-store` pages to BFcache under some conditions. The exposure
  is browser-side, not a server defect.
- **Confirmation recipe (back-then-reload):** after `back()` lands on `history.php`, `refresh()` it — Chrome then redirects to the homepage. `back()`
  stayed put **and** `reload()` redirects = BFcache hit. Verified deterministically (4/4). This is the standard way to tell a BFcache restore apart
  from a genuine server allow — see `CLAUDE.md` "Confirming a back-forward-cache exposure".
- **Impact:** the stale snapshot reflects whatever the authenticated page showed when it was navigated away from. With the empty demo account it is
  just the empty history shell; an account with bookings would have them redisplayed post-logout. Server-side the session is dead — any fresh request
  redirects — but the cached view lingers until the tab is reused.
- **Recommendation for CURA:** send `Clear-Site-Data: "cache", "cookies"` on the logout response so the snapshot is evicted regardless of the
  browser's back-forward-cache policy.
- **Tests:** `Logout - Back-button does not restore authenticated history view` (single back-press) and
  `Logout - Session holds under back-forward stress (3 cycles)` (the same under repeated back/forward churn) — both RED on Chrome, GREEN on Firefox,
  the matrix signal. `Logout - Server-side session invalidation enforced on reload` is GREEN on both — proves the server is correct.
- **FRD ref:** §9.11.

---

## Test-environment artifacts (not CURA gaps, but worth flagging)

### A-ENV-1 — Rapid-POST drop under `--workers 3` against the shared dyno

- **Symptom:** Under `--workers 3`, a **rapid second-in-a-row POST** from one of the three parallel workers intermittently fails to redirect within 10
  s. Seen on appointment POSTs (`Saturation booking 2 not confirmed`, `Journey - History ordered second booking not confirmed`).
- **Matrix-wide, not browser-specific:** the trigger is three browser instances hammering one Heroku eco dyno, not any one browser. Observed
  reproducing on chrome in this campaign's runs; firefox stayed clean in the same runs, but firefox is exposed to the identical contention — it has
  not been shown to be immune, only not-yet-observed-failing.
- **Not a CSRF issue:** per G-SEC-1, the deployed forms have no token.
- **Not a SUT bug at single-worker:** solo (one worker) books two consecutive appointments cleanly in ~200–600 ms each.
- **Cause:** Heroku eco-dyno concurrency limit hit by near-simultaneous POSTs from parallel workers.
- **Handling:** `TimeoutException ⊆ WebDriverException` is in `transient_errors`, so a single occurrence auto-retries. A failure that survives all
  retries is this artifact at full contention, not a regression.
- **Affected tests:** `Appointments - Saturation`, `Journey - History ordered most-recent date first`. Can also cause false-negatives against the
  duplicate/overlapping gap tests (a silent 2nd-submit drop is misread as CURA-rejection).
- **FRD ref:** §9.10.

### A-ENV-2 — Chrome password-breach modal swallows all input after login (resolved)

- **Symptom (historical):** On chrome only, a test that logged in and then did _anything_ — click, `send_keys`, even `Keys.ENTER` on a focused submit
  button — saw the input silently do nothing. `rapid-logout-relogin` died at cycle 1's `verify_login_success`; the Enter-on-button submission path was
  wrongly declared "unreliable" and removed from the dispatchers (see `CLAUDE.md` "Form submission paths").
- **Cause:** the demo password `ThisIsNotAPassword` is a publicly-leaked credential, so Chrome's password manager raised a native breach-detection
  modal on every successful login. The modal is browser chrome — invisible to `elementFromPoint`, doesn't block JS — but it captures every real input
  event (synthetic clicks, trusted CDP clicks, and keypresses alike). Raw HTTP and JS `form.submit()` were unaffected; that asymmetry is what
  identified it.
- **Not §A-ENV-1:** this is a chrome-specific browser feature, not shared-dyno contention. It was misdiagnosed as A-ENV-1 contention until a probe
  isolated it.
- **Resolution:** `src/lib/ext/ocarina/adapters/selenium/create_drivers_pool.py` builds chrome with the consumer password manager off
  (`credentials_enable_service`, `profile.password_manager_enabled`, `profile.password_manager_leak_detection` all `False`, plus
  `--disable-features=PasswordLeakDetection`). With the modal gone, `rapid-logout-relogin` passes at `--workers 3` on chrome, and the Enter-on-button
  dispatcher was restored on `LoginPage` and `AppointmentPage`.
- **Why it stays documented:** the entry preserves _why_ the chrome driver adapter exists — delete the adapter and this artifact returns.

---

## How to verify a gap claim

1. Read the relevant PHP file in seconds: `gh api repos/katalon-studio/katalon-demo-cura/contents/<file>.php --jq '.content' | base64 -d`.
2. For form / page state, write a throwaway probe in a gitignored directory (see `CLAUDE.md` "Throwaway probes — when source-reading and the suite
   don't agree") — drive Selenium through the suspect flow against `https://katalon-demo-cura.herokuapp.com/` and dump
   `document.querySelector('form').outerHTML`, hidden inputs, current URL, cookies. Delete the probe once the answer lands here.
3. For session/cookie behaviour, inspect with `driver.get_cookies()` after each navigation step.

Reading the PHP is allowed and encouraged for gap discovery (see `CLAUDE.md` "When SUT behaviour is load-bearing, verify it — don't theorise" and
"Inspect the SUT for security / spec gaps"). It is _not_ a routine debugging step for flaky tests — that distinction is in `CLAUDE.md`.
