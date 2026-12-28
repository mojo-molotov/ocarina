# Surface the experiment plan

Before editing anything, print the plan:

```markdown
# Flakiness-analysis plan

## Hypothesis

<one-sentence>

## Widening

- File: `src/lib/errors.py:<line>`
- Change: <before> → <after>. Effect: every exception currently non-transient becomes transient.

## Excluded from widening (stay non-transient)

- `BackForwardCacheExposureError` — diagnostic exception; widening would mask §B-BROWSER-1 finding.
- <any other intentionally non-transient class — list them>.

## Run shape

- Scope: <full suite | a scenario | a suite>.
- Browsers: <chrome | firefox | both>.
- Replays: <N, default 3>.
- Lives per test: as configured (don't override).
- Workers: <as configured | 1 if isolation matters>.

## Output capture

- Logs root: latest `.ocarina_logs_<id>/` per `pick-logs`.
- Reports: latest `.reports/json/<uuid>.json` per `pick-reports`.

## Restore

- Revert the widening at the end. Do not commit.
```

Wait for the user's go. The widening is authoring data (it changes which deaths are visible) — per the project's "Datasets are authoring decisions"
rule, the user signs off.
