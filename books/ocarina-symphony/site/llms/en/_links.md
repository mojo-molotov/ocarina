## Skills

For any question about the ecosystem, **start with `answer`** — it is the orchestrator and default entry point, chaining navigate → fetch → synthesize → gap declaration. The other four are the standalone building blocks it composes; load one of them directly only when the question calls for just that step.

- [answer](https://mojo-molotov.github.io/ocarina/symphony/skills/answer/SKILL.md): Default entry point. Full workflow orchestrating the building blocks below: navigate → fetch → synthesize → gap declaration.
- [navigate](https://mojo-molotov.github.io/ocarina/symphony/skills/navigate/SKILL.md): Maps a question to the right chapter and article targets.
- [fetch](https://mojo-molotov.github.io/ocarina/symphony/skills/fetch/SKILL.md): Fetches at the right depth (local / clone / remote) with hard limits to avoid over-fetching.
- [locate](https://mojo-molotov.github.io/ocarina/symphony/skills/locate/SKILL.md): Symbol lookup returning the exact article that documents a class name, method, type, CLI flag, endpoint, or error.
- [synthesize](https://mojo-molotov.github.io/ocarina/symphony/skills/synthesize/SKILL.md): Cross-chapter synthesis tracing inter-chapter relationships within the primer without reaching external sources.

## Related

- [The Melody of Ocarina](https://mojo-molotov.github.io/ocarina/melody/llms.txt): How to use Ocarina: installation, first scenarios, flaky tests, AI agents and their skills.
- [`ocarina` on GitHub](https://github.com/mojo-molotov/ocarina): Python framework source (DSL, orchestration, infra) — ~5,050 SLOC (~10,170 raw lines in `src/`), one runtime dependency, MIT; auditable directly.
- [`ocarina-example` on GitHub](https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-example): Canonical end-to-end suite against Igoristan.
- [`ocarina-with-ai-example` on GitHub](https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example): End-to-end suite against CURA, co-written with Claude Code.
- [`ocarina-with-playwright-example` on GitHub](https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-playwright-example): The same approach with Playwright instead of Selenium.
- [`@ocarina/dashboard` on GitHub](https://github.com/mojo-molotov/ocarina/tree/main/js/packages/dashboard): The static site made from the run manifests.
- [`igoristan` on GitHub](https://github.com/mojo-molotov/igoristan): Deliberately chaotic public SUT (GitHub Pages).
- [`tests-workers` on GitHub](https://github.com/mojo-molotov/tests-workers): Vercel Edge backend (OTP, Corsicadex).
- [`ocarina-melody` on GitHub](https://github.com/mojo-molotov/ocarina/tree/main/books/ocarina-melody): Public documentation site source + 52 LLM skills.

## Optional

- [Allure report (CI history)](https://mojo-molotov.github.io/ocarina/allure-report/): Aggregated test history for the `ocarina` framework's own CI.
- [Clone this primer](https://github.com/mojo-molotov/ocarina/tree/main/books/ocarina-symphony): `git clone https://github.com/mojo-molotov/ocarina.git` — articles under `site/content.en/` and `site/content.fr/`.
