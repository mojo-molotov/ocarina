# Modes and matrices

## Three Adaptive Modes + Multi-Matrix Scaling

### Mode A — PRISMA Ultra-Light (§4.2.2, default for solo/pair & 1–2 week sprints)

Zero numeric scores. Two variants:

1. **Ranking + Cutoff (primary)**:
   - List risk items (prepared from requirements/FRD or brainstorming).
   - Rank all risk items from highest to lowest **separately** for Impact and for Likelihood. Explicitly argue the relative order using a short agreed
     list of objective factors.
   - Apply a cutoff threshold (typically **50% or 60%**): top group = Major Impact / High Likelihood; bottom group = Minor Impact / Low Likelihood ->
     place directly into the 4-quadrant matrix.
2. **Direct Quadrant Placement (alternative)**:
   - Each participant independently places every risk item into one of the 4 quadrants, documenting factor-based rationale.
   - Facilitator collects placements and holds a short consensus session on divergences only.

### Mode B — PRISMA Agile / Sprint (§4.2.1)

- Risk items come from the upcoming sprint backlog / user stories.
- **1–2 week sprints**: use PRISMA Ultra-Light.
- **3–4 week sprints**: focused 2–3 hour session with the sprint team + external stakeholders -> outputs the 4-quadrant matrix + differentiated
  approach as a **1-page sprint test plan**.
- Enhance each quadrant with **Definition of Done (DoD) criteria** (Book Fig. 4.2 examples):
  - All task-board items complete (including reviews and docs);
  - All high- and medium-priority product risks mitigated;
  - All component/system tests executed and coverage criteria met;
  - All high- and medium-priority defects fixed;
  - Only minor residual defects remain, all at least in status `"Analyzed"`;
  - Regression tests executed cleanly; Product Owner demo done.

### Mode C — PRISMA Full (§3.2–3.9, multi-stakeholder / critical systems)

- **Granularity**: group requirements/quality attributes into **<= 30–35 uniquely identified risk items** (`RI-01`…), each linked to source docs (FRD
  / architecture) with a one-line business description.
- **Factor weights**: relative weight per factor: `1` (minor influence), `2` (normal influence), `3` (strong influence).
- **Value scales**: `1..3` (low/med/high), `1..5`, or preferred **`0, 1, 3, 5, 9`** (the `9` sharply discriminates truly high risks). Prefer objective
  measurable anchors over vague adjectives (e.g., `"< 5 interfaces"` vs `"medium"`).
- **Stakeholder assignment**: business roles score Impact; technical roles (architect, senior dev) score Likelihood. **>= 2 stakeholders per factor**
  (avoid single-person bias). **Never weight stakeholders** (all equal for psychological/political reasons).
- **Offline individual preparation (§3.6)**:
  - Done individually offline to prevent vocal participants dominating consensus; capped at **1 week max** (or run in a single half-day/full-day
    workshop).
  - **CRITICAL UX RULE — Column by column, NEVER row by row (§3.6)**: score one factor across _all_ risk items before moving to the next factor,
    because scores are **relative** (_"Which item is the most complex? Which is the least complex?"_).
  - **Mandatory assumptions**: participants must document reasoning/assumptions, especially for extreme (highest/lowest) scores. Diverging assumptions
    in consensus reveal ambiguous requirements -> route to `review-spec-gaps` / `update-frd-and-tests`.
  - **Self-check before submit**: full range of values used (homogeneous distribution), no blank assigned factors.

### Multi-Matrix Scaling for Large Projects (§4.2.3)

- Master matrix (test strategy / master test plan) + derived lower-level matrices (sub-system, test phase, or **separate regression matrix**).
- **Coherence rule**: shared items stay in comparable quadrants; when a master item is split into child items, the children's average risk stays
  comparable to the parent.
- **Reuse shortcut**: business Impact scores may be **copied directly** from the master matrix to technical/lower-level matrices without re-polling
  business stakeholders.
- **Independence**: client acceptance vs supplier matrices may deliberately remain independent and be compared during retrospectives.
