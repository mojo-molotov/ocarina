---
title: "09.03.02 — Analyse skills"
description: "The Analyse family of AI-facing skills: dynamic analyses that use execution logs and reports to diagnose flakiness."
weight: 2
date: 2026-05-20
series: ["skills"]
series_order: 2
tags: ["ocarina-melody"]
---

# 09.03.02&nbsp;—&nbsp;Analyse skills

> **Dynamic** analyses: use the logs / reports of a recent execution to diagnose a failure. Two root-cause skills sit in front of the family&nbsp;—&nbsp;`diagnose-root-cause` for a test that fails every time, `diagnose-flake-root-cause` for an intermittent one&nbsp;—&nbsp;and route to the controlled `analyse-*` experiments.

## Listing (potentially non-exhaustive)

| Skill                          | Target                                                                                                                                   |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `diagnose-root-cause`          | Structured RCA for a **deterministic** failure: re-derive, the synthetic-to-real ladder, root cause sorted into five buckets             |
| `diagnose-flake-root-cause`    | Structured RCA for an **intermittent** failure (a flake): failure rate, signature, correlation; orchestrates the `analyse-*` experiments |
| `analyse-flakiness`            | Widens the `transient_errors` net; chronic deaths are real flakes                                                                        |
| `analyse-fixture-flakiness`    | Instruments setup/teardown; surfaces cross-test contaminations                                                                           |
| `analyse-watcher-flakiness`    | Analyzes watcher reliability (volume, dedup, false positives)                                                                            |
| `analyse-screenshot-flakiness` | Groups screenshots by `(test, step, browser)`, detects differences                                                                       |

## `diagnose-root-cause`

```
input  : a deterministic failure (every run)
output : structured root-cause analysis:
            - re-derive the failure, don't inherit prior assumptions
            - climb the synthetic-to-real ladder (fake driver → real browser)
            - read the source, confirm with a probe
            - root cause sorted into five buckets
         hands off to diagnose-flake-root-cause if the failure proves intermittent
```

## `diagnose-flake-root-cause`

```
input  : an intermittent failure (a flake)
output : distribution-based root-cause analysis:
            - establish a failure rate (the distribution is the evidence)
            - pin the signature, correlate
            - route to the right analyse-* experiment, raise the rate to confirm
            - classify into five flake buckets
         the orchestrator of the analyse-* family
```

## `analyse-flakiness`

For the time of an experiment, the skill makes every error retryable, then runs the tests again. Those that still fail in spite of all these retries have a real problem. The change is never committed: it is undone at the end.

## `analyse-fixture-flakiness`

This one looks around the test rather than inside it: the driver pool, the warm-up of the SUT, the login beforehand, the cleanup. The skill adds logs in these places, puts the suite under load, and works out what each worker was doing at each moment.

## `analyse-watcher-flakiness`

A watcher can cause the very failures it was meant to report. So the skill runs the suite with and without it, at several frequencies, and compares the results.

## `analyse-screenshot-flakiness`

The skill compares the screenshots of one step from run to run, to spot a banner or a window that only shows up now and then. It then suggests what to do about it: a watcher, a branch of `match_page`, or a known defect to document.

## Role

- **Consume** an execution (runtime).
- **Detect** patterns over time (N runs).
- **Propose** actions (widen `transient_errors`, _refactor_ a watcher, etc.).

When a cycle fails, the skills follow one another like this: `review-report` → `analyse-*` → `write-a-probe` → findings propagated to `IDENTIFIED_GAPS.md` / the FRDs / a scenario comment → probe deleted.
