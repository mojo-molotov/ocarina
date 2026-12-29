---
name: permission-appropriateness-audit
description:
  'Question whether the access each role has is appropriate, even when correctly enforced, and raise it as neutral questions. Use when asked to audit
  a permission matrix, find suspicious parity between roles, or review the access model. Skip for testing enforcement (`lateral-resource-ideation`,
  `persistence-attack-ideation`).'
---

# Permission-appropriateness audit — is the access right, even when enforced?

A static-review skill, sibling to `business-logic-vulnerability-ideation` / `incoherence-attack-ideation` / `persistence-attack-ideation`. Those three
look at _ways the SUT could be abused through legitimate UI_. This one looks at a quieter problem:

> _The SUT enforces exactly what the spec says. The question is whether the spec is appropriate._

A SUT can perfectly enforce a permission model that nobody on the team has read with fresh eyes since it was written. Two roles silently share access
to a sensitive resource; the access is enforced correctly per the matrix; the matrix itself is the issue. The audit reads the matrix (or, when there
isn't one, the implicit access surfaces in the FRD / tests / code) and surfaces appropriateness questions.

Same hard rule as the rest of the black-hat trio: this is **functional, static analysis**. Per `CLAUDE.md` → _"Security testing is functional and
static — never active"_. No bypass attempts, no probing, no active exploitation. Just careful reading.

## What "appropriate" means here

There's no universal answer to _should role A and role B share access to resource R?_ — appropriateness is a product / business / compliance / legal
decision. The audit's job is to **surface the question**, not to answer it. The deliverable is a list of _role × role × resource_ triples worth a team
conversation, with the rationale for surfacing each.

Read `references/what-appropriate-means-here.md` before you start: it has the details.

## The seven appropriateness lenses

For each lens, walk the SUT's access surface and surface the questions it produces.

1. Role-pair parity on sensitive resources
2. Cross-context role overlap
3. Access-level asymmetry vs role seniority
4. Read-all vs read-own boundaries
5. Write access where read suffices
6. Implicit roles not in the matrix
7. Resource-grouping leakage

Read `references/appropriateness-lenses.md` before you start: it has the details.

## Audit tree

Render the audit as a Mermaid **tree**: the root is the appropriateness question, the middle layer is the seven lenses above (one branch each), the
leaves are the open clarification questions you surfaced. It shows which lenses raised something and which came back clean. It belongs in the skill's
surfaced report (its Markdown deliverable, not the repo) — never commit it; the durable artifacts are the questions.

Read `references/audit-tree.md` before you start: it has the details.

## Procedure

### Step 1 — Locate the access surface

As a concrete example (see <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>): the FRD names only one demo user
role. The audit's output will be short — most of the seven lenses don't produce findings on a single-role SUT. **The first finding is therefore the
absence of a permission matrix itself**: surface that and note the audit's other lenses are ready for the next role.

For SUTs with a real matrix:

```bash
grep -rn -i "role\|permission\|access_level\|RBAC\|matrix" <project>/<spec dir>
```

Read the matrix (or the closest thing to one). Map: rows = roles, columns = resources, cells = access levels. If no explicit matrix exists, build one
from the FRD / test scenarios / source — that derived matrix is _itself_ worth surfacing (you've just discovered the spec doesn't model what the SUT
enforces).

### Step 2 — Apply the seven lenses

Read `references/apply-the-seven-lenses.md` before this step: it has the details.

### Step 3 — Cross-check against existing artifacts

For each surfaced question:

- Adjacent `review-spec-gaps` finding? Cross-reference.
- Already in the gap inventory? Cross-reference.
- Adjacent sibling-skill finding (`business-logic-vulnerability-ideation` etc.)? Cross-reference.

### Step 4 — Cross-check against the hard line

Per item: does the audit suggest _probing_ the SUT in any way (DevTools manipulation, request crafting, role-switching at the protocol level)? If yes
— drop. Static reading only. The deliverable is appropriateness questions; the SUT is never touched.

### Step 5 — Surface the appropriateness catalogue

Use the template and the rules in `references/report-template.md`.

### Step 6 — Stop. The user decides.

Each surfaced question resolves as:

- **Specify** — extend the matrix with a deliberate, justified entry (often: "this parity is intentional because <reason>"). A `update-frd-and-tests`
  motion if the FRD / matrix is the artifact.
- **Adjust** — change the access level. Then `extend-coverage` to author a test that observes the new boundary, and `empiricism` to verify the SUT
  honours the change.
- **Defer** — leave as an open question pending stakeholder / legal / compliance review.

The audit doesn't pick. It surfaces.

## Hard rules

- **Static reading only.** No probing, no DevTools, no role-switching attempts, no protocol-level investigations. The SUT is not touched.
- **Benevolent tone throughout.** Mirror `review-spec-gaps`. Appropriateness is a product question; the audit asks, doesn't declare.
- **No assertions about whether parity is _wrong_.** The audit surfaces the question; the answer is the team's. _"Is this intentional?"_ is the
  phrasing, not _"this is a privilege escalation"_.
- **Per `CLAUDE.md`: security testing is functional and static — never active.** This skill is the static-functional case. No bypass attempts, no
  exploit sketches.
- **Cross-reference `review-spec-gaps` aggressively.** Most permission-appropriateness questions also surface "the spec doesn't define this clearly".
- **One question, one team conversation.** Don't bundle ten questions into one item — each gets a discussion.

## When to run this skill

- The user introduces a multi-role access model.
- A new role is added to the matrix.
- A compliance / legal / audit milestone approaches and the team wants a fresh read.
- After a `review-spec-gaps` pass surfaces role-related ambiguities — this skill is the natural follow-up.
- Onboarding — the access model is the kind of thing that drifts silently, and a fresh-eyes audit is most useful right after a contributor reads the
  domain.

## What this skill does NOT do

- It does not bypass anything. The SUT is not touched.
- It does not encode tests. Use `extend-coverage` / `empiricism` after the team decides which questions to act on.
- It does not propose DevTools manipulation, role-switching tricks, or any active-security technique.
- It does not file the gap inventory entries directly. Cross-references are recommended; entries are a follow-up via `update-frd-and-tests`.
- It does not pick the answer to any appropriateness question. The audit surfaces; the team decides.
- It does not produce attack payloads. Even illustrative ones.
- It does not assess single-role SUTs deeply — for a single-role SUT the audit is brief (no matrix → surface that; lenses are ready when the role
  model grows).
