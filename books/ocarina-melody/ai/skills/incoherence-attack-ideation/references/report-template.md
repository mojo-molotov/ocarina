# Surface the catalogue

```markdown
# Incoherence-attack catalogue — `<SUT>` (<date>)

## Encodable scenarios (SUT has the data model + UI surface to expose the incoherence)

### Temporal incoherence

- **Scenario**: <one-sentence description with concrete values>.
- **Action shape**: <step A, step B, contradiction>.
- **SUT data required**: <fields the SUT must track for the contradiction to be visible>.
- **Detection question**: <"does the SUT reject step B?" / "does the SUT surface a warning?" / "is the contradiction recorded silently?">.
- **Business impact**: <who loses, how>.
- **Test shape (suggested)**: <create A → attempt B → observe response → assert against the FRD's stated behaviour, if any>.
- **Cross-reference**: `review-spec-gaps §<n>` (the spec may not even define expected behaviour) | `the gap inventory <entry-ref>`.

### Spatial incoherence

- ...

### (...)

## Static observations (SUT lacks the data model — incoherence undetectable, gap worth noting)

- `<dimension>`: SUT doesn't track `<field>`, so `<incoherence example>` cannot be observed through the UI. Document as a model-level limitation, not
  a defect.

## Out-of-scope ideas considered and dropped

- `<idea>`: would require <protocol-level / injection-shaped / active-security> tooling. Dropped per the project's hard rule.

## Cross-references

- Sister skill: `business-logic-vulnerability-ideation` (volume / timing / identity attacks).
- Spec questions: `review-spec-gaps` is the natural follow-up for any scenario whose expected behaviour isn't in the FRD.
- the gap inventory <entry-refs>.

## Recommended next motions

- For each encodable scenario: `empiricism` to verify the SUT's current behaviour, then `extend-coverage` to author the test.
- For each static observation: surface in a discussion artifact; consider whether the FRD should declare the model's limit.

## Verdict

<one-line: N encodable, K static-only, J out of scope, nothing material>.
```

Print the catalogue.
