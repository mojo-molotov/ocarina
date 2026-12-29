# Surface — produce the question list

Sample (illustrated against <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>):

```markdown
# Spec-clarity review — <spec-doc title> (+ strategy cross-check)

## Open questions

### Authentication

- **REQ-AUTH-1 — username whitespace handling.** The spec covers case sensitivity (lowercase/uppercase rejected). Whitespace (leading, trailing,
  doubled-internal) isn't specified — copy-paste from a password manager often leaves trailing whitespace. _Is whitespace treated as the empty case,
  as a separate rejection, or as significant content (stripped or not)?_

- **REQ-AUTH-1 — error display details.** The "Login failed!" message is named, but the spec doesn't say whether it's inline, toast, or page-redirect;
  nor whether the username field retains its value across the rejection. _Where on the page does the error appear, and is the username preserved?_

### Appointment booking

- **REQ-APPT-2 — visit-date boundary.** The date is required; the upper / lower bound isn't defined. The past-date gap notes that past dates are
  currently accepted, which suggests the **intended** lower bound is "today or later", but the spec doesn't state it directly. _What is the intended
  minimum and maximum visit date?_

- **REQ-APPT-3 — date format on paste.** The form table shows `dd/mm/yyyy`. _If a user pastes `2026-05-15` (ISO-format), does the datepicker accept,
  reject silently, or surface an error? Is the format an intended-strict contract or a display convention?_

### History

- (nothing open — the REQ-HIST-\* set covers the states well; the history-order gap is documented)

### Profile

- **REQ-PROF-1 — content of the empty profile.** The profile-placeholder gap entry says the profile is a placeholder with no editable fields. _Is the
  placeholder intentional and stable (a documented empty surface), or a known incomplete feature that the FRD should call out as "not yet built"?_

### Cross-feature

- **Session-expiry mid-form.** REQ-AUTH-2 covers session management; REQ-APPT-3 covers the appointment form. _If the session expires while the user is
  filling the appointment form, what's the expected experience — silent redirect on submit, mid-form warning, preservation of inputs?_

## Closed (asked, resolved by cross-reference)

- (optional — questions that came up but answered themselves on cross-check; useful to show the audit walked them)

## Summary

- Open questions: N
- Covered by other docs: M (strategy / gaps cross-references resolved them)
- Verdict: <N questions worth raising with the spec owner | nothing material to clarify>
```

Print the question list. Do not write it to a file unless the user asks.
