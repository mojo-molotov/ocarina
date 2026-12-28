# From the array to an Ocarina suite

How the solver output lands in an Ocarina repository:

- **Dataset module**: `src/tests/scenarios/<feature>/datasets/<name>.py` exporting a frozen `Case` (`@dataclass(frozen=True)` or `NamedTuple`) and
  `Sequence[Case]` tuples:
  - Keep **`POSITIVE_<NAME>_CASES: Sequence[<Name>Case]`** and **`NEGATIVE_<NAME>_CASES: Sequence[<Name>Case]`** cleanly separated (they have
    different oracles and often live in separate suites or separate expected-outcome assertions!).
- **Constants discipline (`CLAUDE.md`)**: Every categorical literal (`facility`, `program`, `role`, etc.) MUST reference typed constants (`Final` /
  `Literal`) from `src/constants/`, never raw duplicated strings.
- **Deterministic test naming (`_test_name(case)`)**: Human-readable, stable names encoding the key parameters (and optional `PW-01` / `PW-NEG-01`
  tag) so `write-test-strategy` §5 and CI reports stay legible.
- **Oracle derivation & `KnownGapError`**:
  - Each row in the surfaced review table includes an **Expected Outcome / Oracle** column (`PASS — <expected UI/state>`,
    `PASS (unhappy path) — <expected rejection>`, or `INTENTIONAL FAIL — <gap ref>`).
  - If a generated combination exposes an undocumented SUT defect, **do not silently flip the oracle** — verify via `empiricism`, document in
    `IDENTIFIED_GAPS.md`, and pin with a dedicated non-transient `KnownGapError` subclass in its own gap scenario rather than mixing intentional fails
    into a green positive pairwise suite.
- **Strict Separation of Axes (Do Not Conflate)**:
  - **Input data combinations** → deterministic pairwise `Sequence[Case]` (this skill).
  - **Form-submission interaction paths** (click button vs Enter-on-input) → probabilistic POM `_*_dispatchers` (`review-submit-dispatchers`). Do NOT
    add a `SubmitMethod` column to every data IPM unless explicitly hunting a submit-path interaction bug.
  - **Browsers / OS** → CI execution matrix (`write-test-strategy` §9, `fail-fast: false`). Never collapse a small 2–3 browser CI matrix using
    pairwise; only apply pairwise to environment matrices when `(OS × Browser × Viewport × Locale)` genuinely exceeds CI capacity and the user
    approves.
