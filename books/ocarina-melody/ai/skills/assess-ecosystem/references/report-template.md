# Surface the ecosystem map

Use this exact template:

```markdown
# Ecosystem map — <one-line question>

## Budget

- Allocated: ~<N>k tokens (<fraction> of estimated remaining).
- Spent: ~<M>k tokens across <K> fetches.
- Surfaces visited: <list>.
- Surfaces skipped (with reason): <list>.

## Findings

### SUT upstream (`<repo URL>`)

- <observation>. <load-bearing? what it could re-use / confirm / refute>.

### Browser (Chrome / Firefox release notes)

- <observation>. <…>.

### Hosting (Heroku)

- <observation>. <…>.

### Driver adapter (Selenium / WebDriver or Playwright)

- <observation>. <…>.

### Public discussion of <SUT>

- <observation>. <…>.

### Adjacent testbeds

- <observation>. <…>.

## Re-usable artifacts found

- <a published selector list / a documented gap / an upstream issue that matches a known gap> — at <URL>.
- <…>.

## Cross-references to existing project artifacts

- the gap inventory <entry-ref> — corroborated / contradicted by <finding>.
- the FRD §<ref> — context added by <finding>.
- `CLAUDE.md` rule on <topic> — supported / could be tightened by <finding>.

## Open follow-ups (not pursued — budget bounded)

- <surface or URL not fetched, and why> — pick up next pass if relevant.

## Verdict

<one-line: ecosystem is well-aligned / one notable misalignment / a re-usable artifact worth pulling in / nothing material>.
```

Print the map. Do not write it to a file unless the user asks.
