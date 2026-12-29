# Surface the audit

Use this template:

```markdown
# Dead-code audit — <project-name> (<date>)

## Resolved targets

- Source root: `<path>` (resolved from: <explicit / pyproject.toml `[tool.X]` / default>).
- Incubator target: `<source-root>/incubator/` (<exists | will be created on first motion>).
- Quality loop: <ruff format && ruff check && mypy | the project's actual loop>.

## Findings

### Dead connectors

- `src/connectors/<file>.py:<line>` — `<fn name>`
  - **Dependency tree (internal to project)**:
    - `src/connectors/<other>.py:<line>` — `<helper>` (only this dead symbol calls it; would move with).
    - `src/constants/<file>.py:<line>` — `<CONSTANT>` (shared with `src/tests/scenarios/<file>.py`; stays in place, moved file imports back).
  - **Recommendation**: <delete | incubate>. Reasoning: <one line>.

### Dead POMs

- ...

### Dead scenarios

- ...

### Dead suites / campaigns / cycles

- ...

### Dead fragments

- ...

### Dead constants / datasets / helpers

- ...

## False positives reviewed

- (Optional — items the detection flagged that turned out to be live via dynamic dispatch / plugin registration / `TYPE_CHECKING` stub.)

## Summary

- Total candidates: N
  - Dead connectors: A · POMs: B · Scenarios: C · Suites/campaigns/cycles: D · Fragments: E · Constants/datasets/helpers: F · Other: G
- Recommended motions: <X delete · Y incubate · Z keep-for-review>
```

Print the audit. Do **not** start applying motions yet.
