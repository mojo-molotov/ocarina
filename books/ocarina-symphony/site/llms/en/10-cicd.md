### Key concepts

- **No workflow in tests-workers**: deployment is Vercel-managed, not GitHub Actions. Article 07 documents the Vercel auto-deploy flow with a diagram.
- **Cross-platform matrix**: `ocarina`'s `main_ci.yml` and `unstable_python_full_build.yml` both run ubuntu + windows × Python 3.14. `ocarina-example`'s `main_ci.yml` also runs a windows runner; the other repos are ubuntu-only.
- **`unstable_python_full_build.yml`**: monthly canary run (cron `0 3 1 * *`, 1st of month at 03:00 UTC) on Python 3.15-dev to catch breakage before a new Python version ships.
- **geckodriver version pinning**: `ocarina-example`'s `e2e.yml` manually downloads geckodriver 0.35.0. `ocarina-with-ai-example`'s `ai_proof_e2e.yml` pins geckodriver 0.36.0 and uses an auto-matched chromedriver for its Firefox/Chrome matrix. `ocarina`'s own framework CI runs no browser (cram + pytest; the Playwright smoke auto-skips without Chromium).
- **Redis service container**: `e2e.yml` in `ocarina-example` spins up a Redis service container for the distributed lock tests. The container is available at `redis://localhost:6379` during the run.
- **Heroku warm-up**: `ai_proof_e2e.yml` pings CURA Healthcare before running tests (Heroku eco-dyno cold starts).
- **Allure history**: after each `ocarina` CI run, a composite action (`allure-history`) keeps the new report and its history, and `pages.yml` publishes it with the two books, on one GitHub Pages site. Report generation uses Allure 3 (the "Awesome" report, `allure@3.9.0`), configured by `allurerc.mjs` (output dir, `historyPath`, categories); history lives in a single `history.jsonl` file on the `allure-history` branch rather than Allure 2's `history/` folder.
- **Cross-cutting discipline** (conventions shared by every workflow): `workflow_dispatch` always present (manual launch), venv/`node_modules` caching, matrix strategy with `fail-fast: false`, artifact upload of everything generated with `if: always()`, `environment:` for secrets (`OC`, `github-pages`), `concurrency: pages` against deploy races, `defaults.run.shell: bash` for cross-OS parity.
- **Light on PR, heavy on manual**: push/PR runs fast lint + typecheck + unit tests; full (heavy) e2e runs on manual `workflow_dispatch`; a monthly cron runs `unstable_python_full_build.yml` on Python 3.15-dev.

### Connections

- Framework CI → `02-ocarina-workflows.md` (links to Ch 02, Ch 04)
- Example suite CI → `03-example-workflows.md` (links to Ch 07)
- AI example CI → `04-ai-workflows.md` (links to Ch 08)
- Igoristan CI → `05-igoristan-workflows.md` (links to Ch 05)
- Melody CI → `06-ocarina-melody-workflow.md` (links to Ch 09)
- Vercel deploy → `07-tests-workers-vercel.md` (links to Ch 06)

### Not covered here

Secrets layout and values for each repo. Current CI green/red state. GitHub Actions runner pricing or quota details.
