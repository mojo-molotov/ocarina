---
name: lateral-resource-ideation
description:
  'List IDOR-style exposures reachable from the address bar alone: neighbouring IDs, swapped resource types, query parameters, pagination. Use when
  auditing lateral access, brainstorming URL guessing, or hardening resource-access tests. Skip for roles that may have too much access by design
  (`permission-appropriateness-audit`).'
---

# Lateral-resource ideation — neighbouring IDs through the address bar

A black-hat ideation skill, sixth in the series with `business-logic-vulnerability-ideation`, `incoherence-attack-ideation`,
`persistence-attack-ideation`, `permission-appropriateness-audit`, and `bfcache-exposure-ideation`. The lens here is sharp and narrow:

> _The user has access to one resource. The URL that identifies it differs by a small, guessable change from the URL of a resource they shouldn't have
> access to. Does the SUT enforce access when the user makes that change in the address bar?_

This is the spirit of IDOR (Insecure Direct Object Reference), restricted by the project's hard rule to **URL-only manipulation through the normal
address bar**. No request interception, no custom headers, no curl, no proxy. The user types a URL; the browser displays what the SUT chooses to
return; the audit observes.

Per `CLAUDE.md` → _"Security testing is functional and static — never active"_. Typing a URL is a normal browser action; intercepting and rewriting an
HTTP request is not. The whole skill rests on that distinction.

## The hard line

In scope:

- Type a URL with a different ID into the address bar. Legitimate.
- Bookmark a URL while authenticated, open it later. Legitimate.
- Copy a URL someone else shared (or one the SUT exposed in an email / share button) and open it. Legitimate.
- Modify a query string in the address bar (`?id=1` → `?id=2`). Legitimate.
- Modify a fragment (`#section=mine` → `#section=other`). Legitimate.
- Drop a query parameter (`?private=true` removed). Legitimate.

Out of scope:

- Intercepting an HTTP request with a proxy. Out.
- Adding / modifying headers (Authorization, Cookie, Referer). Out — that requires DevTools / proxy / curl.
- Crafting POST bodies. Out — same.
- Using DevTools' Network panel to _replay_ a request with different parameters. Out — that's request crafting at the protocol level.
- Brute-forcing IDs at HTTP rate. Out.

The line: **the URL is typed (or pasted) into the address bar; the request is whatever the browser produces from that URL alone, with whatever
cookies/session the browser already has**. No additions, no rewrites.

## What "different identifier" means here

Read `references/what-different-identifier-means-here.md` before you start: it has the details.

## The seven lateral-access dimensions

For each, walk the SUT's URL surface and ask whether the dimension yields encodable scenarios.

1. Sequential ID enumeration
2. Predictable-pattern guessing
3. Resource-type lateral swap
4. Query-parameter scope expansion
5. Query-parameter constraint removal
6. Pagination beyond owned range
7. Fragment / anchor manipulation

Read `references/lateral-access-dimensions.md` before you start: it has the details.

## Attack tree

Render the surfaced catalogue as a Mermaid **attack tree**: the root is the lateral reach, the middle layer is the seven lateral-access dimensions
above (one branch each), the leaves are the concrete address-bar scenarios. It belongs in the skill's surfaced report (its Markdown deliverable, not
the repo) — never commit it; the durable artifacts are the scenarios.

Read `references/attack-tree.md` before you start: it has the details.

## Procedure

### Step 1 — Inventory URL-addressable resources

Read `references/inventory-url-addressable-resources.md` before this step: it has the details.

### Step 2 — Walk the seven dimensions × URLs

Read `references/walk-the-seven-dimensions-urls.md` before this step: it has the details.

### Step 3 — Cross-check against existing artifacts

- Already documented in the gap inventory? Cross-reference.
- Adjacent `review-spec-gaps` finding? Cross-reference — most lateral-access questions also surface as "the spec doesn't say what happens".
- Adjacent `permission-appropriateness-audit §6` (implicit roles) or `§7` (resource-grouping)? Cross-reference.

### Step 4 — Cross-check against the hard line

Per proposal: does the test shape require headers, intercepted requests, or anything beyond typing in the address bar? If yes — drop.

### Step 5 — Surface the catalogue

Use the template and the rules in `references/report-template.md`.

### Step 6 — Stop. The user decides.

Each encodable candidate resolves as:

- **Encode** — `empiricism` to verify, then `extend-coverage` to author. Expect: tests often present as _intentional fails_ until the SUT enforces
  row-level access, mirroring the project's gap-test discipline (intentional reds documented in the gap inventory + spec's known-bugs section).
- **Discuss** — many lateral-access boundaries are product decisions (sharing a public URL is fine; sharing a record URL with a non-recipient is not —
  team draws the line).
- **Defer** — record for the next coverage push.

Static observations don't get encoded; they feed `review-spec-gaps` or `update-frd-and-tests`.

## Hard rules

- **Address bar only.** Typing, pasting, bookmark-opening, share-link-opening. Nothing past that.
- **No header / cookie manipulation.** The browser sends whatever it already has. The test does not modify cookies, add Authorization headers, or
  intercept anything.
- **No DevTools-based replay.** Re-issuing a request from the Network panel with parameters changed is _protocol-level_; out of scope.
- **Opaque IDs are not a free pass.** A SUT that uses UUIDs is harder to enumerate, but the audit surfaces _whether opaqueness is the only barrier_ as
  a question for the team.
- **A "tailored" 403 response is itself a side channel.** Surface that observation when applicable — the audit asks both the access question and the
  response-shape question.
- **Per `CLAUDE.md`: security testing is functional and static — never active.** This skill respects the line by construction.
- **Cross-reference `review-spec-gaps`.** Most lateral-access questions also surface "the FRD doesn't define expected response when the ID isn't in
  the caller's scope".
- **Verify SUT behaviour empirically before encoding.** A scenario asserting "the SUT redirects on `/appointment/<other-id>`" needs `empiricism`
  first.

## When to run this skill

- Coverage planning for resource-access tests.
- A new resource type exposes IDs in URLs.
- A new query parameter is introduced and the team wants to vet its constraint behaviour.
- After a `permission-appropriateness-audit` surfaces ambiguous role-vs-resource access — this skill is the natural follow-up at the URL level.
- Onboarding a contributor — the catalogue maps the URL surface and the implicit protection assumptions.

## What this skill does NOT do

- It does not encode tests. Use `empiricism` + `extend-coverage` after the team picks proposals.
- It does not intercept, craft, or modify HTTP requests. No proxies, no curl, no DevTools replay.
- It does not run anything against the SUT. Static ideation only.
- It does not produce attack payloads, ID dictionaries, or enumeration tooling.
- It does not file the gap inventory entries directly. Cross-references are recommended; entries are a follow-up via `update-frd-and-tests`.
- It does not pick the team's protection model — the team decides where to enforce row-level access, where to rely on opaqueness, where to accept
  exposure.
