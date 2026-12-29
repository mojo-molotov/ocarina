### Key concepts

- **Three repositories**: `ocarina` holds the framework (Python, MIT), the three examples (`ocarina-example`, the canonical suite; `ocarina-with-ai-example`, co-written with an AI; `ocarina-with-playwright-example`), the two books and the dashboard. The other two are `igoristan` (public SUT, React/Vike/Tailwind, GitHub Pages) and `tests-workers` (Vercel Edge OTP backend).
- `ocarina` is the only shared runtime dependency — all test suites import it, nothing else does.
- `igoristan` is intentionally chaotic; it is the SUT for `ocarina-example`.
- `tests-workers` exposes OTP and Corsicadex endpoints (primitives). It does not coordinate anything — coordinating across distributed parallel runs is left to the tests, which must make do with what the endpoints expose (e.g. the deliberately ms-stripped OTP timestamp).
- The global execution flow: a CLI call starts the `TestCycle`, which runs `TestCampaign`s, then their `TestSuite`s. The `Test` objects run against the SUT with the drivers of a `DriversPool`, and the results go to the report plugins (DOCX, JSON, run manifest, dashboard).

### Connections

- Framework internals → Ch 02
- Philosophy behind the design → Ch 01
- Canonical test suite → Ch 07
- AI test suite → Ch 08
- Public SUT detail → Ch 05
- OTP backend detail → Ch 06
- All CI workflows → Ch 10

### Not covered here

Exact stack versions, runtime environment state, secrets layout, live deployment status.
