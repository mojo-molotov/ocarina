# Surface the emissions list

```markdown
# Watcher-emission review — `<run id>` (<timestamp>)

## Watchers registered in this run

- `<name>` — callback `<path:line>`, attached to `<scenario(s)>`. Known trigger: `<expected behaviour>`.
- ... (or "none — no emissions possible")

## Emissions observed

### `<watcher name>` on `<test name>` (`<browser>`)

- Log line: `<file>:<line>` at `<timestamp>` — message: `<verbatim quote>`.
- Screenshot: `<file in <gitignored>/screenshots/>` (cross-referenced by timestamp).
- Test status: <PASS | FAIL — note both; emission stands either way>.
- **Reading (per Ocarina convention)**: the watcher reported, therefore something **undesirable** was observed: `<one-sentence interpretation>`.
- Cross-reference: matches `the gap inventory <entry-ref>` | new finding candidate.

(One block per emission.)

## Anomalies

### Expected emissions missing

- `<watcher name>` was expected to fire on `<test>` (known trigger `<…>`), did not. Possible causes:
  - The trigger condition didn't actually occur (good — verify in screenshots).
  - The watcher's callback broke silently (hand off to `analyse-watcher-flakiness §2`).

### Unexpected high-frequency emissions

- `<watcher name>` fired <N> times on `<test>` — normal range is <m>. Possible causes:
  - The undesirable condition got worse (real finding).
  - Watcher dedup (cache) collision (hand off to `analyse-watcher-flakiness §5`).

## Cross-references

- the gap inventory <entry-refs>.
- Diagnostic next motions: `analyse-watcher-flakiness` (for watcher-side concerns), `analyse-screenshot-flakiness` (for visual triage),
  `update-frd-and-tests` (if a recurring emission warrants a §9 gap entry).

## Open follow-ups

- <emission with ambiguous interpretation> — invoke `write-a-probe` to capture the DOM state at the emission timestamp.
- <missing-emission case> — re-run with `analyse-watcher-flakiness` instrumentation to confirm the watcher fires at all.

## Verdict

<one-line: <N> emissions, all explained / <K> new findings worth a probe / one watcher likely broken silently / no emissions, nothing material>.
```
