---
name: diagnose-flake-root-cause
description:
  'Find the root cause of an intermittent test failure from its failure rate across many runs, then route to the right `analyse-*` experiment. Use
  when a test is flaky, red only sometimes, or passes locally but fails in CI. Skip for a test that fails every time (`diagnose-root-cause`).'
---

# Diagnose flake root cause — the distribution is the evidence

A diagnostic skill, and the **sibling of `diagnose-root-cause`**. That skill root-causes a _deterministic_ red — reproducible, walkable symptom→cause,
confirmed by one probe. This skill root-causes an _intermittent_ one — a **flake** — and the methodology is deliberately different, because a flake
breaks the assumption the deterministic walk rests on: that you can re-run, observe, and trust what you see.

## Why the methodology differs — read this first

`diagnose-root-cause` and `diagnose-flake-root-cause` are **two skills on purpose**. Using one's method on the other's failure wastes the
investigation.

Read `references/why-the-methodology-differs.md` before you start: it has the details.

## The one rule that governs all others

**A single run never proves or disproves a flake.** A green run does not mean fixed; a red run does not mean broken; the next run is not a tiebreak.
Only the **distribution** — N runs, a failure rate, and what that rate correlates with — is evidence. Every step below reasons about the distribution,
never a single observation.

## Step 0 — Establish the failure rate

Re-run the suspect test in isolation, then under the project's normal `--workers`, enough times to get a rate (default 20 runs; more if the rate looks
below ~10%).

- **Fails 0/N in isolation but k/N under workers** → a real flake, and the worker dimension is already a lead. Continue.
- **Fails every run** → not a flake. Stop. Switch to `diagnose-root-cause`.
- **Fails 0/N everywhere now** → either resolved, or the rate is below your N. Raise stress (more workers, saturation, the suspected ordering) before
  concluding "gone" — a flake unobserved is not a flake fixed.

Record the rate. It is the baseline every later step is measured against.

## Step 1 — Pin the flake signature

A flake has a **signature**: the pattern of which runs fail. Build the distribution table — one row per run — and for each run capture the covariates:

| Covariate             | Why it matters                                         |
| --------------------- | ------------------------------------------------------ |
| Worker id / count     | concurrency, driver-pool contention                    |
| Test position / order | ran first? after test X? — ordering & cross-test state |
| Neighbour tests       | a specific predecessor leaking state                   |
| Browser               | a browser- or driver-specific race                     |
| Watcher attached      | the concurrent-observer surface                        |
| `[COPY N]`            | a saturation clone — concurrency by construction       |
| SUT load / time       | shared-dyno contention, cold start                     |
| Life it died on       | exhausted the retry budget, or recovered late          |

Don't average it away — the table _is_ the finding-in-progress.

## Step 2 — Correlate: the covariate that predicts the red picks the instrument

Read `references/correlate.md` before this step: it has the details.

## Step 3 — Run the routed `analyse-*` experiment

This skill is the **orchestrator**; the `analyse-*` skills are the controlled experiments. Hand off to the one(s) Step 2 selected, run them, collect
their reports. A flake often has layered causes — if the first experiment explains only part of the rate, route the residue to the next.

## Step 4 — Raise the rate to confirm — don't chase one red

The flake-equivalent of the deterministic probe. You have _not_ confirmed a cause by getting one red. You confirm by **moving the rate as predicted**:

- Make the suspected condition more frequent (more workers, `saturate_workers`, a forced ordering) → the rate should climb.
- Remove the suspected condition → the rate should drop to ~0.

"8/20 with the condition, 0/20 without" is a confirmed cause. An N-attempt determinism probe (`write-a-probe`, Template B) is the tool when the
condition is reproducible outside the suite.

**Several triggers still possible?** Compare them with the table of `diagnose-root-cause` → `references/competing-hypotheses.md`: strength of the
evidence, what contradicts each one, verdict.

## Step 5 — Build the causal chain — rooted at a trigger condition

Render the chain as Mermaid in the skill's surfaced report (its Markdown deliverable — not the repo, not Ocarina's `.reports/`). Unlike the
deterministic diagram, the root is a **trigger condition**: the flake fires only when it holds.

```mermaid
flowchart TD
    TRIG{"Trigger: workers >= 3 AND test_B runs before test_A"}
    OBS["Observed: test_A red 8/20, always 0/20 when run alone"]
    W1["Why? test_A's first action hits a logged-out page"]
    W2["Why? test_B's teardown released the driver without clearing the session cookie"]
    RC["Root cause: teardown leak — the cookie survives the driver handoff"]
    BUCKET(["Bucket: concurrency / ordering"])
    TRIG --> OBS --> W1 --> W2 --> RC --> BUCKET
    EV["Confirmed: forced B-before-A 9/20; ordering forbidden 0/20"]:::ev
    EV -.-> RC
    classDef ev stroke-dasharray:4 3,fill:#eeeeff,color:#555588;
```

The trigger condition is what makes the flake _reproducible on demand_ — without it, the diagram is just a story.

## Step 6 — Classify the flake root cause — five buckets

Read `references/classify-the-flake-root-cause.md` before this step: it has the details.

## Surface — the flake-RCA report

Use the template and the rules in `references/report-template.md`.

## Dispatch — which skill follows

Read `references/dispatch.md` before you start: it has the details.

## When to run this skill

- The user says: "root-cause this flake", "why is this test red only sometimes", "diagnose this non-deterministic failure", "it passes locally but
  fails in CI".
- `diagnose-root-cause` Step 0 found the failure intermittent and handed off here.
- `review-suite-stability` surfaced a surprise red that does _not_ survive re-runs.

## What this skill does NOT do

- It does not run the controlled experiments itself — it orchestrates; the `analyse-*` skills are the experiments.
- It does not conclude from a single run — green or red, one run is never the evidence; the rate is.
- It does not "fix the flake" by widening a timeout or adding a blind retry — the bucket dictates the real motion.
- It does not handle deterministic reds — those are `diagnose-root-cause`'s job.
- It does not commit the diagram — the Mermaid lives in the skill's surfaced report, not the repo.
