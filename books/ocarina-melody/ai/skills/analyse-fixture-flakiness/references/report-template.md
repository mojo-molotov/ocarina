# Surface the findings

```markdown
# Fixture-flakiness analysis — <one-sentence hypothesis>

## Experiment

- Surfaces instrumented: <list>.
- Run shape: <browsers>, <N> replays, workers <count>.

## Per-worker timeline

<the Mermaid `gantt` from Step 6 — one diagram, anomalies marked `crit`>

## Chronic boundary anomalies

| Worker / replay | Surface         | Anomaly                                                   | Symptom in test                                             | Cross-ref                                                           |
| --------------- | --------------- | --------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------- |
| w2 / r1,r3      | teardown_logout | exit without redirect; cookies still set                  | next test (test_B) failed at first action with "wrong page" | §B-BROWSER-1 (BFcache stale page)                                   |
| w1 / r2,r3      | release         | enter then 8s gap before next acquire                     | worker appeared wedged in CI summary                        | none — new finding                                                  |
| w3 / r1,r2,r3   | login           | password modal symptom (selector miss on `#txt-password`) | first action timed out                                      | §A-ENV-2 — clean Chrome should fix; was it applied to this driver?) |

## One-offs (recorded, not actionable)

- <…>

## Cross-references

- the gap inventory <entry-refs>.
- `src/<fixture file>.py:<line>` — site of the anomaly.

## Open follow-ups

- Per-anomaly: <isolate via `write-a-probe` | file as new gap | fix in the fixture code | re-run with tighter scope>.

## Verdict

<one-line: N chronic boundary flakes, K resolved by cross-ref, nothing material, …>.
```
