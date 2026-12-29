---
name: design-pairwise-datasets
description:
  'Design a compact dataset for a form, filter or configuration with 3 or more interacting parameters: model, constraints, then a covering array
  computed and proved by a script. Use when asked for pairwise, combinatorial or t-way tests, or when case combinations explode. Skip for step order
  and for 1 or 2 fields.'
---

# Design pairwise datasets

You model the inputs, a script computes the rows, a human approves both. A covering array contains every pair of values (strength 2) at least once, in
far fewer rows than all the combinations.

**Never write a covering array by hand.** Run `scripts/pairwise.py` and show its proof.

## Step 0 — Is pairwise the right tool?

Read the FRD, the page objects, the existing `datasets/`, `CLAUDE.profile.md` and the risk matrix if there is one. Then:

| Situation                                                         | Do                                                  |
| ----------------------------------------------------------------- | --------------------------------------------------- |
| 1 or 2 parameters, or 12 valid combinations at most               | All the combinations, in a plain `Sequence[Case]`   |
| The order of the steps is what matters                            | State transitions, or `incoherence-attack-ideation` |
| The parameters do not influence each other                        | Each value once                                     |
| A contract or a regulation asks for everything                    | All the combinations                                |
| 3 or more interacting parameters, more than 12 valid combinations | Continue                                            |

If pairwise is the wrong tool, say so, name the right one and stop.

## Step 1 — Draft the model

Read `references/modeling-guide.md` before this step, and `references/model-format.md` for the file. Write `<name>.ipm.json`:

- parameters and values that the FRD or the deployed app really has, cut into classes and boundaries;
- constraints, each with its source;
- invalid values, apart from the valid ones;
- a strength of 3 only for the few parameters that carry the highest risk;
- the rows of the existing dataset as seeds, so that the tests already in the CI keep their data.

## Step 2 — Gate 1: the human approves the model

Show the parameters, the values, the constraints with their sources, the seeds and the number of combinations. Send ambiguous rules to
`review-spec-gaps`. **Stop and wait for the approval.**

## Step 3 — Compute and check

Run `scripts/pairwise.py --input <name>.ipm.json --format markdown`. Read the proof: 100% of the feasible tuples, no violated constraint, seeds kept,
one invalid value per negative row. Read the impossible combinations too: one that looks possible means that a constraint is too strict.

If the proof fails, correct the model. Never correct the rows: removing one by hand breaks the coverage without a sign.

## Step 4 — Gate 2: the human approves the rows and their expected outcomes

Read `references/ocarina-mapping.md` before this step. Fill the "Expected outcome" of each row from the FRD, or from a check with `empiricism`. Show:

- both tables, valid and negative;
- the number of rows against the number of valid combinations;
- what is not guaranteed: faults that need more values together than the strength;
- the Python dataset that you propose.

**Nothing runs against the live app before this approval.** Without anyone to approve, leave the dataset as a proposal and work on something else:
never run first and ask afterwards.

## Step 5 — Hand over

Once approved: the dataset file and its wiring, the lint and type checks of the project, then `write-test-strategy` for the coverage table.

## Hard rules

- The expected outcome never comes from what a buggy app does today. A defect found this way goes to the gap inventory, with its own test.
- One invalid value per row: with two, the app rejects the first and the second is never tested.
- No attack payload among the values. Invalid means empty, out of range, wrong format.
- Submit paths (click, Enter) belong to the random dispatchers, browsers to the CI matrix. Neither is a parameter of the model.
- Surface, don't apply: no commit, no existing dataset overwritten without an approval.
