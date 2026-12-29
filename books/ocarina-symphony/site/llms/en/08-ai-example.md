### Key concepts

- **"AI is the bridge"** proof of concept: Claude Code wrote 99% of the code. The human author wrote `CLAUDE.md` (AI instructions), the FRD, and the test strategy. The AI produced the scenarios, POMs, and adapters.
- **CURA Healthcare**: a deliberately external, real-world SUT (not author-controlled). PHP application with Heroku hosting — introduces cold start delays the test suite must handle.
- **Canonical documents**: the structured documents that allowed Claude to write the suite without human intervention in each session. `CURA_FRD.md` describes the application. `CURA_TEST_STRATEGY.md` defines what to test. `CLAUDE.md` gives the AI its operating constraints.
- **Gap taxonomy**: gaps are categorized and coded (G-SEC-*, G-DATA-*, G-SPEC-*, B-BROWSER-*, A-ENV-*). Each gap documents a discovered defect or limitation in the SUT.
- **Tags**: each campaign or suite carries its part of the application (`auth`, `booking`...), each test the risk it covers (`RI-06`). `--tag smoke RI-06` runs only those.
- **CI matrix**: Firefox and Chrome are tested in parallel. ChromeDriver produces verbose stacktraces on known warnings — the CI workflow filters them to keep logs readable.
- **Heroku warm-up**: CURA's Heroku eco-dyno sleeps after inactivity. The CI workflow pings the app before running tests.
- **99/1 code, 50/50 judgement** (success story): almost every line was machine-written; the judgement — what to test, what to distrust, when to dig and when to stop — was shared.
- **Four things this project is NOT** (Melody reminder): it doesn't generate tests autonomously; doesn't patch hallucinations in CI (a failure triggers `review-report` + `analyse-*`); doesn't rewrite the spec (only `update-frd-and-tests` does, with a revision line); and never runs active security tests. The human keeps control; the AI produces the machinery.
- **The singularity**: reading the PHP source to find real defects (missing CSRF, client-only validation, history ordered by submission), business-logic vulnerability tests (past-date booking, duplicate appointments), and cross-browser divergence as a finding (Chrome BFCache restoring a `no-store` page after logout). Each gap is documented with `file:line` + PHP evidence and materialized as a test that fails on purpose.

### Connections

- Framework used → Ch 02
- Philosophy of "AI as bridge" → Ch 01 (`01-flip-the-problem.md`)
- Canonical suite for comparison → Ch 07
- AI use in Ocarina deciphered → Ch 12 (`05-real-ai-in-ocarina.md`, `06-typing-ai-rl-probes.md`)
- CI workflows → Ch 10

### Not covered here

The CURA Healthcare application's source code or business logic. Current state of identified gaps (whether they've been fixed upstream). Exact Claude prompts used during authorship (only `CLAUDE.md` is documented, not session transcripts).
