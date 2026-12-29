# Surface the classified incident list

Use this exact template:

```markdown
# Report review — `<run id>` (<timestamp>)

## Run shape

- Browsers: <list>.
- Workers: <count>.
- Smoke gate: <PASS | FAIL — list which smoke test(s) failed>.

## Headline (with classification — NOT raw counts)

- Test-body FAILs needing investigation: <N>
- Setup FAILs (real preconditions broken): <N>
- Teardown FAILs (test passed body, but cleanup broke): <N>
- Setup-error SKIPs (forced skip, treat as Setup FAIL): <N>
- Smoke-gate SKIPs (expected — smoke cut the main campaigns): <N>
- Static SKIPs (intentional, `skipped=True`): <N>
- Cycle-policy SKIPs (expected for this run shape): <N>

Raw JSON totals would say "<X> failures, <Y> skipped"; the real reading is above.

## Test-body FAILs

### `<test name>` on `<browser>`

- Exception: `<class>` at `<scenario/POM file>:<line>` (log: line `<N>` in `<log file>`).
- Lives used: <1 | all> of <N>.
- Screenshot burst: `<file>`, `<file>` (in `<gitignored>/screenshots/`).
- Cross-reference: matches `the gap inventory <entry-ref>` | new candidate.
- Diagnostic next step: <re-run in isolation | `write-a-probe` to isolate | `analyse-flakiness` on the transient classification | already-explained,
  no action>.

(One block per FAIL.)

## Setup FAILs (and Setup-error SKIPs — read together)

### `<test name>` on `<browser>` (encoded as <FAIL | SKIP> in JSON)

- Setup step that raised: `<step>` at `<file>:<line>`.
- Exception: `<class>`.
- Screenshot burst: <if any — setup screenshots may not exist>.
- Cross-reference: <…>.
- Diagnostic next step: <`analyse-fixture-flakiness` is the matching motion | already-explained>.

## Teardown FAILs

### `<test name>` on `<browser>`

- Body status: <PASSED | FAILED for separate reason — note both>.
- Teardown step that raised: <…>.
- Risk of cross-test contamination: <high | low — based on whether logout / cookie clear ran>.
- Diagnostic next step: <`analyse-fixture-flakiness`>.

## Smoke-gate SKIPs

- Smoke test(s) that triggered the gate: `<test names>` — see Test-body FAILs section above.
- Main campaigns cut: <list> (<N> tests).
- **Reading**: these are expected, not failures. The investigation is the smoke FAIL above.

## Static SKIPs

- `<test name>` — authored `skipped=True` in `<file>:<line>`. Reason: <if commented; otherwise "no comment">.

## Cycle-policy SKIPs

- <test names> — filtered by <tag / partition / policy>.

## Unclassified

- (Any incident the procedure couldn't classify. Manual triage needed.)

## Cross-references

- the gap inventory <entry-refs>.
- Diagnostic skills suggested: <`analyse-flakiness`, `analyse-fixture-flakiness`, `analyse-screenshot-flakiness`, `write-a-probe`>.

## Verdict

<one-line: this run looks healthy / N defect candidates worth a probe / smoke is broken and that's the only signal / nothing material>.
```

Print the list. Don't write to a file unless the user asks.
