# Report

Use this exact template:

```markdown
# `type: ignore` audit — <target>

## High — Ocarina symbol on the suppressed line

- <path>:<line> — `<line content>`
  - Suppressed error (with the ignore removed): `<mypy message, or "not verified — read-only audit">`
  - Likely cause: <one-line diagnosis>
  - Recommendation: <fix the type / replace bare ignore with `# type: ignore[<code>]` + `# why: …` / remove if stale>

## Moderate — bare `# type: ignore`

- <same shape>

## Low — coded `# type: ignore[<code>]`

- <same shape>

## Stale — `mypy --warn-unused-ignores`

- <path>:<line> — underlying error gone, remove the ignore.

## Summary

- High: N | Moderate: N | Low: N | Stale: N
- Verdict: <ship it | block, fix the High items first>
```

Print the report; do not write it to a file unless the user asks.
