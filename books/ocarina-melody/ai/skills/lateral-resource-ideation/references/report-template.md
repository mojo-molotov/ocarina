# Surface the catalogue

```markdown
# Lateral-resource catalogue — `<SUT>` (<date>)

## URL surface

- `<url constant or path>` — IDs: `<numeric | slug | UUID | date | none>`. Query: `<list params | none>`. Fragment: `<used | not used>`.
- ...

## Encodable scenarios

### Sequential ID enumeration

- **`<url>` ID ±N**: <concrete example>. Detection question: <one sentence>. Test shape: drive `<owned URL>` → type `<lateral URL>` in address bar →
  observe response. Cross-reference: `the gap inventory <entry-ref>` | new.

### Predictable-pattern guessing

- ...

### Resource-type lateral swap

- ...

### Query-parameter scope expansion

- ...

### Query-parameter constraint removal

- ...

### Pagination beyond owned range

- ...

### Fragment / anchor manipulation

- ...

## Static observations (no encodable test — recorded for awareness)

- `<URL>` uses opaque IDs (UUIDs). Direct enumeration impractical. The protection is non-trivial, but the audit notes that opaqueness is the only
  barrier — _should the SUT also enforce access at the row level?_ Question for the team.

## Out-of-scope ideas considered and dropped

- `<idea>`: would require <intercepted request / custom header / proxy>. Dropped per the hard line.

## Cross-references

- Sister skills: `business-logic-vulnerability-ideation`, `incoherence-attack-ideation`, `persistence-attack-ideation`,
  `permission-appropriateness-audit`, `bfcache-exposure-ideation`.
- Spec-gap follow-ups: `review-spec-gaps` for proposals where the FRD doesn't define expected behaviour.
- Empirical follow-up: `empiricism` to verify the SUT's current behaviour before encoding.

## Recommended next motions

- For each encodable scenario: `empiricism` to observe, `extend-coverage` to author.
- For static observations: discussion with the team; note in the FRD if the team wants to declare the protection model.

## Verdict

<one-line: N encodable, K static-only, J already-covered, nothing material>.
```

Print the catalogue.
