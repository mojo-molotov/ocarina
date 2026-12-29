# Report

Use this exact template:

````markdown
# Unverified-transition audit — <target>

## Violation — transitioning `drive_page` with no verify

- <path>:<line> — `<terminal connector>` transitions to <destination>; no `verify_<destination>` follows.

  Current:

  ```python
  <the offending drive_page block, plus the following one if relevant>
  ```

Proposed fix:

```python
<the drive_page with the verify added — or a new drive_page inserted>
```

Why it matters: <one-line — what regression would manifest blindly>

## Maybe — verify follows but on a different POM

- <same shape; explicitly note the mismatch>

## Summary

- Violations: N | Maybes: N
- Verdict: <ship after fixing the N violations | nothing to change | …>
````

Print the report; do not write it to a file unless the user asks.
