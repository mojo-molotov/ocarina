# Surface the appropriateness catalogue

Use a _benevolent_ tone throughout, like `review-spec-gaps`:

```markdown
# Permission-appropriateness audit — `<SUT>` (<date>)

## Access surface scanned

- Matrix source: `<file path>` | "no explicit matrix — derived from FRD / scenarios / source".
- Roles identified: <list>.
- Resources identified: <list>.

## Open appropriateness questions

### Role-pair parity

- **`<role A>` and `<role B>` both have `<level>` on `<resource>`.** The two roles exist as distinct; the matrix doesn't say whether their parity here
  is deliberate. _Is the parity intentional?_

### Cross-context overlap

- **`<role A>` (`<business context A>`) and `<role B>` (`<business context B>`) both touch `<resource>`.** The shared access is enforced per the spec.
  _Is this overlap a deliberate cross-cutting choice?_

### Seniority asymmetry

- ... (one block per finding, same shape)

### Read-all vs read-own

- ...

### Write where read suffices

- ...

### Implicit roles

- **The test `<test name>` exercises a role named `<implicit role>`, but `<implicit role>` is not in the matrix.** _Should it be?_ (Also a
  `review-spec-gaps` candidate.)

### Resource granularity

- **The matrix treats `<resource>` as a single row. In practice the resource bundles `<sub-A>`, `<sub-B>`, `<sub-C>`.** _Should the rows split?_

## Closed (asked, resolved by cross-reference)

- ... (optional — questions that came up but resolved against existing docs)

## Cross-references

- `review-spec-gaps §<n>` — adjacent spec-clarity findings.
- `the gap inventory <entry-refs>`.
- Sibling skills (`business-logic-vulnerability-ideation`, `incoherence-attack-ideation`, `persistence-attack-ideation`).

## Recommended next motions

- For each question: **specify** (extend the FRD / matrix with the team's deliberate answer) | **adjust** (change the access level, then
  `extend-coverage` to add tests that observe the new boundary) | **defer** (record pending stakeholder input).
- For implicit-role findings: bundle into the next `review-spec-gaps` pass.

## Verdict

<one-line: N appropriateness questions, K resolved by cross-reference, J implicit-role findings, nothing material>.
```

Print the catalogue.
