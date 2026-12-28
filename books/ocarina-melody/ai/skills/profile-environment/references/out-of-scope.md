# What this skill does NOT do

- It does not configure Claude Code permissions or allowlists (harness settings), move credentials into `constants` (code hygiene), or do one-off
  chores like redacting a screenshot.
- It does not loosen anything. No setting it produces grants more latitude than the Holy Book default; the security hard line is untouchable. (See the
  invariant.)
- It does not assemble `CLAUDE.md`. It writes the `CLAUDE.profile.md` appendix; `setup-environment` Step 7 concatenates it. The split mirrors the
  adapter appendix: the source files are separate, the assembly is one step.
- It does not handle secrets or per-machine paths. Those are `CLAUDE.local.md`'s job (gitignored). The profile records _sensitivity and rules_, never
  credentials or paths.
- It does not map SUT parallel-safety bounds — that's `understand-sut-constraints`. Profiling is about _granted latitude_; constraints are about
  _technical limits_. A confidential SUT can still have a session cap, and vice versa.
- It does not infer the envelope from the codebase. It surfaces hints and asks; the answers are the stakeholder's, not the repo's.
- It does not decide test coverage, write tests, or run them. It sets the envelope those activities then operate inside; the downstream skills do the
  work, now bounded.
- It does not modify CI, the SUT, or any latitude-assuming skill's body. It governs them at runtime via the emitted rules — the skills stay generic;
  the profile is what narrows them for this engagement.
