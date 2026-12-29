---
name: profile-environment
description:
  'Profile how much latitude the AI gets on a SUT and emit `CLAUDE.profile.md`. Use when a SUT isn''t an open public demo (client, NDA, real data),
  when told "can''t read the source", "can''t probe prod" or "sign-off before runs", or to set what the AI may do. Skip for tooling
  (`setup-environment`), SUT limits (`understand-sut-constraints`).'
---

# Profile the environment — set the engagement envelope before the battery runs at full latitude

A governance skill. `setup-environment` wires the mechanics (venv, tooling, adapter, paths) and `understand-sut-constraints` maps the SUT's
parallel-safety bounds. Neither asks the question this skill exists for: **how much latitude does the human actually grant the LLM on this SUT?**

The whole battery has a silent default answer, and it is **"maximum"**. The Holy Book was authored against CURA — an open-source, throwaway, public
healthcare demo with hardcoded public credentials. So the rules read: _read the SUT's source before theorising_ (`gh api` the PHP), _drive a throwaway
probe against the live app when the error surface is thin_, _research the ecosystem on the open web_ (`assess-ecosystem`), _credentials live in
`src/constants/` because they're public_. Every one of those is a latitude the engagement happened to grant. On a real client site, most of them are
narrower or gone.

This skill profiles the engagement — the way a consultant profiles a client before an operation — and turns the answers into rules the rest of the
battery obeys. The deliverable is a tracked **`CLAUDE.profile.md`** appendix that `setup-environment` concatenates into the suite's `CLAUDE.md`.

## The one invariant: the profile only tightens, never loosens

The maximum-latitude default is also the **ceiling**. The profile is a **ratchet toward restriction** — every dimension below can be set _more_
restrictive than the Holy Book default, never less. Two consequences worth stating plainly, because they're the failure mode this skill must not
enable:

- **The `CLAUDE.md` security hard line is invariant.** _"Security testing is functional and static — never active"_ is an architectural property of
  the suite, not a latitude knob. A client saying _"it's our app, you may run sqlmap against it"_ does **not** unlock active testing here — that is a
  different kind of engagement (Burp / ZAP / a pentest contract) with its own tooling and rules, out of scope for an Ocarina functional suite. The
  profile can forbid even the _static_ source-reading the hard line permits; it can never grant the active testing the hard line forbids.
- **No dimension is loosened "because the client allowed it".** The profile's job is to record what the engagement _withdraws_ from the open default,
  not to expand the default. If the engagement genuinely is the open public-demo case, the profile says so (every dimension at "open") and changes
  nothing — that's a valid, complete output.

If you ever find yourself writing a profile rule that lets the LLM do _more_ than the Holy Book default, stop: that's not this skill.

## The seven latitude dimensions

For each: _what the open default assumes, what narrower settings look like, and the concrete rules a narrower setting imposes on the rest of the
battery._ The CURA worked example is the **"open" anchor** for every dimension — it's what "maximum latitude" actually looked like.

1. Source access — may the LLM read the SUT's source?
2. Live-system probing — may a throwaway probe hit the running SUT, and which deployment?
3. Data sensitivity — what is the test data, and what may touch the report?
4. Egress & confidentiality — may information leave the environment?
5. Security-testing ceiling — the invariant floor, restated per engagement
6. Autonomy & approval cadence — what may the LLM do before a human signs off?
7. Change surface — what may the LLM touch in the repo and its pipeline?

Read `references/latitude-dimensions.md` before you start: it has the details.

## Reference profiles — shorthand, not boxes

Read `references/reference-profiles.md` before you start: it has the details.

## Procedure

### Step 1 — State the baseline, then run the profiling interview

Read `references/state-the-baseline-then-run-the-profiling-interview.md` before this step: it has the details.

### Step 2 — Resolve each dimension to its rule deltas

Read `references/resolve-each-dimension-to-its-rule-deltas.md` before this step: it has the details.

### Step 3 — Check the invariant

Before emitting: re-read the resolved set and confirm **nothing loosens** the open default or the security hard line. If a requested setting would
grant _more_ latitude (active security testing, reading source the licence forbids being reframed as "allowed"), stop and tell the user that's outside
what this skill — or this suite's philosophy — can grant. The ratchet only turns one way.

### Step 4 — Emit `CLAUDE.profile.md`

Read `references/emit-claude-profile-md.md` before this step: it has the details.

### Step 5 — Hand off to `setup-environment` for assembly

`profile-environment` writes the appendix; `setup-environment` Step 7 concatenates it into the suite's `CLAUDE.md` (core + adapter appendix +
**profile appendix**). If `setup-environment` has already run, re-run its Step 7 alone to fold the new profile in. If the profile changes later,
regenerate here (Steps 1–4) then re-run Step 7 — same copy-not-symlink lifecycle as the adapter appendix and the skill-battery copy.

### Step 6 — Surface the summary; the human signs off

_Autonomy_ or _Change surface_ is tightened, or the agent will work alone? Offer the hook that refuses the matching actions: `scripts/agent_guard.py`,
with `references/guardrail-hooks.md`. The user installs it.

Print the profile table and the rules-in-force list. The human confirms the envelope before any further work runs under it. The envelope is the
deliverable; everything downstream (which tests get written, which probes get run) now operates inside it.

## Hard rules

- **The ratchet turns one way.** The profile tightens the open default; it never loosens it, and it never raises the `CLAUDE.md` security hard line.
  Active security testing stays forbidden no matter what the engagement "allows" — that's a different engagement entirely.
- **Per-dimension, not per-tier.** The reference profiles are shorthand; the real output is seven independent settings. Never collapse the answer to a
  single label and skip the dimensions the label glosses over.
- **The reason is load-bearing.** Each narrowed dimension records _why_ (contractual, legal, data-governance). A rule without a reason gets quietly
  dropped the first time it's inconvenient; the reason is what survives.
- **Stakeholder decisions, not inferred.** The envelope is asked, not grepped. A private repo or an `*.internal` URL is a _hint_ to confirm, never the
  whole answer — the LLM cannot read an NDA off the filesystem.
- **The appendix is tracked and team-shared.** The engagement envelope binds everyone on the suite, so `CLAUDE.profile.md` is committed (unlike the
  per-machine, gitignored `CLAUDE.local.md`). It describes _latitude_, never secrets — "real PII, redact screenshots", not the PII itself.
- **When unset, default to open _and say so_.** A dimension the user doesn't restrict stays at the Holy Book default — but list it under "Unchanged"
  so the openness is a recorded decision, not an oversight. The one exception is data sensitivity: if you genuinely can't tell whether data is real,
  treat it as real until told otherwise (the failure mode is a leak, and the safe side is restriction).

## When to run this skill

See `references/when-to-run-this-skill.md`.

## What this skill does NOT do

The full list is in `references/out-of-scope.md`.
