# Surface the findings

```markdown
# Screenshot-flakiness analysis — <one-sentence question>

## Sets compared

- `<test> / <step> / <browser>` — <N> shots, <date range>.
- ... (one bullet per group)

## Anomalies

### `<test> / <step> / <browser>`

- **Mode (baseline)**: <description> — <N>/<total> shots.
- **Anomaly 1**: `<concrete overlay description>` — <K>/<total> shots.
  - Sample frames: `<file>`, `<file>`, `<file>` (paths under `<gitignored>/screenshots/`).
  - Blocks next action? <yes | no>.
  - Real DOM element? <yes | no | unclear>.
  - **Recommended path**: <A: Watcher | B: match_page | C: cross-reference>.
  - Rationale: <one sentence>.

- **Anomaly 2**: `<…>` — …

## Recommended adaptations

### Path A — `Watcher` candidates

- `<name>` for `<overlay>`. Suggested poll_interval: `<s>`. Audit before merging per `analyse-watcher-flakiness`.

### Path B — `match_page` branches

- In `<scenario file>` at the `<step>` step, add a branch matching `<selector>` and dismissing via `<click on …>`. Cross-reference: Ocarina
  `match_page` docs (`<gitignored>/ocarina/.../match_page.py`).

### Path C — Cross-references (no adaptation)

- `<anomaly>` matches `the gap inventory <entry-ref>` — already documented.
- `<anomaly>` is new → file as `B-*` / `A-ENV-*` / `G-*` (user picks the prefix).

## Cross-references

- the gap inventory <entry-refs>.
- `analyse-watcher-flakiness` (for Path A planning).
- `pick-screenshots` (for the source rule used to pick these shots).

## Open follow-ups

- <anomaly without enough samples> — pull more runs, re-audit.
- <ambiguous overlay (could be DOM or render artifact)> — invoke `write-a-probe` to capture `outerHTML` at the suspected moment.

## Verdict

<one-line: N anomalies, K → Watcher, J → match_page, M → cross-ref, nothing material>.
```

Print the findings. Do not write to a file unless the user asks.
