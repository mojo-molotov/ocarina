# Factors catalog

### Impact Factors — Business Risks (5 factors, Annex A)

1. **Critical areas (damage, cost, consequences of failure)**: account for redundancy, backups, and manual verification of outputs (tightly coupled
   automated process > manually checked output). Four-level hierarchy:
   - _Catastrophic_: stops the system/workflow/business, major financial loss, or threat to human life.
   - _Damaging_: system continues, but data is lost/corrupted or functionality is lost until restart.
   - _Hindering_: user forced to use workarounds or extra steps to achieve the same result.
   - _Annoying_: functionality unaffected, product merely less appealing.
2. **Visible areas**: how many users observe a failure + user tolerance. Distinguish **external visibility** (customers / public / untrained users ->
   higher UI & robustness sensitivity) vs **internal visibility** (internal operators only).
3. **Most used areas**: transaction volume & user reach. Four-level hierarchy:
   - _Unavoidable_: touched by most users in an average session (login, startup, save, core flow).
   - _Frequent_: touched by most users eventually, not every session.
   - _Occasional_: needed periodically by power/experienced users.
   - _Rare_: rarely visited uncommon steps (still evaluate if failure is catastrophic; low-frequency functions like quarterly/annual ops may be
     deferred post-release before first use).
4. **Business importance**: direct tie to the system's core business objective / business case / unique selling points (USP).
5. **Cost of rework**: cost to fix post-release (workaround available vs self-service patch vs field technician vs product recall).

### Likelihood Factors — Technical Risks / Defect Generators (11 factors, Annex B)

1. **Complexity**: number of variables, complex logic, complex control flow — define explicitly _which_ complexity metric is used so participants
   score comparably.
2. **Changed areas (churn)**: high change frequency signals fragile original design, eroded architecture, rushed impact analysis, or poor requirements
   analysis -> **objectively measurable via `git log` churn** when source is accessible.
3. **New technologies and methods**: learning curve on new languages, tools, frameworks, or immature/unproven methods/models.
4. **Time pressure**: shortcuts, skipped reviews/inspections, overtime fatigue, optimism bias.
5. **Inexperience**: team-level experience (never single out individuals) in domain, language, or development process.
6. **Geographical spread**: communication friction across floors, >25 m separation, buildings, labs, countries/cultures/languages, or time zones —
   dangerous specifically where components require tight coordination.
7. **New development vs reuse**: newly built from scratch > reused (verify whether "reused" components were actually untouched or impacted by new
   code).
8. **Interfacing**: number and nature of interfaces — distinguish internal vs external interfaces (**note: the User Interface counts as an external
   interface**).
9. **Size**: oversized components lose developer overview (define unit: LOC, function points, story points, class count).
10. **Defect history**: defect-prone areas persist (fixing defects introduces new defects) -> **objectively measurable via `IDENTIFIED_GAPS.md`,
    reviews, CI failures, bug tracker**.
11. **Requirements quality**: ambiguity, incompleteness, or instability of specs/user stories/diagrams -> **direct bridge to `review-spec-gaps`**.

### AI vs Human Scoring Split

- **AI pre-fills factually** (strictly within `CLAUDE.profile.md` bounds): churn (`git log`), complexity/size/interfaces (if source open), defect
  history (`IDENTIFIED_GAPS.md` / CI logs), requirements ambiguity (`review-spec-gaps`). If source is closed, leave source-dependent factors blank —
  never guess.
- **Humans score**: all 5 Business Impact factors + organizational Likelihood factors (time pressure, inexperience, geographical spread, business
  context) with documented assumptions.
