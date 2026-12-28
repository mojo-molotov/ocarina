# Surface the experiment plan

```markdown
# Fixture-flakiness analysis plan

## Hypothesis

<one-sentence>

## Surfaces under scrutiny

- <pool acquisition | warm-up | login | base URL | teardown | release | idle gap> — <why suspect>.

## Instrumentation (temporary, will be reverted)

- `src/<file>.py:<line>` — add log call at <entry|exit> of <step>. Captures: <`current_url`, `cookies`, `title`, timestamp, worker id>.
- ... (one bullet per insertion)

## Stress shape

- Replays: <N, default 5>.
- Workers: <as configured | bumped to amplify contention>.
- Browsers: <chrome | firefox | both>.
- Back-to-back: <one run after another with no pause | spaced>.

## Output capture

- Logs root per `pick-logs` (mtime, not name).
- Reports per `pick-reports`.
- Screenshots per `pick-screenshots`.

## Restore

- Revert all instrumentation at the end. Do not commit.
```

Wait for the user's go. Instrumentation is authoring data — the user signs off per "Datasets are authoring decisions".
