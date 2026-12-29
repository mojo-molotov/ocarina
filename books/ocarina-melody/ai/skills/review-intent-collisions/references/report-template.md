# Report

Use this exact template:

```markdown
# Intent-collision audit — <target>

## High — pass-everywhere test collision-fragile to a gap fix

- <path>:<line> — `<test name>` collides with `<gap test name>` (gap-inventory or spec-doc reference).
  - Perimeter: <one-line — what the gap asserts the SUT should reject>.
  - Reliance: <where this test sits inside that perimeter — concrete inputs / state>.
  - Post-fix outcome: <how the test would break — "second booking would now be rejected; the verify_booking_confirmed act would fail">.
  - Defensive rewrite: <concrete change — vary the date / facility / programme; assert by date match not by index; …>.

## Maybe — judgment call

- <same shape; explicitly call out the borderline>

## Summary

- High: N | Maybe: N
- Verdict: <ship after defensive rewrites of N tests | nothing to change | …>
```

Print the report; do not write it to a file unless the user asks.
