# Adjacency dimensions (the load-bearing dataset)

### 1. Same flow, different parameter

For each existing test that varies an input parameter (e.g. in <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>: `failed_logins` cases,
`booking_cases`, `logout_cases`, the visit-date offset, the comment string), list the _sibling values_ in the same dimension that no test covers.
Filter by "would a real user plausibly produce this value?" — per `CLAUDE.md` → "Functional testing simulates a real human". Drop exotic/synthetic
values.

Examples of dimensions worth walking (illustrated from <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>):

- **Username casing / whitespace** — covered: invalid, empty, lowercase, uppercase. Uncovered (and a real user could plausibly do these):
  leading/trailing whitespace, mixed case like `John doe`, doubled space inside (`"John  Doe"`).
- **Submit payload variations** — covered: 3 facility×program triples. Uncovered: empty `comment`, very long `comment` (paste from clipboard),
  facility/program pair never combined in the dataset.
- **Date boundaries** — covered: in_days(7), in_days(14), in_days(21), in_days(45), in_days(60), in_days(90+n), in_days(-1). Uncovered boundaries that
  a real user could pick: today (in_days(0)), one year out (in_days(365)), February 29 in a leap year, etc.

### 2. Same operation, different page

For each test exercising a _page-class_ operation (back-button, sidebar nav, logout, unauthenticated access, etc.), list the sibling pages where the
same operation is possible but no test runs it.

- **Back-button BFcache** — covered: history. Uncovered: appointment (after a successful booking → logout → back), profile.
- **Unauthenticated access** — covered: history, appointment, profile. Uncovered: any other auth-gated URL (the direct path vs a fragment form;
  variants without a hash router).
- **Sidebar nav (authenticated)** — covered: Home, History, Profile, Logout. The Login link is logged-out only and covered separately. **Done — flag
  none.**
- **Logout mid-flow** — covered: logout from a clean authenticated state. Uncovered: logout while a form is partially filled (appointment form
  mid-fill). Realistic? — borderline; surface as low priority.

### 3. Same page, different operation

For each page POM, list every public method (the page's exposed operations) and check whether a test exercises each one. Methods declared and never
called from a scenario are dead surface (already caught by the "no dead connectors" rule — `review-dead-code` audits this end-to-end); methods called
only as setup, never as the subject of a test, are coverage gaps.

Concrete examples from <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>:

- For `HistoryPage`: `verify_booking_in_history` exists. Covered by `book_and_verify_history`? `verify_date_order_in_history` exists. Covered by
  `history_ordering`. `verify_is_empty` covered by `empty_history`. Etc.
- For `AppointmentPage`: `verify_blocked_by_missing_date` covered by `missing_visit_date_validation`. `press_enter_on_visit_date` covered by
  `enter_on_visit_date_no_submit`. Etc.

### 4. Dispatcher path uncovered by any test

In the worked example (<https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>): `LoginPage._submit_dispatchers` has four paths
(`click_login_button`, `enter_on_username_field`, `enter_on_password_field`, `enter_on_focused_login_button`); `AppointmentPage._submit_dispatchers`
has two. Across `--workers N` cloning and cycle repetition, the random choice covers them probabilistically, not deterministically. Surface dispatcher
paths that haven't been deterministically pinned by at least one test in CI history (or by a deterministic-path opt-in if the user wants such a
thing).

Caveat: this dimension is intentionally probabilistic — the project's design says exhaustive coverage isn't worth it. Flag as `priority: P3`
informational unless a specific path has reason to be deterministically exercised (e.g. a known regression on that path).

### 5. Documented gap with no intentional-fail test

The FRD's known-bugs section (and the gap inventory) enumerate known SUT defects. Each one _should_ have an intentional-fail test pinning it.
Cross-check entry by entry — illustrated against <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>:

- Missing server-side date check: no test, on purpose. A user cannot send an empty date, so the gap is documented from the source. ✓
- Past-date booking: covered. ✓
- Duplicate booking + same-day overlapping: covered. ✓
- History sort order: covered. ✓
- Profile placeholder (no editable fields): covered by `view_profile.verify_profile_has_no_form_fields`. ✓
- No CSRF token: **documented but not asserted by a test** (per the entry's status — "not currently tested for"). Candidate to surface, _unless_ the
  strategy intentionally scopes it out.
- BFcache: covered by the two post_logout tests. ✓

A documented gap intentionally without a test (behaviour the project doesn't want to assert on) should be marked as such in the spec entry; surface as
a low-priority candidate to either pin or to explicitly mark as out-of-scope in the spec.

### 6. Edge value at an input boundary

For each text-input field accepted by a form (username, password, comment, visit_date), list the standard boundaries:

- Empty (often already covered).
- Single character.
- Very long (paste-from-clipboard scale — 1 KB, 10 KB).
- Leading / trailing whitespace.
- Unicode / non-ASCII (accented characters, emoji, RTL marks).
- Special characters that _aren't_ injection payloads — apostrophe in a name (`O'Brien`), hyphen (`Mary-Jane`), etc.

**Hard filter:** drop anything that resembles an injection payload, security-attack input, or anti-feature probe. See `CLAUDE.md` → "Security testing
is functional and static — never active". If a candidate edge value looks like `' OR 1=1 --`, `<script>alert(1)</script>`, `../../../etc/passwd`, or
any other attack-shape, **do not surface it.** This skill is for functional gaps, not for injection ideas.
