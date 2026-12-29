# Propose the plan

Surface, file by file, what you intend to change. Use this exact template:

```markdown
# Spec-update plan — <one-sentence change>

## Spec doc

- §<X.Y> — <before> → <after>. Reason: <one line>.
- Revision history: `| 1.N | YYYY-MM-DD | … | <change summary> |`.

## Empirical verification

- <claim 1>: <how verified — source file/line, probe finding>
- <claim 2>: …

## Affected artifacts

### POMs

- `src/pages/<file>.py:<line>` — selector / method body — <before> → <after>.

### Connectors

- `src/lib/connectors/test_steps/<file>.py:<line>` — <change>.

### Scenarios

- `src/tests/scenarios/<file>.py:<line>` — assertion / flow — <change>. Category: <pass-everywhere / intentional-fail being reframed / etc.>

### Strategy doc

- Coverage row: <before> → <after>.
- Category: <move / unchanged>.
- Known-gaps: <remove row / add row / unchanged>.

### Gap inventory

- §<entry>: <mark resolved / remove / amend>.

## Reframings (gap tests changing status)

- `<test name>` — was Intentional FAIL (`<known-bug-id>`). Now: <happy path / new framing / removed?>.
  - Resolution evidence: <link to probe finding>.
  - Proposed rename: `<old name>` → `<new name>`.
```

Print the plan. Wait for the user's go.
