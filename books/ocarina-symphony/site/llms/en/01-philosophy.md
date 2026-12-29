### Key concepts

- **"Flip the problem"**: instead of a DSL so non-technical stakeholders can write tests, Ocarina gives structured typed code so AI can write tests that non-technical stakeholders can read.
- **ISTQB vocabulary** is a deliberate political choice — it is the shared grammar of the testing profession, not a pytest/unittest convention.
- **KISS as a filter**: every feature, shortcut, and DSL that was refused was refused by applying KISS. The result is ~5,050 SLOC (AST count, excluding blank lines, comments and docstrings; ~10,170 raw lines in `src/`) with one runtime dependency (`python-docx`).
- **Political stance**: Ocarina refuses SaaS, refuses `async`/`await` (not a testing concern), refuses No-Code (it locks users' tests inside a platform), refuses hype-driven dependencies, and has one maintainer and no company behind it.
- **Opinionated by design** (chapter framing): the philosophy isn't a decorative preamble — it's the filter that ruled out every feature, DSL and shortcut. Ocarina refuses to be all things to all people.

### Connections

- ISTQB hierarchy in code → Ch 02 (orchestration)
- ROP as implementation of "flip the problem" → Ch 02 (railway)
- Political stance applied → Ch 11 (independence, explicit refusals)
- AI-as-bridge proof of concept → Ch 08

### Not covered here

The Melody's onboarding chapter ("What is Ocarina?") is not reproduced here — read the Melody directly for user-facing setup guidance.
