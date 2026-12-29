---
name: assess-product-risks
description:
  'Build a product risk matrix with the stakeholders (PRISMA): impact and likelihood kept apart, four quadrants, and a test approach for each. Use
  when asked for risk-based testing, a risk matrix, or what to test hardest. Skip for a quick solo effort estimate (`plan-test-effort`).'
---

# Assess product risks (PRISMA)

Find what could go wrong in the product, place each risk in a matrix of impact and likelihood, and decide how hard to test each quadrant. The method
is PRISMA, by Erik van Veenendaal.

**You facilitate, the stakeholders decide.** They own the risks. You prepare, compute, and show where they disagree.

## Quadrants

|        | Impact | Likelihood | Order for system tests |
| ------ | ------ | ---------- | ---------------------- |
| **Q1** | high   | high       | 1                      |
| **Q2** | high   | low        | 2                      |
| **Q3** | low    | high       | 3                      |
| **Q4** | low    | low        | 4                      |

Always write the two axes next to the number: books and teams number the quadrants differently.

## Step 1 — Choose the mode

| Context                                      | Mode                                                     |
| -------------------------------------------- | -------------------------------------------------------- |
| One or two people, sprints of 1 or 2 weeks   | Ranking: two ordered lists and a cutoff. **The default** |
| A small group that already knows the product | Direct placement: each person places each risk           |
| Several stakeholders, critical system        | Full: factors, weights and scores                        |

Read `references/modes.md` before a sprint session, a full assessment, or when several matrices are needed.

## Step 2 — List the people and the risks

1. List **all** the stakeholders. A forgotten stakeholder means forgotten risks.
2. Draft the risk items from the FRD, the gap inventory and the deployed app. 35 at most: group them beyond that.
3. Write each one in business words, with the failure **and** its consequence: "Booking is lost after payment: the clinic loses the patient".
4. Include the non-functional risks that can be tested.
5. Show the list and ask what is missing.

## Step 3 — Collect the judgements

Read `references/factors-catalog.md` before this step.

- **One factor at a time, over all the items.** Never one item at a time: the scores are relative. Ask which item is the highest, which is the lowest,
  then place the others between them.
- Ask for the reason behind each extreme score. Two people with different reasons often reveal an unclear requirement: send it to `review-spec-gaps`.
- You may fill in what can be measured, within the limits of `CLAUDE.profile.md`: changes in `git log`, size, defect history, unclear requirements.
  Without access to the source, leave those blank. **Never guess a score.**
- Humans give every impact score, and the likelihood scores about people and schedule.
- In full mode, two people at least for each factor, all with the same weight.

## Step 4 — Compute

Read `references/script-input.md`, write the input and run `scripts/prisma.py`. Never compute or place anything yourself.

## Step 5 — Settle the open points

Show the matrix and the list "To discuss". The first ones matter most. Record each decision with its reason, change the input and run the script
again. The stakeholders decide, not the average.

## Step 6 — Write the test approach

Read `references/differentiated-approach.md` before this step. For each quadrant, say which techniques, which reviews, which retest and which exit
criteria. **A matrix without this table changes nothing in the tests.**

Write everything in `RISK_MATRIX.md` as a proposal: the diagram, the risks in order, the approach, the decisions and the date. Then:

- `design-pairwise-datasets` for the forms with many parameters in Q1, Q2 and Q3;
- the ideation skills for Q1;
- `write-test-strategy` to link the tests to the risks.

## Step 7 — Keep it alive

Read `references/risk-reporting.md` for the reports by risk, the five review questions and the seven events that ask for a new pass. Review the matrix
at each milestone.

## Hard rules

- **Never multiply impact by likelihood.** A rare security breach (5 × 2) and a frequent cosmetic bug (2 × 5) would look the same.
- Always show the matrix, not only a table of numbers.
- Report by risk, not by number of defects.
- Testers and agents give the evidence. They never approve a release.
- Adapt the process to the project: the result matters, not the ceremony.
- Surface, don't apply: no file is committed without an approval.

If nothing is known about the app, start with a broad and shallow exploration, then assess again with what it showed.
