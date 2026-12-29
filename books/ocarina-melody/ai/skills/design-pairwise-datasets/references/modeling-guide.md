# Modeling guide

## Empirical Foundation — Why Pairwise / t-Way Works (NIST SP 800-142)

Source: D. Richard Kuhn, Dolores R. Wallace, Albert M. Gallo Jr., _"Software Fault Interactions and Implications for Software Testing"_ (IEEE
TSE, 2004) & Kuhn, Kacker, Lei, _NIST Special Publication 800-142: Practical Combinatorial Testing_ (Oct 2010).

Cumulative percentage of real-world software faults triggered by up to $n$-way parameter interactions (Failure-Triggering Fault Interaction — FTFI):

| Interaction Strength ($t$-way) | Medical Devices (FDA Recalls) | Web Browser (Mozilla) | Web Server (Apache) |
| :----------------------------- | :---------------------------: | :-------------------: | :-----------------: |
| **1-way** (Each Choice)        |              66%              |          29%          |         42%         |
| **2-way** (Pairwise)           |              97%              |          76%          |         70%         |
| **3-way**                      |              99%              |          95%          |         89%         |
| **4-way**                      |             100%              |          97%          |         96%         |
| **5-way**                      |             100%              |          99%          |         96%         |
| **6-way**                      |             100%              |         100%          |        100%         |

**Practical takeaway for Ocarina suites:**

- Pairwise (`t=2`) collapses exponential Cartesian products (e.g., $4^5 = 1\,024$ cases → ~19–22 cases; $3^4 = 81$ cases → ~9–11 cases) while
  capturing the majority (~70%–97%) of interaction faults.
- Raising a critical parameter subset to **3-way** via a **sub-model** (`{P1, P2, P3} @ 3`) bridges the gap to ~89%–99% without blowing up the full
  matrix.
- Pairwise is **never** a replacement for Equivalence Partitioning (EP), Boundary Value Analysis (BVA), State Transition Testing (STT), or
  exploratory/adversarial testing — it **operates on top of** well-chosen EP/BVA partitions.

## Critical Guardrails — Anti-Cargo-Cult Lens (Bach & Schroeder, 2004)

Source: James Bach & Patrick J. Schroeder, _"Pairwise Testing: A Best Practice That Isn't"_ (2004). Pairwise is a **heuristic**, not a silver bullet.
Encode all five failure modes explicitly as hard checks in `references/modeling-guide.md`:

1. **The Coverage Illusion**: A 10-row pairwise table covering 100% of pairs out of 1,000 combinations feels mathematically "complete", lulling teams
   into stopping early. Always report both `covering_array_size` and `valid_cartesian_size`, and state clearly what is _not_ guaranteed (`> t`-way
   interactions).
2. **Garbage-In IPM (Bad Partitioning)**: Pairwise only pairs the values you put in. If the IPM omits a critical boundary value, equivalence class, or
   hidden state variable, 100% pair coverage still misses the bug. **Always derive values via EP + BVA from the FRD/SUT first.**
3. **Hidden Constraints & Broken Matrices**: Real business forms have coupling rules (`IF [Country] == "FR" THEN [PostalFormat] == "5-digits"`).
   Ignoring constraints generates impossible/garbage test cases; manually deleting invalid rows afterwards **silently breaks pairwise coverage**.
   Constraints MUST be declared in the IPM and enforced by the solver.
4. **Higher-Order (>2-way) & Sequential Faults**: Multi-factor bugs requiring 3+ simultaneous conditions (e.g., specific user tier + discount code +
   tax-exempt region + specific payment method) escape 2-way testing. Mitigate via **mixed-strength sub-models** (`@ 3`) on Q1 high-risk parameter
   clusters, or **seeded** domain-known combinations.
5. **The Oracle Problem**: Generating 15 valid input rows is easy; **knowing the exact expected outcome of every row** is the hard part. Every
   generated row MUST carry an explicit expected oracle (derived from the FRD or verified empirically via `empiricism` / `write-a-probe` — **never**
   reverse-engineered from current SUT bugs to make tests pass!).

## Applicability Gate (Step 0 — When to Use vs When NOT to Use Pairwise)

Before building an IPM, the skill MUST run an explicit **Applicability Gate** and **refuse / recommend an alternative** when pairwise is the wrong
tool:

| Condition                                                                                                                                                                      | Verdict                                                                            | Recommended Alternative                                                                       |
| :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- |
| **< 3 interacting parameters** (e.g., 1 or 2 fields)                                                                                                                           | **Do NOT use pairwise**                                                            | Exhaustive Cartesian product (a 2-parameter pairwise table _is_ the full Cartesian product)   |
| **Valid Cartesian product ≤ 12** (e.g., small demo form like 3×2×2)                                                                                                            | **Prefer exhaustive** (unless CI budget is tight or used as a pedagogical example) | Simple `Sequence[Case]` covering all valid combinations directly                              |
| **Purely sequential / stateful workflow** (order of steps matters more than concurrent inputs)                                                                                 | **Do NOT use static pairwise**                                                     | State Transition Testing (STT), Process Cycle Testing (PCT), or `incoherence-attack-ideation` |
| **Parameters do not interact** (completely independent settings on unrelated pages)                                                                                            | **Do NOT over-model**                                                              | 1-way (_Each Choice_) / independent focused scenarios                                         |
| **Hard regulatory / contractual requirement for exhaustive coverage**                                                                                                          | **Do NOT reduce to pairwise**                                                      | Full Cartesian (`All Combinations`)                                                           |
| **≥ 3 interacting parameters, valid Cartesian > 12–15** (complex forms, search filters, pricing/booking rules, multi-role × multi-state feature matrices, configuration flags) | **USE pairwise (`t=2`)** — add `@ 3` sub-models on Q1 high-risk subsets            | Run `design-pairwise-datasets` + `scripts/pairwise.py`                                        |

## Complete Input Parameter Modeling (IPM) Discipline

Incorporates industry-standard PICT modeling extensions (Jacek Czerwonka, Microsoft, _Pairwise Testing in Real World_, `github.com/microsoft/pict`)
adapted to Ocarina's JSON/Python stdlib workflow:

1. **SUT-Grounded Parameter Discovery (No Category Priors)**:
   - Extract parameters strictly from the FRD, rendered UI/POMs (`src/pages/`), and existing `src/tests/scenarios/*/datasets/`.
   - Same hard rule as `write-test-strategy` §1 and `plan-test-effort`: **never invent parameters for features the SUT does not ship.**
2. **EP & BVA Discretization Before Modeling**:
   - Continuous/unbounded fields (dates, amounts, string lengths) MUST be discretized into concrete, human-realistic equivalence classes and
     boundaries (e.g., `visit_date`: `in_days(0)`, `in_days(7)`, `in_days(365)` — filtered by _"would a real user plausibly produce this?"_).
   - Keep domains compact (typically 2–6 representative values per parameter). Never dump raw unpartitioned value lists.
   - **Security hard line (`CLAUDE.md`)**: NEVER place active security attack payloads (SQLi, XSS, path traversal, token tampering) in an IPM.
     Functional negative values only (empty, out-of-range, wrong format, past date, unauthorized role via normal UI).
3. **Constraints / Forbidden Tuples**:
   - Express real SUT rules explicitly (`IF/THEN`, mutual exclusion, conditional availability) using primary canonical value names.
   - Every constraint must cite its source (FRD §, UI DOM behavior verified via `empiricism`, or user confirmation).
   - Never silently drop infeasible tuples — the solver must report them explicitly so the reviewer confirms they are truly impossible (not an
     over-strict constraint typo).
4. **Negative Testing — The Single-Invalid-Value Rule (`~` prefix, Czerwonka / PICT)**:
   - **Why**: Placing two invalid values in the same test row causes **input masking** — the SUT rejects on the first invalid field (e.g., HTML5
     `required` or server early-return) and never exercises validation of the second invalid field.
   - **Rule**: Mark invalid/negative values with `~` (or in `negative_values` in the JSON IPM).
   - The solver generates **two disjoint sets**:
     - `positive_cases`: 100% valid values only, covering all feasible `t`-way valid tuples.
     - `negative_cases`: **strictly 1 negative value per row**, paired with valid, constraint-satisfying values for all other parameters, covering
       every negative value (and optionally pairing each negative value with key valid states).
   - **Dummy / `N/A` Value Pattern**: When an option disables or hides downstream fields (e.g., `DeliveryMode = Pickup` hides `ShippingAddress`),
     model an explicit `"N/A"` value on `ShippingAddress` constrained by `IF DeliveryMode == "Pickup" THEN ShippingAddress == "N/A"`.
5. **Mixed-Strength Sub-Models (`@ 3`)**:
   - Default global strength `t = 2` (pairwise).
   - For high-risk interacting subsets (e.g., PRISMA Q1 clusters where 3 parameters jointly determine business logic or pricing), declare a sub-model
     `{P1, P2, P3} @ 3` so those parameters get full 3-way coverage while the rest of the matrix stays 2-way.
6. **Seeding (Regression & Suite-Evolution Stability)**:
   - Support mandatory seed rows for: (a) existing automated `Sequence[Case]` rows already in CI (so evolving the IPM adds new rows instead of
     churning/rewriting existing test names!), (b) smoke-gate cases, and (c) known historical bug-triggering combinations.
7. **Aliasing (`|` notation)**:
   - Represent equivalent display labels or synonymous values (`"Chrome | Chromium"` or equivalent valid format variants) as aliases of **one**
     canonical value so they rotate across rows without inflating matrix size.
   - **Rule**: Constraints ALWAYS reference the primary canonical value (first entry), never an alias.
