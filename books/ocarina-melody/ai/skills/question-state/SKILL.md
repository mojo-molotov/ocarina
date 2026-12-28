---
name: question-state
description:
  'Check the environment before blaming the SUT or the code: cold hosting, leftover artifacts, shared accounts, version skew, deployment drift. Use
  when a test misbehaves unexpectedly, one run differs from another, or before saying the SUT must have changed. Skip for installing or repairing the
  setup (`setup-environment`).'
---

# Question the environment state before blaming the SUT

A diagnostic skill. When a test or a run behaves in a way that surprises you, **stop and question the state of the environment** before asserting "the
SUT changed" or "the test is broken". This suite typically runs against a live deployment (e.g. a Heroku eco dyno), with a _shared_ demo account, with
browser profiles created on the fly, with reports / logs / screenshots accumulating on disk — and any one of those layers can be in a state that's
quietly biasing the outcome.

The skill is a checklist of state surfaces, each with how to verify it and how to neutralise it. The audit never "fixes" silently — it surfaces what's
suspect and lets the user decide.

This is the empirical companion to `empiricism` and `write-a-probe`: those tools answer _what does the SUT do?_; this one answers _what state is the
run in?_. Run it first when symptoms don't match the documented expected categories.

## The state surfaces (the load-bearing checklist)

For every diagnostic, walk these in order — cheapest first.

1. Heroku dyno warm / cold
2. Demo account history persistence
3. Leftover local artifacts
4. Browser profile cleanliness
5. `--workers 3` concurrent access to the demo account
6. Deployed SUT vs source drift
7. Driver / browser version skew
8. Recently-updated browser or driver
9. Time-bound contention

Read `references/state-surfaces.md` before you start: it has the details.

## Procedure

### 1. State the symptom

One sentence. "Two of three Chrome replays of `Journey - History ordered most-recent date first` _passed_ — surprise greens." Or
"`Logout - Session Cleared (via sidebar link)` fails on a fresh local run but passes in CI."

Don't generalise — name the failing test, the browser, the run.

### 2. Walk the checklist top-to-bottom

For each surface, answer the verification question. Mark each:

- **Confirmed cause** — this state explains the symptom.
- **Possible cause** — could contribute; worth ruling out.
- **Not the cause** — verified clean / irrelevant.

Stop walking after a **Confirmed cause** unless the symptom isn't fully explained.

### 3. Cross-reference the catalogued environmental artifacts in the gap inventory

Two catalogued environmental artifacts in `ocarina-with-ai-example`:

- **§A-ENV-1 — `--workers 3` shared-dyno rapid-POST drop.** Symptom: a rapid 2nd-in-a-row POST against CURA on its Heroku eco dyno gets no
  confirmation, `TimeoutException` surfaces after auto-retry. Affects `Saturation`, `Journey - History ordered`, can false-negative the
  duplicate/overlapping gap tests.
- **§A-ENV-2 — Chrome password-breach modal (resolved).** Symptom: any post-login interaction silently does nothing. The driver adapter
  (`create_drivers_pool.py`) disables the consumer password manager so this is no longer hit through `python src/main.py` — but a probe that bypasses
  the adapter can resurrect it.

If the symptom matches a catalogued artifact, that's the explanation.

### 4. Report

Use the template and the rules in `references/report-template.md`.

### 5. Blocked? Hand off to the user's shell

When a check itself fails (a browser that won't launch, `spawn UNKNOWN`, `Permission denied`, a venv / `PATH` mismatch, a proxy or TLS error) and one
first verification does not solve it:

1. **Stop and say you are blocked.** Say what failed, quote the exact stdout / stderr, and list the competing hypotheses (partial download, wrong venv
   or `PATH`, OS restriction). Do not present an OS policy as the cause until it is verified.
2. **Ask which shell the user has open**: Bash, Zsh, PowerShell, Command Prompt (`cmd`), Git Bash or WSL. Never assume it from the OS.
3. **Hand over a few commands for that shell.** The user reviews each one and runs it in their own terminal, whose `PATH`, venv and permissions often
   differ from the agent's. Say which output lines to look for and paste back, so you can check that the command really did something.
4. **Never ask to weaken the OS's security** (Defender exclusions, SmartScreen, Gatekeeper, execution policy) while an installation or `PATH` fault is
   still possible: a clean install and launch from the user's own shell comes first.

**Repairing a Playwright browser: run the full `playwright install` from the activated venv, never `playwright install --force <browser>`.** On a
Windows machine, the forced form exited `0` after refreshing only the small `winldd` helper: Firefox stayed broken, and "reinstalling changed nothing"
was read as an OS block. Read the output, whatever the exit code: a `Downloading <browser> <version>` line must name the broken browser. If nothing
was downloaded, nothing was repaired.

The commands for each shell are in the `setup-environment` skill, under `references/user-shell-hand-off.md`.

### 6. Stop. The user decides.

State diagnoses are _cheap to fix correctly_ (warm the dyno, clean a directory, pin a driver) and _catastrophic to misdiagnose_ (rewriting a test to
compensate for a stale chromedriver is exactly the kind of patch the rest of the skill suite exists to prevent). Hand the report over.

## What this skill does NOT do

- It does not edit tests, POMs, or the suite. Environmental remedies are environmental — warm the dyno, clean the temp dirs, pin the driver — not
  "make the test more tolerant".
- It does not run probes itself — it points at which one (see `write-a-probe`).
- It does not generalise environment artifacts that aren't catalogued. If you find a new one (a third browser-side oddity, a new dyno behaviour), file
  it in the gap inventory's environmental section first, then this audit references it on the next walk.
- It does not silence flakes. A confirmed `--workers 3` shared-dyno flake (§A-ENV-1) is handled by `transient_errors` retry already; if it survives
  the retry, it's a documented artifact, not a regression.

## When to run this skill

- The user asks: "why is this failing?", "why did one run differ?", "is this a flake?", "the test passed yesterday, what changed?"
- A `review-suite-stability` run surfaces a flake, a surprise green, or a surprise red.
- Before reaching for `empiricism` — environmental state is cheaper to rule out than a SUT misdiagnosis.
- After a Chrome / Firefox / driver update on the local machine, if anything starts to misbehave.
- Before invoking `update-frd-and-tests` to "mark a gap resolved" — the surprise green may be an environmental contention finding, not the SUT.
