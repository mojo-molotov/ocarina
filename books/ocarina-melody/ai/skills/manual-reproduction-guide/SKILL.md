---
name: manual-reproduction-guide
description:
  'Write step-by-step instructions for a human to reproduce a behaviour or bug in a real browser, with ways to confirm it and cross-browser
  differences. Use when asked for a repro recipe, a manual repro, or a bug write-up others can verify. Skip for an automated script (`write-a-probe`).'
---

# Manual reproduction guide

A skill for producing the **human-runnable** companion to a finding. Automated probes (`write-a-probe`, on the suite's adapter) capture machine-driven
evidence; `empiricism` walks the verification loop; this skill produces the artifact a _human_ opens their own browser to follow.

Three layers, used in order. Layers 2 and 3 are optional.

1. **Step-by-step reproduction** — what the user clicks, types, observes. Numbered. Pristine.
2. **Hypothesis-confirmation paths** — when the first observation is fuzzy or ambiguous, the means to firm it up: DevTools panels to open, network
   requests to inspect, headers to read, source to consult.
3. **Cross-browser contrast** — only when the finding _is_ a cross-browser difference. Same steps in the other browser, the difference called out at
   the exact step it appears.

The guide is the artifact. It can be printed in chat, saved into a gap-inventory entry as a "Confirmation recipe" block (the project already uses this
— see §B-BROWSER-1), or stored as a one-off in `<gitignored>/` if it's for a single session's investigation.

## When to use which layer

| Situation                                                                                            | Layers needed         |
| ---------------------------------------------------------------------------------------------------- | --------------------- |
| User wants a clean repro recipe to share / save (no diagnosis needed)                                | 1                     |
| Initial observation is fuzzy ("something weird happens") and the user wants the confirmation tooling | 1 + 2                 |
| The finding is a cross-browser difference (one browser does X, another does Y)                       | 1 + 3, optionally + 2 |
| Everything                                                                                           | 1 + 2 + 3             |

Pick before writing. Don't pad the guide with layers the finding doesn't need.

## Layer 1 — step-by-step reproduction

A numbered, terse, browser-driven sequence. Every step is one observable action or one expected observation. Skip automation concepts entirely (no
driver/locator/adapter jargon) — this layer is for a human, not for the suite.

Read `references/layer-1.md` before you start: it has the details.

## Layer 2 — hypothesis-confirmation paths

Add this layer only when the initial observation needs disambiguation — symptoms like "the page looks stale", "something didn't redirect", "the cookie
behaviour is unclear". The user has an initial impression; the layer gives them the tools to firm it up without writing an automated probe.

Read `references/layer-2.md` before you start: it has the details.

## Layer 3 — cross-browser contrast (only when the finding IS a cross-browser difference)

This layer appears **only** when reproducing in a second browser yields a different observation at a specific step. If both browsers behave
identically, this layer is noise — skip it.

When it applies (BFcache, dispatcher-handler differences, autoplay policies, etc.), structure as a side-by-side or as a "repeat steps 1–N in
<other browser>, observe at step <N>:" callout:

```markdown
## Contrast — same steps in <other browser>

Repeat steps 1–6 in `<other browser>`. At step 5, instead of `<observation in browser A>`, you see `<observation in browser B>`. That divergence _is_
the finding.

The pair `<browser A>: X, <browser B>: Y` is what to record — not "one of them is wrong". Both are real browser behaviours; the test suite's job is to
surface the divergence (per `CLAUDE.md` → "A cross-browser behavioural difference is a finding").
```

If the contrast layer is genuinely the _whole_ finding (one browser exposes something, the other doesn't), the manual recipe pair is the artifact —
there isn't necessarily a layer-1 / layer-3 split, just two side-by-side reproductions.

## Procedure

### 1. State the finding in one sentence

"After logout, pressing Back in Chrome leaves the History page on screen; in Firefox the same press redirects to the homepage." Or: "On the
appointment form, pressing Enter in the date field does not submit." Or: "An appointment for yesterday is silently accepted by the SUT and confirmed."

### 2. Pick the layers

By the table above. Most findings need layer 1; flake / state symptoms add layer 2; cross-browser findings add layer 3.

### 3. Write layer 1 — the repro

Number the steps. URLs verbatim. Observations specific. Demo credentials referenced by constant name (`DEMO_USERNAME`, `DEMO_PASSWORD`).

### 4. (If needed) write layer 2 — confirmation

Pick the two or three confirmation tools most relevant to the suspected cause. Don't list every DevTools panel ever — list the one(s) that will
resolve the ambiguity for _this_ finding.

### 5. (If applicable) write layer 3 — contrast

Repeat steps in the other browser; mark the divergence at the exact step it appears.

### 6. Surface — produce the guide

Use the template and the rules in `references/report-template.md`.

### 7. Stop. The user runs the repro.

The skill produces the document. Running it is on the user — this is a human-driven artifact by design.

## Worked example

See `references/examples.md`.

## When to run this skill

- The user asks: "write up the manual repro for X", "how do I check this by hand?", "give me a recipe to share with the team".
- After an automated probe (`write-a-probe`) confirms a finding — produce the human-runnable companion so the finding is verifiable without running
  Python.
- After `review-suite-stability` surfaces a flake the user wants to chase manually.
- When adding an entry to the gap inventory — the recipe block lives there for future readers.

## What this skill does NOT do

- It does not run the reproduction itself — it produces the document; the user runs it.
- It does not perform the empirical verification (that's `empiricism` and the Layer 2 confirmation tools).
- It does not write an automated test (that's a separate authoring step; see `empiricism` + the scenario file structure rules).
- It does not include attack-shape inputs in any step — see `CLAUDE.md` → "Security testing is functional and static — never active". A manual recipe
  is fine for functional behaviour and security-relevant findings observable through the normal UI; it never asks the user to type a SQL injection
  string into a form.
