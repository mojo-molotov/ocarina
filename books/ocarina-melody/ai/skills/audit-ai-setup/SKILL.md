---
name: audit-ai-setup
description:
  'Audit the health of an Ocarina suite and its AI setup: outdated skills or context, missing profile, contradicting documents, dead code, broken CI
  artifacts. Use when joining a suite, before a PR that touches tests, or every few weeks. Skip for installing or repairing (`setup-environment`).'
---

# Audit the AI setup of a suite

Lint and type checks do not see a dead page object, a retracted defect that the FRD still claims, or an agent that works with last month's rules. This
audit does. It reads, reports and stops.

## Step 1 — Run the checker

```bash
python scripts/suite_gardener.py --root <suite> --format text
```

It takes less than a second, runs no test and changes nothing. **Zero findings is not a proof** of a healthy suite. Each finding has a `Fix:`. The
rules, and how to accept a finding with a reason, are in `references/suite-gardener.md`.

## Step 2 — Compare the skills and the context with the Holy Book

| Question                                                | How                                                                             |
| ------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Are the installed skills up to date?                    | `diff -rq <holy-book>/ai/skills <installed skills folder>`                      |
| Is the generated `CLAUDE.md` or `AGENTS.md` up to date? | Run `assemble_context.py` of `setup-environment` with `--dry-run`, and compare  |
| Does it have the right adapter?                         | The adapter in `CLAUDE.local.md`, against the test factory that the suite calls |
| Did someone edit the generated part?                    | The same comparison shows it                                                    |

Update the clone of the Holy Book first, or say how old it is.

## Step 3 — Check the engagement profile

The SUT is not an open public demo and `CLAUDE.profile.md` is missing? **This is the first finding of the report**: the agent works with the widest
rights. Propose `profile-environment`.

If the file exists, compare it with what the repository shows: a source clone although the source is closed, secrets in `src/constants/`, real-looking
personal data in a dataset.

## Step 4 — Compare the documents with each other

Take each known gap and follow it through the gap inventory, the FRD, the strategy document, the test and `BACKLOG.md`. Report each contradiction with
both places. The checker finds the wrong references; you find the wrong claims.

## Step 5 — Find the audits that never ran

Search the git history, the PRs and the reports for a trace of each `review-*` skill. No trace is not a proof: ask. Propose the two or three audits
that fit the suite's age and size, not the whole list.

## Step 6 — Report

```markdown
# Audit of the AI setup — <suite>, <date>

**Verdict:** <healthy | needs care | not safe to continue>, because <one sentence>.

| Finding | Where | Why it matters | Next step |
| ------- | ----- | -------------- | --------- |

**Not checked:** <what, and why>
```

Most serious first: the profile, then the CI artifacts and the gap tests, then the contradictions, then the dead code. **Stop there.** The user picks
what to fix, and the skill for it.

## Optional patterns

Three habits that some suites need: short decision records, a wiki for a scattered SUT documentation, and a regular reading of the CI results. Propose
one only when its problem exists. See `references/optional-patterns.md`.

## What this skill does NOT do

- It does not fix, install or regenerate anything.
- It does not run the tests, and does not call the SUT.
- It does not replace the `review-*` skills: it says which ones to run.
