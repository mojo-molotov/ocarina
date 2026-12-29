# The two gates

### Gate 1 — Is the codebase large enough?

Heuristics, soft thresholds:

- **Under ~6 test files** in `src/tests/scenarios/`: the audit _runs but warns_ — fragmentation is likely premature.
- **6–15 test files**: fragmentation may pay off if repetition is high; surface candidates with confidence ranking.
- **15+ test files**: fragmentation is usually a win; surface aggressively.

These are not hard cutoffs. A 4-test suite with 100% identical 8-step setups might still benefit; a 30-test suite with all-unique flows won't.

For the current project, count `src/tests/scenarios/**/*.py` (excluding `__init__.py`, `datasets/`). If the count is under the soft threshold, the
audit's verdict line names that explicitly: _"Codebase has N test files; fragmentation likely premature — proceed only if a specific 6+-step pattern
repeats verbatim across 3+ tests."_

### Gate 2 — What's the user's DRY policy?

The skill **asks** before proposing. The policy frames every recommendation. Common positions:

- **No DRY** — _"Repetition is acceptable; readability of the in-place chain wins over reuse."_ In this mode, the skill surfaces repetition but
  proposes no fragments; the deliverable is "here's what's repeated, you don't want to extract, OK".
- **Strict DRY** — _"Every repeated chain piece should become a fragment, even short ones."_ The skill aggressively proposes; surface all repeats of ≥
  2 steps.
- **Balanced** — _"Extract when it clearly pays off; don't extract for two-step setups."_ Default position for most codebases. The skill applies a
  threshold (e.g. fragment when ≥ 4 steps and ≥ 3 occurrences) and ranks candidates.
- **Balanced, refining over time** — _"I'll refine the policy as the codebase grows."_ Same as Balanced for the immediate pass, plus a note in the
  surface that thresholds should be revisited after the next coverage push.

Ask early. If the user has already stated a policy in conversation or in `CLAUDE.md`, cite the prior statement; don't re-ask. If no policy exists, the
skill **must ask before producing the catalogue**. Surface the question with the four positions above.
