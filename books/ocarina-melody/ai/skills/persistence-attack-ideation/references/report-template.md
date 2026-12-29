# Surface the hardening proposals

```markdown
# Persistence-attack hardening — `<SUT>` (<date>)

## Existing tests audited

- `<test name>` — gate `<…>`, dimensions currently exercised: `<list>`.

## Hardening proposals

### `<existing test or new test name>` — dimension §<n>

- **Polite behaviour today**: <one sentence>.
- **Insistence to add**: <concrete action sequence — all UI>.
- **Detection question**: <what new behaviour the hardened test would observe>.
- **Expected SUT response per the FRD**: <quoted | "spec silent — also a spec-gap finding">.
- **Business impact if SUT degrades under insistence**: <one sentence>.
- **Test shape (suggested)**: <encode as new test | extend existing test with parametrisation>.
- **Cross-reference**: `review-spec-gaps §<n>` | `the gap inventory <entry-ref>` | `review-submit-dispatchers` | etc.

## Out-of-scope ideas considered and dropped

- `<idea>`: requires <DevTools manipulation / protocol-level trick / DOM editing>. Dropped per the hard line.

## Cross-references

- Sister skills: `business-logic-vulnerability-ideation`, `incoherence-attack-ideation`.
- Spec-gap follow-ups: most proposals collide with `review-spec-gaps` — the FRD often doesn't define the hardened behaviour.
- Empirical follow-up: `empiricism` to verify the SUT's actual behaviour before encoding any hardened assertion.

## Recommended next motions

- For each proposal: `empiricism` to observe the SUT's current behaviour, then `extend-coverage` to author the hardened test.
- For each spec-gap surfaced by the proposal: bundle into the next `review-spec-gaps` pass.

## Verdict

<one-line: N hardening proposals, K already covered, J spec gaps surfaced, nothing material>.
```

Print the catalogue.
