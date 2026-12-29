---
name: bfcache-exposure-ideation
description:
  'List the places where Back, Forward or a restored tab can show sensitive pages after logout, expiry, a role switch or a deletion, with a UI-only
  test shape for each. Use when auditing back-button or BFcache exposures, or hardening navigation-related access tests. Skip for guessing URLs
  (`lateral-resource-ideation`).'
---

# BFcache-exposure ideation — what's reachable via Back after an access change?

A black-hat ideation skill, sibling to `business-logic-vulnerability-ideation`, `incoherence-attack-ideation`, `persistence-attack-ideation`, and
`permission-appropriateness-audit`. This one is laser-focused on a single mechanism:

> _The browser's back-forward cache (BFcache) keeps the previous page **as it rendered**. After an access-changing event — logout, expiry, role switch
> — the server-side state has moved on, but pressing Back can restore the pre-event render. Whatever was on that page is now exposed._

The project already has one BFcache finding: `§B-BROWSER-1` in the gap inventory, with the dedicated `BackForwardCacheExposureError` exception and the
Chrome-vs-Firefox contrast pair. That finding is one _instance_ of a broader pattern. This skill systematically walks every access-changing event in
the SUT and surfaces every place the same pattern could expose data.

Same hard rule as the rest of the trio: functional, UI-only. Per `CLAUDE.md` → _"Security testing is functional and static — never active"_. The user
presses Back. The browser shows what it shows. The audit observes.

## What makes a BFcache exposure

Read `references/what-makes-a-bfcache-exposure.md` before you start: it has the details.

## The hard line

In scope:

- The user presses Back / Forward / Refresh / closes-and-reopens-tab / restores-tab. All legitimate browser primitives.
- The user reads what the browser renders. No DOM editing, no DevTools panels (except observationally — see `analyse-flakiness` / `write-a-probe` for
  diagnostic motions, kept separate from ideation).

Out of scope:

- Editing the BFcache state via DevTools. Out.
- Forging session tokens to "stay logged in past logout". Out.
- Server-side replay attacks. Out.
- Anything that requires reaching past the rendered page. Out.

The line: **the user navigates with browser controls; the audit observes what the browser displays.**

## The eight access-changing events to walk

For each event, ask: _immediately before this event, what page might be in the user's history? Is its content sensitive? Does Back restore it?_

1. Logout
2. Session expiry (server-side)
3. Role switch / impersonation end
4. Consent withdrawal
5. Record deletion
6. Save / cancel of a sensitive draft
7. Cross-tab logout (cross-context)
8. Tab restoration after browser restart

Read `references/access-changing-events-to-walk.md` before you start: it has the details.

## Attack tree

Render the surfaced catalogue as a Mermaid **attack tree**: the root is the exposure, the middle layer is the eight access-changing events above (one
branch each), the leaves are the concrete back-navigation scenarios. It belongs in the skill's surfaced report (its Markdown deliverable, not the
repo) — never commit it; the durable artifacts are the scenarios.

Read `references/attack-tree.md` before you start: it has the details.

## Procedure

### Step 1 — Enumerate the authenticated / role-gated / consent-gated pages

```bash
grep -rn -i "auth\|login\|role\|consent\|sensitive" src/pages
grep -rn -i "REQ-" the FRD | grep -i "auth\|access"
```

Build the list. For example, in <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>: every page reachable after `DEMO_USERNAME` login (history,
profile, appointment form, the booking confirmation).

### Step 2 — Walk the eight events × pages matrix

Read `references/walk-the-eight-events-pages-matrix.md` before this step: it has the details.

### Step 3 — Cross-check against existing artifacts

- Documented in `§B-BROWSER-1`? — cross-reference, don't duplicate.
- Encoded as a test? Most BFcache work in the project is around the `BackForwardCacheExposureError` exception flow. List which (page × event) combos
  are already covered.
- Adjacent `persistence-attack-ideation §4` (back/forward/refresh insistence)? — note the relationship; this skill focuses on the _single-Back
  exposure_, the sibling on _insistent_ navigation.

### Step 4 — Cross-check against the hard line

For each proposal: does the test shape require anything beyond pressing Back and reading the rendered page? If yes — drop.

### Step 5 — Surface the catalogue

Use the template and the rules in `references/report-template.md`.

### Step 6 — Stop. The user decides.

Each candidate resolves as:

- **Encode** — `empiricism` to verify the BFcache shape on the SUT's deployment (browser-version-sensitive — Chrome's BFcache eligibility rules
  change), then `extend-coverage` to author the assertion pair (Chrome-fail, Firefox-pass, mirroring the existing finding).
- **Discuss** — product/legal call. Some "exposures" are intentional (a typical e-commerce checkout flow's Back restores the cart on purpose).
- **Defer** — record for the next coverage push.

## Hard rules

- **Browser controls only.** Press Back, Forward, Refresh, reopen tab. Read the page. Stop. Any move past that surface drops the proposal.
- **Cross-reference `§B-BROWSER-1` aggressively.** The existing finding is the template for the assertion shape, the contrast-pair encoding, and the
  documented mechanism. New BFcache findings should mirror that shape.
- **Browser version matters.** Chrome's BFcache eligibility changes across versions (the project's documented finding holds at the time of writing —
  re-verify on bumps). When encoding, note the browser version observed.
- **Firefox usually contrasts.** The existing finding's Firefox side redirects on Back; if a new candidate behaves identically across browsers, that's
  itself worth surfacing.
- **No-storage attempts to _force_ BFcache.** Don't propose tests that manipulate `Cache-Control: no-store`, the BFcache eligibility flags, or any
  page-internal hack to make the cache hit / miss. The audit observes; the cache decides.
- **Per `CLAUDE.md`: security testing is functional and static — never active.** This skill's UI-only surface satisfies that. Never escalate to active
  techniques.

## When to run this skill

- After `§B-BROWSER-1` lands — generalise to other (page × event) combinations.
- A new authenticated page is added — does it have a logout-then-Back exposure?
- A new access-changing event is added (session timeout, role-switch, consent flow) — apply the lens.
- A Chrome version bumps in CI — re-verify the existing finding still holds (browser bump may flip eligibility) and re-walk the catalogue.
- Onboarding a contributor to the BFcache work — the catalogue is a useful map.

## What this skill does NOT do

- It does not encode tests. Use `empiricism` + `extend-coverage` after the team picks candidates.
- It does not run probes. Use `write-a-probe` for the BFcache observation if a candidate's behaviour is unclear.
- It does not propose DevTools manipulation, DOM editing, eligibility-flag tricks, or any active-security technique.
- It does not produce attack payloads.
- It does not file the gap inventory entries directly. Cross-references are recommended; entries are a follow-up via `update-frd-and-tests`.
- It does not assess whether an exposure is _acceptable_ — that's a product / legal / compliance call. The audit surfaces; the team decides.
