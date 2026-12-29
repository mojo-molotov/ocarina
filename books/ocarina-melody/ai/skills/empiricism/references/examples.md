# Worked example

From a real session in <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>: the user wanted a test for the
empty-state history page. The empirical loop:

1. **Proposition**: _"On a fresh login with no bookings, the history page shows an empty-state message and a 'Go to Homepage' button."_
2. **Assumptions**:
   - History page reachable on fresh login (no redirect).
   - Contains a `#history` landmark.
   - Empty-state text exists with specific wording.
   - Button exists with specific label and href.
3. **Verification path** — start with the SUT source for the redirect logic (cheapest, here it was PHP), then a quick live HTML inspection for the
   rendered strings.
4. **Empirical answers** — `history.php` → renders `views/page_history.php` directly when `is_user_logged_in()` (no redirect for the authenticated
   case); the empty-state text is literally `No appointment.`; the button text is `Go to Homepage` and routes via `./`.
5. **Test written against the verified answers** — `verify_history_is_empty()` matches `//*[normalize-space()='No appointment.']`;
   `click_go_to_homepage()` matches `//a[normalize-space()='Go to Homepage']`. No assumption invented; each locator traces to an observation.

The earlier draft of the test had _guessed_ the text would be `Your history is empty.` That was the assumption-driven path. The probe corrected it;
the empirical text went into the locator.
