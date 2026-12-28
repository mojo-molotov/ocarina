# Differentiated test approach

### Quadrant Numbering & System-Test Ordering

_(Note: the book uses two numbering conventions — Fig. 3.11/3.12/4.1/4.3 number top-right as II and bottom-right as IV, whereas Fig. 3.13 numbers
top-right as I, bottom-right as II, top-left as III, bottom-left as IV. Standardize on **Fig. 3.13 canonical numbering** and ALWAYS display both axis
labels explicitly.)_

- **X-axis = Impact (Business Risk)**, **Y-axis = Likelihood (Technical Risk)**.
- **Test-level precedence rule (Fig. 3.11 vs 3.12)**:
  - **System / E2E tests (Ocarina)**: **Impact > Likelihood** -> priority order
    **`Q1 (High×High) -> Q2 (High Impact / Low Likelihood) -> Q3 (Low Impact / High Likelihood) -> Q4 (Low×Low)`**.
  - _(Component tests invert Q2/Q3 because technical risk dominates there.)_

### Complete Technique Map per Quadrant (Fig. 3.13 + Table 3.6 System/Acceptance)

Legend: `BVA` Boundary Value Analysis · `CEG` Cause/Effect Graphing · `CTM` Classification Tree Method · `ECT` Elementary Comparison Test · `EG` Error
Guessing · `EP` Equivalence Partitioning · `ET` Exploratory Test · `PCT` Process Cycle Test · `PIT` Program Interface Test · `RLT` Real Life Test ·
`SEM` Semantic Test · `STT` State Transition Testing · `SYN` Syntax Test · `UCT` Use Case Testing.

| Quadrant                                                         | Book Techniques (Fig. 3.13 & Table 3.6 System)                                                                                                                                                                                                                                                                                        | Ocarina Suite Translation                                                                                                                                                                                                                                                                                                                                        |
| :--------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Q1 — High Impact × High Likelihood** (Priority 1)              | `UCT (Basic, Alternative & Exceptional)`, Decision Tables / `CEG`, `EP & BVA`, `CTM (All Combinations)`, `STT (>= 1-Switch)`, `PCT (>= TM2)`, `PIT`, `ECT`, `ET (Additional only)` · Table 3.6: Decision tables, test-design review with stakeholders, **full re-execution on retest**, automated regression, requirements inspection | Dedicated feature campaign + **smoke gate** if blocking; data-driven suites + random submit dispatchers; black-hat ideation (`incoherence-attack-ideation`, `persistence-attack-ideation`, `business-logic-vulnerability-ideation`, `bfcache-exposure-ideation`, `lateral-resource-ideation`); full multi-browser matrix + DOCX proofs; full suite re-run on fix |
| **Q2 — High Impact × Low Likelihood** (Priority 2 in System/E2E) | `UCT (Basic, Alternative)`, `EP`, `CTM`, `PCT (TM1)`, `ET` · Table 3.6: Equivalence partitioning, review inside test team, isolated retest, informal requirements review                                                                                                                                                              | Solid happy + unhappy path scenarios + smoke gate for vital entrypoints + DOCX proofs; skip exhaustive combinatorial matrices unless defects emerge                                                                                                                                                                                                              |
| **Q3 — Low Impact × High Likelihood** (Priority 3 in System/E2E) | `UCT (Basic & Exceptional)`, `BVA`, `EP`, `STT (0-Switch)`, `CTM`, `SYN`, `SEM`, `PIT`, `ET`, `RLT`                                                                                                                                                                                                                                   | Defect-cluster hunting (_defects clump together_); targeted validation/boundary tests + `Watcher` + `analyse-flakiness`; technical code/spec reviews without over-investing in heavy POM maintenance                                                                                                                                                             |
| **Q4 — Low Impact × Low Likelihood** (Priority 4)                | `UCT (Basic)`, `CTM (Class Coverage)`, `ET`, `RLT`, `EG` · Table 3.6: No testware review, isolated retest, admission/smoke check only                                                                                                                                                                                                 | Minimal nominal coverage, deferred, or light exploratory; first area to cut under _Classic Squeeze_                                                                                                                                                                                                                                                              |

### Non-Technique Differentiation Levers (§3.9.2, p. 117–121)

Because up to 70% of teams do not differentiate by formal design techniques alone, also vary:

1. **Static reviews/inspections**: deeper technical reviews for high-Likelihood items; business/user walkthroughs for high-Impact items.
2. **Test-design kickoff meeting**: short brainstorming kickoff (end user + senior tester + dev) for Q1/Q2 risks only.
3. **4-tier test-design review** (p. 119): Critical -> formal review with business + dev stakeholders; High -> formal review inside test team; Medium
   -> peer tester review; Low -> self-review only.
4. **Documentation detail**: rich, formal, regression-ready specs for Q1; lightweight/high-level notes for Q4.
5. **Independence & Pesticide Paradox**: separate test author from executor for high risks; rotate testers occasionally so the SUT does not become
   "immune" to one senior tester's habits.
6. **Retest vs Regression**: full procedure re-run for Q1 vs isolated step retest for Q2–Q4; add defect-finding tests for Q1/Q2 into regression;
   optionally keep **2 matrices** (new features vs regression).
7. **Differentiated exit criteria** + **feedback to dev** (if dev mitigates a high risk via senior staffing or architecture change, re-run PRISMA
   partially — welcome the update!).

### Shallow-then-Deep Fallback (White Paper p. 12)

When the SUT is unknown, has no defect history, or source is closed (`profile-environment` = `closed`): run a broad, shallow exploratory pass across
the whole system first (core business flows + key failure modes) to surface defect clusters, then concentrate deep automation on the areas that bled.

## Combinatorial strength per quadrant

| PRISMA Quadrant                                                  | Combinatorial Strength in Ocarina                                                                                                                                                                                                               | Rationale                                                                                      |
| :--------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------- |
| **Q1 — High Impact × High Likelihood** (Priority 1)              | **Mixed-strength (`t=2` + `t=3` sub-models)** on highest-risk interacting parameter clusters (or `All Combinations` only when valid Cartesian is small / regulatory), plus **single-invalid negative matrix (`~`)** + random submit dispatchers | Matches NIST FTFI data (3-way reaches ~89%–99% fault capture) without full Cartesian explosion |
| **Q2 — High Impact × Low Likelihood** (Priority 2 in System/E2E) | **Pairwise (`t=2`)** via `design-pairwise-datasets` when a multi-parameter form/config exceeds ~12 valid combinations (replaces binary _"skip exhaustive combinatorial matrices"_ with pragmatic pairwise)                                      | High business impact justifies covering all 2-way input interactions cheaply                   |
| **Q3 — Low Impact × High Likelihood** (Priority 3 in System/E2E) | **Pairwise (`t=2`)** + focused **BVA & single-invalid negative cases (`~`)** on defect-prone/high-churn multi-parameter areas                                                                                                                   | Targets defect clusters without over-investing in 3-way matrices                               |
| **Q4 — Low Impact × Low Likelihood** (Priority 4)                | **1-way (_Each Choice_ / _CTM Class Coverage_)** or single nominal path only — **never invest pairwise here**                                                                                                                                   | First area to trim under _Classic Squeeze_                                                     |

## Other points from the book

- **Table 3.6 — Acceptance Test Guide (p. 122)** (complements System Tests):
  - _Low Risk_: Nominal use case only · Error guessing · Tested by testers · Isolated retest.
  - _Medium Risk_: Use cases · Exploratory testing · Tested by testers · Isolated retest · Technical requirements review.
  - _High Risk_: Use cases · Exploratory testing · **Tested with end users** · **Full test procedure re-execution on retest** · Technical requirements
    review · **User manual review**.
- **Factors influencing technique choice beyond risk (p. 113–114)**:
  - _Internal_: models used, tester knowledge & experience, expected defect types, available documentation, lifecycle model, lifecycle phase (new dev
    vs maintenance).
  - _External_: client/contractual requirements, system type (e.g., medical vs game), regulatory standards (e.g., IEC 61508 SIL 1–4 / DO-178B), time &
    budget.
  - _Commercial risk nuance (p. 113)_: quality-driven commercial risk favors **formal test design techniques**; time-to-market commercial risk favors
    **exploratory testing**.
- **Technique inclusion caveat (p. 117)**: formal techniques only partially subsume one another — **producing more test cases does not automatically
  mean a more effective technique**; effectiveness comes from defect-type coverage, not volume.
- **Concrete Agile quadrant differentiation example (Fig. 4.1, p. 130–131)**:
  - Q1 (High×High): formal test design + design review + tester pairs on module tests (strictest coverage, e.g., 100% statement / 70% decision).
  - Q2 (High Impact / Low Likelihood): formal test design + design review (e.g., 90% statement).
  - Q3 (Low Impact / High Likelihood): exploratory testing + module test support & review (e.g., 90% statement / 50% decision).
  - Q4 (Low×Low): exploratory testing only (e.g., 80% statement).
- **Test Process Improvement Manifesto (p. 126)**: _Flexibility over detailed processes · Best practices over templates · Deployment-oriented over
  process-oriented · Peer reviews over QA · Business-driven over model-driven._
