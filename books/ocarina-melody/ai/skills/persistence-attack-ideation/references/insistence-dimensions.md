# The seven insistence dimensions

### 1. Repeated identical attempt

The user attempts the same forbidden action N times in rapid succession.

- **Concrete example**: wrong-password login retried 20 times in 30 seconds. Polite test: 1 attempt, observe rejection. Hardened test: 20 attempts,
  observe whether the Nth one still shows the same rejection, whether any starts succeeding (rate-limit-then-bypass shape), whether the SUT eventually
  locks the account, whether the SUT degrades visibly (slow response, weird UI state).
- **Detection question**: does the SUT enforce a rate-limit? If yes, does it kick in _deterministically_ or only after the dyno wakes up? If no, what
  does the team want to do about it?

### 2. Forced UI interaction with a disabled element

The user issues UI events to elements that _appear_ disabled — disabled by CSS, by `aria-disabled`, by visual greying, by a missing onclick handler.

- **Concrete example**: the "Book Appointment" button might be disabled until all required fields are filled. Polite test waits for it to enable.
  Hardened test: focus the disabled button + press Enter, or click via JavaScript-free pure UI dispatch (Selenium's `.click()` is a real click event;
  whether the page handles it depends on the page's gating logic, not on the visual state).
- **Detection question**: is the disabled state _functional_ (the SUT rejects the submission) or only _visual_ (the click goes through, the form
  submits, the SUT processes a half-filled record)?
- **Note**: in the project's existing dispatcher work, the _random submit dispatchers_ (cross-ref `review-submit-dispatchers`) test different paths to
  confirm. The hardened variant is "what if I pick the path that _shouldn't_ work but the UI doesn't block me from trying?".

### 3. URL-typed direct access (bypassing UI gating)

The user types a URL directly into the address bar, never visiting the page that normally links to it.

- **Concrete example**: type `…/history.php` while logged out. Polite test does this once, observes redirect. Hardened test: type the URL, then press
  Back, then re-type, then refresh, then open in three tabs. Does the redirect hold under all those motions?
- **Detection question**: is there a one-frame window where the protected page renders before the redirect fires? (BFcache investigations like
  `§B-BROWSER-1` already touch this. The hardening lens extends it.)

### 4. Back / forward / refresh insistence

The user uses the browser's history navigation to revisit a state they shouldn't be able to revisit.

- **Concrete example**: logout, then press Back 5 times. Polite test: one Back. Hardened test: 5 Backs, 5 Forwards, 1 Refresh, repeat.
- **Detection question**: does the SUT's auth gate hold through every navigation primitive? (Cross-ref `§B-BROWSER-1` — the BFcache pair finding is
  exactly this shape on one back-press.)

### 5. Multi-tab parallelism

The user opens the same URL or starts the same flow in multiple tabs simultaneously.

- **Concrete example**: open the appointment form in three tabs, fill them with different (or identical) data, submit in rapid succession. Does the
  SUT treat them as three distinct bookings, dedup them, or behave inconsistently?
- **Detection question**: is the SUT's state model per-session or per-request? If per-session, do parallel tabs share state correctly?

### 6. Pre-emptive submission (form filled, gate not yet open)

The user fills a form before the gating condition is met (e.g. session still loading, user just-logged-out but the form is still rendered), and
submits.

- **Concrete example**: open the appointment form, immediately click logout _in another tab_, then submit the form in the original tab. The session is
  dead but the form was filled while it lived.
- **Detection question**: is the submission validated against the _current_ session state, or against the state at form-load?

### 7. Persistent state replay

The user replays a previously-valid action after the conditions for it have changed.

- **Concrete example**: book an appointment, then duplicate the tab (or copy the URL), then re-submit. Or: log in, copy a URL, log out, navigate to
  the copied URL in a new session.
- **Detection question**: does the SUT carry any state in URLs / query params that survives session change?
