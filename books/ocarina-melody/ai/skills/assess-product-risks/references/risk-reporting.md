# Report by risk

## Risks × Tests Traceability Matrix (Book Fig. 2.3 & Fig. 2.4)

When a suite maintains a PRISMA risk matrix (e.g., `RISK_MATRIX.yaml` / `.md`):

- Map every test (scenario / suite / tag) to one or more risk items (`RI-01`…).
- Cell execution statuses:
  - `✓` — executed and passed
  - `✗` — executed and failed (defect / intentional gap materialized)
  - `?` — not yet executed / skipped
- **Closure & Reopening Rule (p. 54–55)**:
  - On day 1 of execution, **all risks are open**.
  - A risk is **closed (`✓`)** if and only if **all** linked tests across the required scope pass.
  - If a regression test later fails, the linked risk **automatically reopens (`✗`)** — and the report highlights _"closed -> reopened (regression)"_
    directly to stakeholders.
  - Any single `✗` or `?` immediately exposes which exact test(s) block closing a high-priority risk.

## Minimalist Executive Risk Status Report (Book Fig. 2.5, p. 55–56)

Follow PRISMA's _"Less is more"_ rule for stakeholder reporting (detailed defect logs stay secondary / on demand):

```markdown
| Risk ID | Risk Item (business language)    | Quadrant / Level | Status | Blocking tests / evidence                      |
| :------ | :------------------------------- | :--------------- | :----: | :--------------------------------------------- |
| `RI-01` | <failure mode + business impact> | Q1 (Critical)    |   ✓    | All 3 linked tests passed (DOCX proofs)        |
| `RI-02` | <failure mode + business impact> | Q1 (Critical)    |   ✗    | `test_4` (FAIL), `test_5` (FAIL), `test_7` (?) |
```

- Optional **risk burn-down chart** (Mermaid `xychart-beta` or milestone trend of open risks over runs) for Agile teams.
- **Expert Witness 3-State Release Statement** (Book p. 5–6, 56):
  1. **Mitigated risks (with evidence)**: _"We executed these tests; these product risks are addressed."_
  2. **Materialized risks (defects proven)**: _"There is evidence that these features fail / these risks materialized."_
  3. **Residual unverified risks (no evidence)**: _"These risks remain open because tests were not run or are not planned."_
  - Explicit framing: **testers and AI agents never sign off a release** — they hand evidence to stakeholders so stakeholders make an informed release
    decision (even under a _Classic Squeeze_).

## Iterative Risk Review — 5 Questions & 7 TMMi Triggers (§2.5, p. 51–52)

Product risk analysis is never one-shot. Document and wire these into `assess-product-risks` and `update-frd-and-tests`:

**Five periodic review questions (per risk item, p. 51):**

1. Was the identified product risk estimated accurately?
2. Have the planned risk-mitigation actions (e.g., test execution) been carried out?
3. What were the effects of those actions and test results?
4. Should new actions be considered (e.g., adding deeper tests or reducing over-tested low-risk coverage)?
5. Can this product risk be removed from the active list?

**Seven TMMi triggers requiring a risk-matrix refresh (p. 52):**

1. New or changing requirements (FRD / spec updates).
2. Discovery of business-critical areas omitted during initial analysis.
3. Test results revealing unexpectedly defect-prone areas or unexpected defect types (clusters in `IDENTIFIED_GAPS.md` / `review-report`).
4. Early test/review results (document reviews, component tests) significantly better or worse than expected.
5. Regression risk introduced by defect fixes.
6. Changes in the software development approach (new tech, staffing, schedule squeeze).
7. Lessons learned from quality issues encountered in the project.

## Good Enough Testing, Court-of-Law Analogy & DDP Metric (White Paper §3, Book p. 140)

- **Four criteria of "Good Enough" for release (Bach / PRISMA §3, p. 4–5)**:
  1. The product delivers sufficient benefits;
  2. It has no critical problems;
  3. Its benefits sufficiently outweigh its non-critical problems;
  4. All things considered, delaying release to improve it further would cause more harm than good.
- **Court-of-Law analogy (p. 5–6)**: _Accused_ = SUT · _Judge_ = Project Manager · _Jury_ = Stakeholders · _Expert Witness_ = Tester / AI Agent
  (objective, detached, explains evidence and possible inferences, refuses to pass judgment).
- **Effectiveness KPI — Defect Detection Percentage (DDP, Book p. 140, Graph 4.1)**:
  - `DDP = defects_found_in_phase / (defects_found_in_phase + defects_found_after_phase)` (ISTQB definition).
  - Track across releases when defect data exists to validate whether PRISMA risk prioritization improves early high-severity defect capture (book
    case study: +10% DDP with shorter test execution lead time).
