---
name: persistence-attack-ideation
description:
  "Harden access, permission and auth tests by insisting as a stubborn user would: repeated attempts, forced clicks, refreshes, several tabs. Use when
  asked to harden access tests, or check that rate limits, disabled buttons and auth redirects really hold. Skip for guessing other users' URLs
  (`lateral-resource-ideation`)."
---

# Persistence-attack ideation — hardening through legitimate insistence

A black-hat ideation skill, third in the trio with `business-logic-vulnerability-ideation` (volume / aggregate harm) and `incoherence-attack-ideation`
(impossible combinations). This one is narrower:

> _Take an existing test that observes a permission, an access gate, a disabled state, or an auth redirect — and ask what happens when the user simply
> refuses to accept the SUT's answer the first time._

Polite tests confirm the gate works on a single attempt. Persistent tests confirm the gate works under **insistent legitimate retry**: rapid clicks on
a "disabled" button, repeated URL access via the address bar, multi-tab parallelism, back-button replay, refresh-spam. These are the actions a
real-but-determined user takes through a normal browser. They expose SUTs that _look_ secure but rely on the user being polite.

The skill's output is hardening proposals: for each existing access-style test, the additional insistence dimensions worth adding (or worth filing as
adjacent new tests).

## The hard line (same as siblings)

In scope:

- The user types a URL into the address bar. Legitimate.
- The user clicks a visible button — even one styled as disabled. Legitimate (the click is dispatched; whether it's _handled_ is the SUT's problem).
- The user presses Enter on a focused form. Legitimate.
- The user opens N tabs of the same URL. Legitimate.
- The user hits Refresh / Back / Forward repeatedly. Legitimate.
- The user submits the same form many times in succession. Legitimate.

Out of scope (per `CLAUDE.md` → _"Security testing is functional and static — never active"_):

- Forging an auth token in DevTools and pasting it into a cookie. Out — that's a protocol-level trick.
- Disabling JavaScript via DevTools to bypass a client-side gate. Out — that's an active-security technique even though DevTools is a normal browser
  feature; the _intent_ crosses the line.
- Editing the DOM via DevTools to enable a disabled button. Out — same reason.
- HTTP-level retry tooling (curl loops, brute-force frameworks). Out.
- Injection-shaped payloads anywhere. Out.

The line: **the user interacts through the rendered UI only**. The button is clicked by issuing a click event through the browser's normal dispatch on
the visible page. The URL is opened by typing into the address bar. No DevTools, no DOM editing, no protocol layer.

## The seven insistence dimensions

For each existing access / permission / auth test, walk these seven dimensions and ask: _does the test cover this insistence shape?_

1. Repeated identical attempt
2. Forced UI interaction with a disabled element
3. URL-typed direct access (bypassing UI gating)
4. Back / forward / refresh insistence
5. Multi-tab parallelism
6. Pre-emptive submission (form filled, gate not yet open)
7. Persistent state replay

Read `references/insistence-dimensions.md` before you start: it has the details.

## Attack tree

Render the surfaced catalogue as a Mermaid **attack tree**: the root is the gate under pressure, the middle layer is the seven insistence dimensions
above (one branch each), the leaves are the concrete retry scenarios. It belongs in the skill's surfaced report (its Markdown deliverable, not the
repo) — never commit it; the durable artifacts are the scenarios.

Read `references/attack-tree.md` before you start: it has the details.

## Procedure

### Step 1 — Inventory existing access / permission / auth tests

```bash
grep -rn "login\|auth\|logout\|permission\|access\|history\|redirect" src/tests/scenarios
```

For each test found, capture: name, what gate it verifies, which of the seven insistence dimensions (if any) it already exercises.

### Step 2 — Walk the seven dimensions per test

For each (test × dimension) pair, ask:

- Is this dimension already covered? (Some are — the project's BFcache work covers §4 partially.)
- Is the dimension _encodable_ through the normal UI (no DevTools tricks)?
- Is the harm meaningful — does it matter to the business?
- Does the FRD even define expected behaviour? (Often it doesn't — `review-spec-gaps` territory.)

### Step 3 — Cross-check against the hard line

Per dimension and per proposal: does encoding it require anything beyond normal UI interaction? If yes — drop. The hardening lens is about
_insistence_, not about reaching past the UI.

### Step 4 — Cross-check against existing artifacts

- Already encoded? Silent.
- Already in the gap inventory? Cross-reference.
- Adjacent to a `review-spec-gaps` finding? Note the linkage — the FRD often won't define what the hardened behaviour _should_ be, so this is also a
  spec-gap pass.
- Adjacent to a `business-logic-vulnerability-ideation` or `incoherence-attack-ideation` finding? Note overlap.

### Step 5 — Surface the hardening proposals

Use the template and the rules in `references/report-template.md`.

### Step 6 — Stop. The user decides.

Each proposal resolves as:

- **Encode** — `empiricism` to verify, then `extend-coverage` to author.
- **Defer** — record for the next coverage push.
- **Discuss** — many hardening behaviours are product decisions (does the team _want_ the SUT to lock the account after 20 wrong-password attempts?).

## Hard rules

- **UI-only.** No DevTools editing, no DOM manipulation, no JavaScript console use. Address bar, buttons, forms, browser history controls — that's the
  surface.
- **Insistence is the lens.** Each dimension is "what if the user does this _more_ than the polite test does?". If the proposal is "what if the user
  does something _different_", it's `business-logic-vulnerability-ideation` or `incoherence-attack-ideation` territory.
- **A button click is legitimate even when the button looks disabled.** The browser dispatches the click; whether the page handles it is the SUT's
  responsibility. The hardened test confirms the SUT's enforcement, not the CSS.
- **No rate-limit _bypass_ attempts.** The hardened test confirms the rate-limit _exists_ (or surfaces that it doesn't). It does not try to evade an
  existing rate-limit through clever timing — that crosses the line.
- **Spec gaps are expected.** The FRD usually doesn't define hardened behaviour. Cross-referencing `review-spec-gaps` is part of the motion.
- **Verify before asserting.** A hardened test that _asserts_ "the 21st login attempt is locked out" needs `empiricism` to observe the SUT's current
  behaviour before encoding the assertion.

## When to run this skill

See `references/when-to-run-this-skill.md`.

## What this skill does NOT do

- It does not encode the tests. Use `empiricism` + `extend-coverage` after the user picks proposals.
- It does not propose DevTools manipulation, DOM editing, console-based bypass, or any technique beyond normal UI interaction.
- It does not produce injection payloads, brute-force tooling, or active-security techniques. Hard rule.
- It does not file the gap inventory entries directly. Cross-references are recommended; entries are a follow-up via `update-frd-and-tests`.
- It does not run anything against the SUT. Static ideation only.
- It does not assess whether the SUT _should_ enforce a given gate harder — that's a product decision, not a test decision.
