# Surface candidates

Use this exact template:

```markdown
# Coverage extension — candidates

## 1. Same flow, different parameter

- **Username with trailing whitespace** (P2)
  - Adjacent to: `Login - Empty Credentials`, `Login - Wrong-Case Username (lowercase)`.
  - Realistic? Yes — copy-paste from a credential manager often leaves trailing whitespace.
  - Proposed: another `failed_logins` case `("John Doe ", DEMO_PASSWORD)`.

- <next candidate>

## 2. Same operation, different page

- **Back-button BFcache from appointment page** (P2)
  - Adjacent to: `Logout - Back-button does not restore authenticated history view`.
  - Why it matters: BFcache likely behaves the same on appointment as on history, but that's an assumption — confirming it on a second protected page
    closes the assumption.
  - Proposed: new scenario `post_logout_bfcache_exposure_appointment.py` mirroring the history one, target appointment page.

## 3. Same page, different operation

- <…>

## 4. Dispatcher path uncovered

- <…>

## 5. Documented gap without test

- **No CSRF token on deployed forms** (P3 / informational)
  - Documented in the gap inventory as §G-SEC-1; the spec entry says "not currently tested for".
  - Proposed: an intentional-fail / observation test that opens the form and asserts no `<input type="hidden" name="…csrf…">` is present. **Or** an
    explicit spec note that the gap is intentionally not pinned.

## 6. Edge value at a boundary

- <…>

## Summary

- P2 candidates: N | P3 candidates: M
- Verdict: <N worth raising for review | nothing material >
```

Print the report; do not write any test. Do not create scenario files.
