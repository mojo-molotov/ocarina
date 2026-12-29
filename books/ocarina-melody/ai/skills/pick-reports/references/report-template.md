# Surface — structured tables

Output:

```markdown
# Reports — `<reports-root>/` (top by mtime)

## Latest run

- DOCX run dir: `<reports-root>/docx/<run-id>/` — mtime <date>
- JSON result: `<reports-root>/json/<uuid>.json` — mtime <date>

## DOCX per-test (top N by mtime under the run dir)

| #   | Modified            | Test                                                         | Path        |
| --- | ------------------- | ------------------------------------------------------------ | ----------- |
| 1   | 2026-05-15 18:42:30 | Logout - Session Cleared (via sidebar link)                  | <full path> |
| 2   | 2026-05-15 18:42:28 | Logout - Server-side session invalidation enforced on reload | <full path> |
| ... | ...                 | ...                                                          | ...         |

## JSON summary

- counts: `{'success': 30, 'fail': 6}` (from the parse — see note in the test-strategy doc: totals are inflated by `--workers` clones; per-test status
  matters, not the total)
- failures:
  - Appointment - Past date booking accepted

  - Appointments - Duplicate booking (same facility, date, program)
  - Appointments - Overlapping appointments (same date, different facilities)
  - Journey - History ordered most-recent date first
  - Logout - Back-button does not restore authenticated history view _(Chrome only; expected per the FRD's known-bugs section)_
  - Logout - Session holds under back-forward stress (3 cycles) _(Chrome only; same)_
```

Always include:

- The **latest DOCX run dir** and the **latest JSON file**, with their mtimes — those are the two things 90% of pickings want.
- A per-test DOCX listing **only when the user asked**, or when investigating one specific test (most users want one DOCX to open, not a dump).
- The JSON parse **summary**, not the raw JSON dump — and per the test-strategy doc's convention (and the `review-suite-stability` skill), do not lead
  with a raw total; the categories are what matter.
