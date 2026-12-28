# Surface the catalogue

```markdown
# Fragmentation audit — <project-name> (<date>)

## Gates

- **Codebase size**: N test files. <Within range | Likely premature, proceed with caution>.
- **DRY policy**: <No DRY | Strict | Balanced | Balanced refining-over-time> — <if provided in this session: quoted | if from CLAUDE.md: cited>.

## Candidates (ranked by repetition × length × cost-of-non-DRY)

### Pre-test fragment candidates

- **`login_as_demo_user`** — login + land-on-home, 4 steps, repeated in <K> scenarios:
  - `<scenario file>:<line>`
  - `<scenario file>:<line>`
  - ... Cost-of-non-DRY: <high — change to login flow requires touching K files | medium | low>. Recommended owner: `src/lib/fragments/login.py`
    (suggested; surface choice for confirmation). Input divergence: <none — all use `DEMO_USERNAME` / `DEMO_PASSWORD` | minor — alternate flows pass
    different waits>.

- ...

### Post-test fragment candidates

- ...

### Inline fragment candidates

- ...

### Cross-position candidates

- (Harder to fragment cleanly. Surface for awareness; the user may prefer to leave these inline.)

## Surfaced repetitions below the policy threshold (informational)

- <repeat shape>: <K occurrences>, below the threshold but worth noting if the codebase grows.

## Out-of-scope candidates

- Smoke scenarios duplicating slices of main scenarios — usually intentional (smoke wants standalone readability). Surface but recommend leaving.

## Cross-references

- Ocarina `TestScenarioFragment` (`<gitignored>/ocarina/.../custom_types/oc_test.py:72`).
- `CLAUDE.md` — DRY policy section (if it exists).
- Related skills: `review-compartmentalisation-leaks` (literals migrated to constants), `extend-coverage` (new tests may exercise the fragment),
  `review-dead-code` (run after fragmentation lands — the original blocks the fragment replaced often turn into orphan helpers).

## Recommended next motions

- For each accepted candidate: a fragmentation PR per candidate (or one PR per group of related candidates). The skill describes the move; the user
  authors it.
- For the policy itself: if the user picked "Balanced refining-over-time", schedule a revisit after the next coverage push.

## Verdict

<one-line: N candidates above the policy threshold, K below, codebase size <within | premature>, policy <stated | needs revisit>>.
```

Print the catalogue.
