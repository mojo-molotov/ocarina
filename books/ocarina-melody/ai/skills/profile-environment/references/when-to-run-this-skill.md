# When to run this skill

- At the **start of any engagement that isn't the open public-demo case** the Holy Book assumes — before `setup-environment` finishes assembling
  `CLAUDE.md`, or immediately after, so the suite's context carries the right envelope from the first action.
- When the user signals a restriction on this SUT: _"you can't probe / can't read the source / can't go on the web / can't touch prod / need sign-off
  / it's under NDA / that's real customer data."_
- Onboarding onto a **client or internal app** (as opposed to a throwaway demo).
- Before reaching for a latitude-assuming skill on an unprofiled SUT — `write-a-probe`, `assess-ecosystem`, the source-reading rules — when you're not
  sure the engagement grants it.
- **Re-run when the engagement's terms change**: SUT moves staging → prod, demo data becomes real data, an NDA lands, the repo goes private, security
  scope is added or withdrawn. Regenerate the appendix and re-run `setup-environment` Step 7.
