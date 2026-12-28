---
name: understand-sut-constraints
description:
  'Map SUT limits that break parallel tests (session caps, OTP windows, rate limits, locks, quotas) and propose safe coordination. Use when asked what
  limits parallel runs, to audit shared resources for races, or to coordinate workers. Skip for local or stale state (`question-state`) and AI
  permissions (`profile-environment`).'
---

# Understand the SUT's constraints — what the app limits, the tests must coordinate

A comprehension skill. Most flakiness skills (`analyse-flakiness`, `analyse-fixture-flakiness`, `analyse-watcher-flakiness`) look at where the _test
code_ breaks. This skill looks one layer up: where the **SUT itself imposes constraints** that, under parallel-test load, cause the test code to
break.

The defining shape: the SUT is fine. The test fleet is fine in isolation. But the _combination_ — N parallel tests against a SUT with bound X — hits
the bound and the test code observes "weird behaviour from the app" that isn't the app's fault. It's the tests' fault for not coordinating around X.

The mitigation discipline:

> **Ocarina prioritises horizontal scaling — applied where the fleet contends on a finite SUT-side resource.**
>
> When such contention exists, coordination state never lives in a single Ocarina process's memory. Today's `--workers 3` becomes tomorrow's
> distributed CI matrix becomes the next-year's elastic fleet. Anything that works at one scale and breaks at the next is a regression waiting to
> happen.
>
> When no such contention exists for the traversed use case, the discipline relaxes: a worker-local in-memory cache is acceptable. The relaxation has
> two non-negotiable conditions — **uniquely generated keys** (no two workers collide on the same slot) and a **thread-safe-enough generation
> mechanism** (the concurrency level the cache will see does not race the key-generation path). Both conditions must be confirmed deliberately, not
> assumed.

So: distributed primitives when the fleet shares scarcity (a Redis-backed counter, a distributed lock, a reservation system with delta-timing) — the
test fleet coordinates _as a fleet_, not as a process. Worker-local in-memory only when no shared scarcity applies _and_ the key-generation /
thread-safety pair holds.

The two questions — _"is there shared scarcity?"_ and _"if not, are keys unique and generation thread-safe enough?"_ — are the gates. Skipping them
and reaching for in-memory because it's convenient is the hidden regression: it works under today's load, fails when the SUT (or the parallelism)
crosses a threshold that was never explicitly checked. A concrete shape: a session-cache keyed off a process-local counter is fine for a SUT with no
session cap; the same shape, against a SUT that does cap concurrent sessions per account, contends silently across workers and breaks. Same code, two
SUTs, two verdicts — because the gates resolve differently.

## The seven SUT-constraint shapes

For each, the comprehension lens: _does the SUT have this constraint? is it documented? if it bites under parallelism, what's the distributed
mitigation?_

1. Max concurrent sessions per account
2. Time-windowed coarse identifiers (OTP, daily codes, hourly tokens)
3. Per-tenant / per-account rate limits
4. Shared-row locks on common resources
5. Deployment-wide write quotas
6. Per-resource exclusivity (a slot, a calendar, a desk)
7. Eventual-consistency windows

Read `references/sut-constraint-shapes.md` before you start: it has the details.

## The horizontal-scaling discipline

Read `references/horizontal-scaling-discipline.md` before you start: it has the details.

## Procedure

### Step 1 — Inventory the SUT-side constraints

Read `references/inventory-the-sut-side-constraints.md` before this step: it has the details.

### Step 2 — Walk the seven shapes against the SUT

Read `references/walk-the-seven-shapes-against-the-sut.md` before this step: it has the details.

### Step 3 — Classify per constraint

Read `references/classify-per-constraint.md` before this step: it has the details.

### Step 4 — For each over-envelope constraint, propose a distributed mitigation

Read `references/for-each-over-envelope-constraint-propose-a-distributed-mitigation.md` before this step: it has the details.

### Step 5 — Surface the comprehension report

Use the template and the rules in `references/report-template.md`.

### Step 6 — Stop. The user decides.

Each constraint resolves as:

- **Specify** — extend the FRD / the gap inventory with the deliberate bound.
- **Mitigate** — design the distributed coordination layer (a separate PR; this skill surfaces the need, doesn't author the layer).
- **Defer** — currently within envelope; revisit when parallelism grows.
- **Discuss** — infra decision needs team / stakeholder input.

The comprehension is the deliverable. The mitigation is a follow-up motion.

## Hard rules

- **Horizontal scaling applies where the fleet shares scarcity.** When the SUT bounds a resource the fleet contends on, no in-process state for that
  coordination — the mitigation must be valid at 1 process, 3, and N. When no shared scarcity applies to the traversed use case, worker-local
  in-memory is acceptable — _provided_ the cache-correctness gates pass (uniquely generated keys + thread-safe-enough key generation). The two gates
  ("shared scarcity?" then "if not, keys + thread-safety?") are walked explicitly, never skipped because in-memory was convenient.
- **Ask the spec question first.** _"Is this constraint specified?"_ before _"how do we work around it?"_. An undocumented bound may be a SUT bug that
  should be fixed in the SUT, not papered over in the tests.
- **Mitigations are infrastructure, not test code.** They live in a coordination layer (Redis, distributed lock service, reservation system), not
  inside a scenario or a connector. The skill surfaces the need; authoring the layer is its own project.
- **Verify constraints empirically before mitigating.** A theoretical constraint that doesn't actually bite is a waste of infra complexity. Per
  `empiricism`.
- **Per `CLAUDE.md`: security testing is functional and static — never active.** This skill stays on the comprehension side; it does not propose load
  testing, stress probes, or any active fuzzing of the SUT's limits.
- **Cross-reference `the gap inventory (environmental section)` carefully.** Some current environment artifacts may be SUT-constraint symptoms
  disguised as transport flakes. The comprehension pass can re-classify them; the re-classification is a `update-frd-and-tests` motion.
- **Backing-store choice is the user's.** This skill names "Redis" as the canonical example because it's the common default; the actual primitive
  depends on the project's infrastructure. Confirm with the user before recommending a specific store.

## When to run this skill

See `references/when-to-run-this-skill.md`.

## What this skill does NOT do

- It does not author the coordination layer. Surfaces the need; authoring is a separate project.
- It does not run load tests, stress probes, or active SUT investigation. Stays on the comprehension / static side.
- It does not unilaterally pick the backing store (Redis vs alternative). Names a canonical example; the choice is the user's.
- It does not modify the SUT. SUT-side fixes are the SUT team's domain.
- It does not encode tests around constraints. Tests that intentionally exercise a constraint (saturation tests) are
  `business-logic-vulnerability-ideation` / `extend-coverage` territory.
- It does not file the gap inventory entries directly. Cross-references are recommended; entries are a follow-up via `update-frd-and-tests`.
