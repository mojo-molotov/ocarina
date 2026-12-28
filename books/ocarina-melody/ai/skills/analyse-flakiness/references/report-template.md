# Surface the findings

Use this exact template:

```markdown
# Flakiness analysis — <one-sentence hypothesis>

## Experiment

- Widening: <surgical | permissive>; exclusions: <list>.
- Run shape: <scope>, <browsers>, <N> replays, lives per test <as configured>.

## Chronic deaths (real flakes / defects)

| Test     | Browser | Replays failed | Exception                         | Step                    | Cross-ref     |
| -------- | ------- | -------------- | --------------------------------- | ----------------------- | ------------- |
| `test_X` | chrome  | 3/3            | `WebDriverException: …`           | `…click()` after submit | unknown → new |
| `test_Y` | firefox | 2/3            | `TimeoutException` waiting on `…` | post-redirect           | §A-ENV-1?     |

## Recovered-late (re-classification candidates — currently non-transient, behaves transient)

| Exception class                                               | Where raised | Recovered on life | Comment                                                      |
| ------------------------------------------------------------- | ------------ | ----------------- | ------------------------------------------------------------ |
| `StaleElementReferenceException` (if currently non-transient) | <call site>  | 2 or 3            | classify as transient — DOM re-render is genuinely retryable |

## Stable under widening (no signal)

- <count> tests passed on life 1 across all replays. Widening didn't matter for them. Listed in appendix.

## Cross-references

- §A-ENV-1 / §A-ENV-2 / §B-BROWSER-1 — which chronic deaths these explain.
- `src/lib/errors.py:<line>` — classifier under audit.

## Open follow-ups

- <chronic death with no cross-ref> — file as new `G-*` / `B-*` entry? Run `write-a-probe` to isolate?
- <re-classification candidate> — change `is_transient` for class X? Surface as `update-frd-and-tests` style change?

## Verdict

<one-line: N chronic deaths, M re-classification candidates, K resolved-by-cross-ref, nothing material>.
```
