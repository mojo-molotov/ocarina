---
name: write-a-probe
description:
  'Write a throwaway, gitignored script that shows what the SUT really does: DOM, redirects, cookies, network, timing. Use when asked to probe a flow,
  capture rendered HTML, inspect network calls or settle a "does the SUT do X?" question. Skip for writing the test itself (`empiricism`) or a guide
  for humans (`manual-reproduction-guide`).'
---

# Write a probe — experiment on the app before formalising

A **probe** is a one-off Python script for empirical investigation: drive the browser (or HTTP) through a suspect flow, print runtime state, settle a
question. It is not a test, it is not part of the suite, it is not parallel-safe, it does not assert, and it bypasses Ocarina entirely (no
`create_*_test`). It runs _once_ or _a handful of times_, you read the output, you write down the finding, you delete the script.

This skill walks the probe-authoring workflow. It complements `CLAUDE.md` → "Throwaway probes" (when to reach for one) and "A probe must exercise the
exact target" (how to write one) — this skill is the _workflow_ that ties them together.

## Where probes live

`<gitignored>/probe_<topic>.py` at the repo root. The directory is gitignored. Probes are never committed and never pushed.

If `<gitignored>/` doesn't exist, create it. If `.gitignore` doesn't already cover it, add the line and stop to flag it — that's a repo-shape change,
not a probe action.

## Pick the tool for the question

Read `references/pick-the-tool-for-the-question.md` before you start: it has the details.

## The workflow

### Step 1 — One-sentence question

"Does the SUT's `/history` endpoint actually return `Cache-Control: no-store` headers on a logged-out GET?" Or "Does Chrome restore the history page
from BFcache after `back()` post-logout — deterministically?" Or "Is the `LoginPage._btn_login` selector still `button[type='submit']` on the deployed
app?"

If the question takes more than one sentence to phrase, split it into multiple probes.

### Step 2 — Define the exact target

Read `references/define-the-exact-target.md` before this step: it has the details.

### Step 3 — Pick the browser shape

Read `references/pick-the-browser-shape.md` before this step: it has the details.

### Step 4 — Build the scaffolding

Read `references/build-the-scaffolding.md` before this step: it has the details.

### Step 5 — Drive the exact target

The body. Open the screen the production code opens, in the state the production code reaches, wait the way the production code waits, do the action
the production code does. Then print state — `driver.current_url`, `driver.title`, `driver.page_source[:1000]`, `driver.get_cookies()`,
`driver.capabilities`, an element's `text` / `get_attribute("outerHTML")`, whatever the question asks for.

On an SPA, capture `page_source` or element text **only after the content has actually rendered** — wait on a real content marker, never read it off a
bare `get()` (see "SPA / reactive DOM — the traps").

No assertions in the test-framework sense. The probe **prints**; the human reads.

### Step 6 — Run it

```bash
.venv/bin/python <gitignored>/probe_<topic>.py <chromedriver-path>
```

If determinism matters, run with `ATTEMPTS = N` and read all N lines. If asymmetry between browsers matters, write **two** probes (one for each
driver) and run both. Don't fold them into one if it complicates the code path — readability of the probe is the readability of the finding.

### Step 7 — Read the output, write the finding

The output is the answer. Read it. Phrase the finding in one or two sentences with the empirical numbers:

- "Chrome stays on `/history` after `back()` post-logout (4/4 attempts), and a forced `refresh()` then redirects to `/` — confirms a BFcache hit on a
  `no-store` page."
- "The sidebar Logout link works 5/5 in clean Chrome with the password manager off. The 'jQuery dispatch race' comment is wrong; it was the breach
  modal misdiagnosed."
- "`/history` returns `Cache-Control: no-store, no-cache, must-revalidate` on a logged-out GET — the SUT does the right thing server-side; Chrome's
  BFcache restores anyway."

If the output is indeterminate, the probe is not done. Tighten the question, tighten the target, run again.

### Step 8 — Land the finding in a durable artifact

Read `references/land-the-finding-in-a-durable-artifact.md` before this step: it has the details.

### Step 9 — Delete the probe

Once the finding has landed:

```bash
/bin/rm <gitignored>/probe_<topic>.py
```

Leaving it around invites the next reader to revive the script rather than read the artifact that already answers the question. The probe has done its
job; the _answer_ is what matters.

## SPA / reactive DOM — the traps

Read `references/spa-reactive-dom.md` before you start: it has the details.

## Templates (reach for them; don't write from scratch)

1. Template A — single-shot browser probe
2. Template B — N-attempt determinism probe
3. Template C — login + post-login probe (use clean Chrome)
4. Template D — cross-browser probe
5. Template E — server-response probe (raw HTTP)
6. Template F — SPA content + network probe (Playwright)

Read `references/templates.md` before you start: it has the details.

## Rules — what a probe is, and isn't

- **A probe IS** — a one-off script, gitignored, no assertions, prints state, runs solo (not under `--workers`, not in CI), exercises the exact
  target, is deleted after the finding lands.
- **A probe IS NOT** — a test (no assertions, not in CI, not parallel-safe), a long-lived artifact (delete after), something to commit (gitignored), a
  vehicle for attack-shape inputs (per `CLAUDE.md` → "Security testing is functional and static — never active"), or a way to "see if a hack works"
  (the source-reading and exact-target rules apply).
- **Match the instrument to the question.** Selenium for production-interaction probes (exact target — mandatory). Raw HTTP for server responses only.
  Playwright or CDP for SPA-rendered content and network/timing observation. The wrong instrument yields a confident wrong answer — an un-waited
  `page_source` on an SPA "proves" an element missing when it simply hadn't rendered yet. See "Pick the tool for the question".

## Worked example

See `references/examples.md`.

## When to run this skill

- The user says: "probe X", "verify Y empirically", "let me run a quick experiment", "what does the page actually return?".
- Mid-investigation when you've stated `Fair point — I'm assuming. Let me verify empirically.` (per the `empiricism` skill).
- When a comment / docstring asserts a load-bearing SUT claim and `review-comment-drift` flagged it for re-verification.
- When `review-suite-stability` surfaces a surprise green or surprise red and the cause needs disambiguation.

## What this skill does NOT do

- It does not run the probe automatically on the user's machine — it produces the probe; the user (or downstream tool call) runs it.
- It does not add assertions to the probe. A probe prints; it doesn't pass/fail. If you want assertions, you want a test.
- It does not write the _finding_ into the durable artifact — the user (or a follow-up call) writes the comment / gap-inventory entry / spec-doc
  update. The probe gathers the evidence; the writing is a separate motion (see `empiricism`).
- It does not skip the deletion step. A probe that survives its finding is a probe that becomes stale and misleads.
