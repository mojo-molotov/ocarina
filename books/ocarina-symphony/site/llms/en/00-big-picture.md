### Key concepts

- **Six projects**: `ocarina` (framework, Python, MIT), `ocarina-example` (canonical e2e suite), `ocarina-with-ai-example` (AI co-written suite), `igoristan` (public SUT, React/Vike/Tailwind, GitHub Pages), `tests-workers` (Vercel Edge OTP backend), `ocarina-melody` (VitePress public docs).
- `ocarina` is the only shared runtime dependency — all test suites import it, nothing else does.
- `igoristan` is intentionally chaotic; it is the SUT for `ocarina-example`.
- `tests-workers` exposes OTP and Corsicadex endpoints (primitives). It does not coordinate anything — coordinating across distributed parallel runs is left to the tests, which must make do with what the endpoints expose (e.g. the deliberately ms-stripped OTP timestamp).
- The global execution flow: a CLI call starts the `TestCycle`, which runs `TestCampaign`s, then their `TestSuite`s. The `Test` objects run against the SUT with the drivers of a `DriversPool`, and the results go to the report plugins (DOCX, JSON).

### Connections

- Framework internals → Ch 02
- Philosophy behind the design → Ch 01
- Canonical test suite → Ch 07
- AI test suite → Ch 08
- Public SUT detail → Ch 05
- OTP backend detail → Ch 06
- All CI workflows → Ch 10

### Not covered here

Stack versions beyond v1.1.10, runtime environment state, secrets layout, live deployment status.
