# Categories of question to walk

### 1. Edge-case behaviour

For each requirement that describes a flow, ask:

- What happens at the boundary inputs (empty, minimum, maximum, special characters within the user's plausible set)?
- What happens when the user does an action _out of order_ (skips a step, repeats a step)?
- What happens at the boundary of permissions (just-authenticated, just-logged-out, session-about-to-expire)?

Example question (illustrated against <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>): _"REQ-AUTH-1 covers login
with valid and invalid credentials. What happens when the username contains trailing whitespace? Is that a separate rejection path or treated as the
empty case?"_

### 2. Boundary definitions

For each business rule that has a numeric or categorical boundary, ask whether the boundary is _defined_:

- A date validation: how far in the future is "future"? Is today valid?
- A textual field: is there a minimum / maximum length? An allowed character set?
- A count: how many of X are allowed?

Example question: _"REQ-APPT-2 (worked example) says a visit date is required. The boundary isn't defined: is today a valid visit date, or is the
minimum tomorrow? Is there a maximum (a year out, a decade)?"_

### 3. Failure behaviour

For each happy-path requirement, ask what the spec says happens when the path fails:

- What error message does the user see? In which language? At which precision?
- Does the form re-display with the inputs preserved, or cleared?
- Does the failure log on the server side? Visibly to the user?
- Is the failure recoverable in the same session, or does it require a re-login?

Example question: _"REQ-APPT-3 (worked example: booking) describes the success path. If the submission fails, is the user shown a specific error,
returned to the form with values preserved, or sent elsewhere?"_

### 4. Visual / UX feedback

For each interaction, ask whether the _user-visible_ feedback is specified:

- Loading states (spinner? disabled button? text change?).
- Confirmation states (toast? page change? inline message?).
- Empty states (e.g. in the worked example, already covered by REQ-HIST-4).
- Hover, focus, error styling.

Example question (worked example): _"REQ-AUTH-1 says 'Login failed!' is displayed on bad credentials. Is the error displayed inline, as a toast, on a
redirect? Is the username preserved in the form after the failure?"_

### 5. State coverage

For each page, ask whether the spec covers every state the user can land in:

- Logged in / logged out.
- Empty / populated.
- After a failed action.
- During / after a redirect.
- After back-button navigation.
- After tab close and reopen.

Example question (worked example): _"REQ-HIST-3 says history renders most-recent-first. Does the spec define what history shows immediately after a
fresh login (no bookings yet, before any session activity)?"_ (For this worked example: yes — REQ-HIST-4. Don't flag.)

### 6. Data validation rules

For each input field, ask:

- Is the validation client-side, server-side, or both?
- What does the server do with malformed input?
- Are there input-type constraints (a date input vs. a free-text field)?

Example question (worked example): _"REQ-APPT-2 names `visit_date` as required. The validation strategy (client-side only? server-side? both?) isn't
stated. The corresponding gap entry tells us empirically that server-side validation is missing — should the spec define what the server **should**
do, even if the gap inventory reports the SUT doesn't?"_

### 7. Cross-feature interactions

For each requirement that mentions another feature, ask whether the interaction is specified:

- Logout while a form is partially filled — is the form data lost? Confirmation prompt?
- Two browser tabs both logged in as the same user — supported? Undefined?
- The same operation on different pages where it's reachable.

Example question (worked example): _"REQ-AUTH-2 (session management) and REQ-APPT-3 (booking) both exist; how should the system behave if the session
expires mid-form-fill? Is this defined, or does it fall back to whatever the framework does?"_

### 8. Ambiguous wording

For each requirement, ask whether each word that _could_ be interpreted multiple ways is anchored:

- "The system validates the input" — validates how, against what?
- "The user can log in" — only the demo user, or any user?
- "The page displays the appointment" — which fields? In which order?

Example question (worked example): _"REQ-AUTH-1 says authentication is 'case-sensitive'. The spec confirms this for the username and password. Is
whitespace sensitivity also defined? (The coverage table tests `lowercase` and `uppercase` cases; whitespace doesn't appear.)"_

### 9. Inferred-from-app, not-documented

When the FRD describes a behaviour that the test suite clearly relies on but the spec doesn't _state_ (you have to read the codebase or run the app to
know), ask whether that behaviour should be in the spec:

- Inferred element IDs (when the FRD documents these well, less of a gap; flag only when they're inferred from the code).
- Inferred order of operations.
- Inferred default values.

Example question (worked example): _"The visit-date input uses `dd/mm/yyyy` per the form-table section. Is the date format defined as a requirement,
or inferred from the input? If a user pastes `2026-05-15`, what does the system do?"_
