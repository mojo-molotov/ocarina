# Surface the catalogue

```markdown
# POM-retry candidates — <project-name> (<date>)

## Candidates

### `<page>.<method>` at `<file>:<line>`

- **Flake signature**: <one-sentence description with empirical evidence — log line counts, exception classes>.
- **Five-question checklist**: same op same inputs ✓ | observable transient ✓ | retry succeeds ✓ | not env artifact ✓ | not waitable ✓.
- **Currently absorbing layer**: <test-life budget masks it / no current absorption>.
- **Cross-reference**: `the gap inventory <entry-ref>` if matches | new flake to file.
- **Proposed retry shape**: new wrapper method `<page>.<method>_with_retries(...)` beside the base method; `retries: int` validated positive; success
  condition `<the observable that ends the loop>`; base-method idempotency `<what the base method must clear each call>`; wrapper re-arming
  `<extra step between attempts, if any — e.g. a network-error retry-button click>`.
- **Two-test split**:
  - First-try variant: `<test name (first-try)>` — calls the base method directly, intentional fail, file in the test-strategy doc, log in the gap
    inventory under a new entry-ref.
  - With-retries variant: `<test name (with-retries)>` — calls `<method>_with_retries(retries=<N>)`, expected pass, file in the test-strategy doc as
    `Pass everywhere` (or per the policy).
- **Closure trigger**: when SUT is fixed, the first-try variant starts passing → merge the split (or keep both as regression guards, user's call).

## Not POM-retry candidates (cross-reference)

- `<method>`: flake is `§A-ENV-1` rapid-POST contention — environmental, not POM-fixable.
- `<method>`: flake is solved by adding a wait condition; no retry loop needed.
- `<method>`: test-life budget already absorbs cleanly — no new layer needed.

## Cross-references

- `src/lib/errors.py` (transient classification — the existing retry layer).
- Ocarina test-life budget — the wrap-the-whole-test layer.
- `the gap inventory (environmental section)` — environment artifacts (rule out before recommending POM retries).
- Sister skills: `analyse-flakiness` (transient classifier widening), `analyse-fixture-flakiness` (boundary instrumentation),
  `understand-sut-constraints` (when the flake is a SUT bound).

## Recommended next motions

- For each candidate: a refactor PR per POM method (or one PR per page if changes are tightly coupled). The skill describes the move; the user authors
  the implementation and the two-test split.
- For each "not POM-retry" cross-reference: the linked motion (env fix / wait addition / no change).
- For each two-test split: update the test-strategy doc categories and the gap inventory entries via `update-frd-and-tests`.

## Verdict

<one-line: N candidates worth POM retries with two-test split, K cross-referenced elsewhere, nothing material>.
```

Print the catalogue.
