---
name: incoherence-attack-ideation
description:
  'Brainstorm sets of actions that are each valid but impossible together (two cities at once, two ages for one person), tested through the normal UI.
  Use when looking for logic incoherence, impossible-but-accepted scenarios or cross-form consistency gaps. Skip for volume or hoarding abuse
  (`business-logic-vulnerability-ideation`).'
---

# Incoherence-attack ideation — each step legitimate, the set impossible

A black-hat ideation skill, sibling to `business-logic-vulnerability-ideation` and bound by the same hard rules. The lens here is narrower and
sharper:

> _Where can a malicious user create a set of actions, each individually accepted by the SUT, whose **combination** violates a real-world constraint
> the SUT doesn't model?_

The SUT validates **per-form**. The attacker reasons **across forms / time / space / identity**. The gap between the two is the vulnerability. The
output is a catalogue of incoherence patterns and the test shape that would observe each.

## The hard line (inherited from `business-logic-vulnerability-ideation` and `CLAUDE.md`)

In scope:

- Every step is an action a real user can perform through the normal UI.
- Every input is a legal, non-injection value the form accepts.
- The harm is **business-shaped** (fraud, double-billing, audit-trail corruption, real-user denial).
- The detection question is _"does the SUT notice the contradiction?"_ — observable through normal browser interaction.

Out of scope:

- Forged tokens, replay attacks, protocol-level tricks. Out.
- Injection-shaped payloads. Out.
- Side-channel / timing oracle attacks. Out.
- Anything that requires raw HTTP rather than the UI. Out.

Per `CLAUDE.md` → _"Security testing is functional and static — never active"_. This skill respects the line by construction: every incoherence is
built from inputs the form will accept.

## The six incoherence dimensions

For ideation, walk these against the SUT's input model. Concrete examples for each — adapt to any SUT.

1. Temporal incoherence (same actor, overlapping times)
2. Spatial incoherence (same actor, infeasible travel)
3. Biographical incoherence (same actor, contradictory identity facts)
4. Causal incoherence (effect before cause)
5. Quantitative incoherence (sums / counts that can't be physically true)
6. Relational incoherence (relationships that contradict each other)

Read `references/incoherence-dimensions.md` before you start: it has the details.

## Attack tree

Render the surfaced catalogue as a Mermaid **attack tree**: the root is the impossible whole, the middle layer is the six incoherence dimensions above
(one branch each), the leaves are the concrete encodable scenarios. It shows at a glance which dimensions the SUT's data model can actually expose. It
belongs in the skill's surfaced report (its Markdown deliverable, not the repo) — never commit it; the durable artifacts are the scenarios.

Read `references/attack-tree.md` before you start: it has the details.

## Procedure

### Step 1 — Anchor on the SUT's data model

Read enough of the FRD to know what facts the SUT _stores about a user / booking / clinical record_. The incoherence dimensions only apply where the
SUT actually has data on both sides of the contradiction. If the SUT doesn't track location for bookings, §2 (spatial) doesn't produce encodable tests
— it produces a static observation ("SUT lacks the model").

Read `references/anchor-on-the-sut-s-data-model.md` before this step: it has the details.

### Step 2 — Walk the six dimensions against the SUT

For each dimension:

- Does the SUT have the fields needed to _express_ the incoherence? (If not → static observation, not encodable.)
- Is each step doable through the normal UI?
- Is the contradiction observable through the UI's response (rejection? warning? silent accept?)?
- Is the harm business-shaped?

If all yes: encodable candidate. If "SUT lacks the model" → static observation, still worth surfacing (the gap is the finding).

### Step 3 — Cross-check against existing artifacts

- Already in the suite? (Unlikely — this is a less-explored axis than saturation.) Silent if yes.
- Documented in the gap inventory? Cross-reference.
- Adjacent to a `review-spec-gaps` finding? Note the linkage — incoherence questions often surface as "the spec doesn't define what happens if…".

### Step 4 — Cross-check against the hard line

For each candidate: does encoding require anything beyond the normal UI + legal inputs? If yes → out of scope. The whole skill collapses if a single
scenario crosses the line, so this check is per-scenario.

### Step 5 — Surface the catalogue

Use the template and the rules in `references/report-template.md`.

### Step 6 — Stop. The user decides.

Each encodable candidate can resolve as:

- **Encode** — `empiricism` to verify the SUT's actual current behaviour, then `extend-coverage` to author the test (often as an intentional fail —
  the SUT likely doesn't detect the incoherence).
- **Discuss** — surface to stakeholders / spec authors before encoding. Incoherence detection is often a product decision, not a defect.
- **Defer** — record for the next coverage push.

Static observations don't get encoded. They feed `review-spec-gaps` ("the spec is silent on whether the SUT models X") or `update-frd-and-tests` (if
the team chooses to declare the model's bounds explicitly).

## Hard rules

- **Each individual step must pass the form's validation.** If a scenario requires a "non-legal" input, it's out of scope (and is just an injection
  attack in a clever costume).
- **The harm must be business-shaped.** "The database has a wrong row" is technical; "the patient gets a bill for a service they couldn't have
  received" is business-shaped.
- **The SUT data model gates encodability.** If the SUT doesn't track the dimension, you cannot encode the incoherence as a UI test — surface it as a
  static observation, not a test.
- **Don't blame the SUT for not modelling reality.** A SUT without a location model doesn't have a _bug_ in not detecting spatial incoherence — it has
  a _limitation_. The catalogue surfaces both, distinguished.
- **Don't sketch attack-shape payloads.** Per `CLAUDE.md`. Same line as the sister skill.
- **Cross-reference the spec.** Most incoherence scenarios collide with `review-spec-gaps` territory — they often surface "the spec doesn't say what
  happens" before they surface "the SUT does the wrong thing".
- **Verify SUT behaviour empirically before encoding.** A scenario whose test shape assumes "the SUT accepts B silently" needs `empiricism` first.

## When to run this skill

- Coverage planning sessions — what reality-contradictions could the product silently accept?
- After a `business-logic-vulnerability-ideation` pass — the two skills cover adjacent territory; running both gives a fuller adversarial map.
- When the product team is reviewing fraud / abuse stories — the catalogue is a discussion artifact.
- After a spec change that adds new identity / relationship / location fields — does the new model close any previously-undetectable incoherence?

## What this skill does NOT do

- It does not encode tests. Use `extend-coverage` / `empiricism` after the user picks scenarios.
- It does not verify SUT behaviour. Use `empiricism` / `write-a-probe`.
- It does not propose injection, brute-force, or any active-security technique. Out of scope by rule.
- It does not produce attack payloads. Even illustrative ones.
- It does not run anything against the SUT. Static ideation only.
- It does not assess whether the SUT _should_ model a given dimension — that's a product decision, not a test decision.
