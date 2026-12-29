---
name: review-compartmentalisation-leaks
description:
  'Find URLs, selectors, credentials, timeouts and other literals written outside their canonical module, with where each should move. Use when asked
  to audit hard-coded values, constants, selector residence or separation of concerns. Skip for constants nothing uses (`review-dead-code`).'
---

# Review compartmentalisation leaks — literals that escaped their module

A static-review skill. The project enforces a compartmentalisation policy: certain kinds of literal _belong_ in a specific module and nowhere else.
URLs live in `src/constants/urls.py`. Credentials live in `src/constants/credentials.py`. Transient-error classifications live in
`src/constants/transient_errors.py`. Selectors live inside POMs only, never in scenarios or connectors. Magic numbers (timeouts, retry counts) sit in
named constants, not inline.

The policy supports the _"Use the constant"_ rule in `CLAUDE.md` and the _"Datasets are authoring decisions"_ rule by keeping authoring data under
deliberate control. A leak — a URL string typed inline in a scenario when it should be `LOGIN_URL`, a selector tuple instantiated in a connector
rather than read from its POM — is a silent erosion of that control.

The skill grep-walks each canonical module's residents and surfaces every off-residence occurrence. Static review only; never edits.

## The seven leak kinds

For each kind: what the canonical home is, what the leak looks like, how to spot it.

1. URL leak
2. Credential leak
3. Selector leak (POM internals leaking to scenarios / connectors)
4. Magic-number leak (timeouts, retry counts, limits)
5. Configuration leak (env-derived values inline)
6. Cross-layer leak (scenarios reaching past POM public surface)
7. Domain-string leak (user-facing strings outside their localisation / fixture home)

Read `references/leak-kinds.md` before you start: it has the details.

## Procedure

### Step 1 — Inventory the canonical modules

```bash
ls src/constants/
```

For the current project: `credentials.py`, `urls.py`, `transient_errors.py`, plus `__init__.py`. Note each module's purpose. If a leak kind has no
canonical module yet (e.g. messages), surface that as part of the audit — the missing module is itself a finding.

### Step 2 — Walk the seven leak kinds

```bash
python scripts/leaks.py --root <suite>   # in this skill
```

It lists candidates for kinds 1 to 6, and hides the values of credentials. Kind 7 (texts of the interface) needs a reader.

For each kind:

- Read its candidates.
- Filter false positives (comments, docstrings, test data that's _intentionally_ literal).
- Capture each true positive as `(file:line, leak kind, current value, recommended move)`.

### Step 3 — Classify each finding

- **Hard leak** — clearly violates the policy (URL hard-coded in a scenario when the constant exists). Recommend move.
- **Soft leak** — borderline (a magic number that arguably is self-explanatory). Surface for user judgment.
- **Missing-module leak** — leak exists because no canonical module exists yet (e.g. UI messages with no `messages.py`). Recommend creating the module
  before moving.
- **Intentional inline** — false positive (e.g. a test deliberately asserting against a literal value to detect drift). Don't propose a move.

### Step 4 — Cross-check against CLAUDE.md rules

For each finding, cite the supporting rule:

- "Use the constant" → URL / credential / magic-number leaks.
- "Datasets are authoring decisions" → magic-number / domain-string leaks (because they shape what tests observe).
- Existing POM / connector / scenario layering convention → cross-layer leaks.

### Step 5 — Surface the audit

Use the template and the rules in `references/report-template.md`.

### Step 6 — Stop. The user decides.

Each finding resolves as:

- **Move** — the user (or a follow-up edit motion) factors the literal into its canonical module.
- **Keep inline** — the user judges the leak is acceptable (e.g. truly one-off).
- **Create module** — the user creates the missing canonical module, then moves leaks into it.
- **Defer** — record for the next refactor pass.

## Hard rules

- **Static review only.** The skill surfaces; the user applies. Moving literals is authoring data — per the project's discipline, that's a user
  decision.
- **Batch fixes by leak kind in one PR.** A "URL hygiene" PR is easier to review than a mixed-bag refactor. The skill recommends the batching shape;
  the user implements.
- **Don't recommend creating a canonical module without surfacing first.** A new constants module is a project-shape decision (the project's memory
  notes: scope is the project only — confirm with the user before adding structure).
- **Distinguish hard, soft, missing-module, intentional inline.** Not every literal is a leak. The classification matters.
- **Cite the CLAUDE.md rule that justifies each finding.** Otherwise the audit becomes opinion.
- **Don't propose moving literals that exist for behavioural detection.** A test that intentionally asserts against a hardcoded `"Login failed!"`
  string to detect SUT drift is doing its job — moving it to a constant might hide future drift behind an import.
- **False positives are part of the audit.** Surfacing what was _checked and dismissed_ (briefly) shows the audit was thorough.

## When to run this skill

- Periodically as part of code-hygiene reviews.
- After a refactor that changed module structure — leaks often follow movement of code.
- Before a release — clean leaks make the changelog cleaner too.
- When adding a new kind of literal (a new credential, a new URL, a new domain string) — verify the new canonical home holds.
- Onboarding — a contributor's first PR is the highest-risk leak vector.

## What this skill does NOT do

- It does not edit any file. Static review surfaces; the user applies.
- It does not create new canonical modules unilaterally. Recommends; user decides.
- It does not audit non-leak refactor opportunities (rename, restructure, extract). Use other review skills for those concerns.
- It does not check semantic correctness — a URL constant pointing at the wrong URL is not a leak (it's a bug; outside this skill's lens).
- It does not run tests after recommending a move. Verifying the move didn't break anything is the user's motion.
- It does not include attack-shape literals anywhere. Per `CLAUDE.md` → "Security testing is functional and static — never active".
