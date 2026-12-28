# Surface the findings

```markdown
# Watcher-flakiness analysis — <one-sentence hypothesis>

## Experiment

- Watchers tested: <list>.
- Intervals swept: <list>.
- Run shape: <N> replays × <browsers> × {attached, detached}.

## Findings per watcher

### `<watcher name>`

- **§1 (concurrent driver access)**: <flake delta with-vs-without — N/N>. <Conclusion>.
- **§2 (swallowed exceptions)**: <count caught>. <Specific exception classes if any>.
- **§3 / §4 (poll interval)**: safe range <a..b s>. Best operating point: <s>.
- **§5 (cache)**: max size at stop <count>. <Growth pattern>.
- **§6 (screenshot racing)**: <ghost shots found? cross-references to specific files>.
- **§7 (stop / join)**: <late exits found? cross-test contamination?>.
- **§8 (firing rate on known trigger)**: <N/N>. <Below 100% explanation if any>.

- **Recommendation**: <keep as-is | adjust poll_interval to X | rewrite callback (cite reason) | remove>.

## Cross-references

- the gap inventory <entry-refs> — does any watcher-induced flake match an existing entry?
- `CLAUDE.md` rule on <topic> — supported / could be tightened?
- Ocarina source `.../watcher.py:<line>` — observed behaviour.

## Open follow-ups

- <watcher to rewrite> — surface via PR; cite this analysis.
- <unexplained ghost screenshots> — handoff to `pick-screenshots` + manual repro.

## Verdict

<one-line: N watchers safe, K need adjustment, J should be removed, nothing material>.
```
