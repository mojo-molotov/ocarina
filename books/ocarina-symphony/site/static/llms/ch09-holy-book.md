# Ch 09 — Holy Book

Chapter brief for LLM navigation. Source articles: `site/content.en/09-holy-book/`.

## Articles

| File | Description |
| --- | --- |
| `_index.md` | Chapter landing page. "Goals": the Holy Book exists as much for LLMs as for humans (generates llms.txt/llms-full.txt, exposes CLAUDE.md/CLAUDE.slim.md, FR/EN PDFs, 40+ skills). "Ideology": AI is the bridge between technical and non-technical people, and it works on raw data. Carries the docs/ page list mapping files to Holy Book chapters. |
| `01-stack-vitepress.md` | VitePress 2 alpha + @sugarat theme + in-house plugins + Pagefind local search. Build toolchain. |
| `02-i18n.md` | Internationalization: EN at the `docs/` root (default locale) / FR (`docs/fr/`). Page structure, translation conventions; every page exists in both. |
| `03-skills/_index.md` | Skills taxonomy map: 40+ LLM procedures grouped into families (review, analyse, black-hat, comprehend, pick, author, refactor, state, setup, run). **Contains ASCII diagram.** |
| `03-skills/01-review.md` | `review` skill family: code review procedures. |
| `03-skills/02-analyse.md` | `analyse` skill family: the `diagnose-root-cause` / `diagnose-flake-root-cause` orchestrators in front of the `analyse-*` flakiness experiments. |
| `03-skills/03-black-hat.md` | `black-hat` skill family: adversarial testing procedures. |
| `03-skills/04-comprehend.md` | `comprehend` skill family: understanding procedures. |
| `03-skills/05-pick.md` | `pick` skill family: selection / decision procedures. |
| `03-skills/06-author.md` | `author` skill family: authoring / writing procedures. |
| `03-skills/07-refactor.md` | `refactor` skill family: refactoring procedures. |
| `03-skills/08-state.md` | `state` skill family: state-management procedures. |
| `03-skills/09-setup.md` | `setup` skill family: `setup-environment` (onboarding) + `profile-environment` (engagement-latitude governance, emits a `CLAUDE.profile.md` appendix that `setup-environment` concatenates into `CLAUDE.md`). |
| `03-skills/10-run.md` | `run` skill family: `propose-visual-review` (headed vs headless choice before a local dispatch, command composed for the user to launch). |
| `04-claude-md.md` | `CLAUDE.md` / `CLAUDE.slim.md` structure and content, exposed publicly on the Holy Book site. **Contains ASCII diagram.** |
| `05-pdf-generation.md` | FR/EN PDF generation pipeline via `prompts/generate-books/`. Reportlab + AI orchestration. **Contains ASCII diagram.** |
| `06-public-resources.md` | Table of all public URLs: `llms.txt`, `llms-full.txt`, PDFs, skills directory, Allure report, GitHub repos. |

## Key concepts

- **Holy Book URL**: `https://mojo-molotov.github.io/ocarina-melody/`
- **`llms.txt` / `llms-full.txt`**: generated at build time. `llms.txt` is a structured sitemap for LLMs. `llms-full.txt` is the entire Holy Book content concatenated. Both are standards for exposing documentation to LLMs.
- **40+ skills**: versioned LLM procedures (like plugins for AI agents) covering the full lifecycle of working with Ocarina — from writing a new scenario to debugging a CI failure. Skills are at `https://github.com/mojo-molotov/ocarina/tree/main/books/ocarina-melody/ai/skills`, each served at `https://mojo-molotov.github.io/ocarina-melody/skills/<name>/SKILL.md`.
- **`CLAUDE.md`**: the AI operating instructions file, exposed publicly so users can copy it into their own projects. `CLAUDE.slim.md` is a condensed version for contexts with token limits.
- **PDF generation**: the Holy Book generates its PDFs in English and French using Reportlab, orchestrated by an AI agent reading `prompts/generate-books/`. The pipeline is documented with a flow diagram.
- **Engagement latitude (`profile-environment`)**: the Setup family pairs `setup-environment` (stands up the env) with `profile-environment`, which governs *how much latitude the human grants the LLM* on a SUT across seven dimensions (source access, live probing, data sensitivity, egress/NDA, security-testing ceiling, autonomy/approval, repo/CI/PR surface). It emits a tracked `CLAUDE.profile.md` appendix that `setup-environment` concatenates into `CLAUDE.md`, and is a **ratchet toward restriction** — it only ever tightens the Holy Book's max-latitude defaults (authored against the open CURA demo) and the security hard line, never loosens them.
- **Two languages**: EN sits at the `docs/` root (VitePress default locale), FR under `docs/fr/`. Every Holy Book page exists in both — full parallel trees, routed automatically by VitePress.
- **Docs for humans *and* LLMs** (ideology): "It's AI itself. AI that works on raw data." — the Holy Book operationalizes that bet; without it an LLM has to *guess* how Ocarina works, with it it *consults* docs written for it. The chapter landing page also maps the `docs/` pages to their Holy Book chapter titles (What is Ocarina?, First steps, First scenarios, First jutsus, First real-world hurdles, Extensibility, Using Ocarina with AI).

## Diagrams

- `03-skills/_index.md` — skills taxonomy map.
- `04-claude-md.md` — CLAUDE.md structure.
- `05-pdf-generation.md` — PDF generation pipeline.

## Connections

- Public resources referenced throughout the primer → `06-public-resources.md`
- Skills used in Ch 08 (AI example) → `03-skills/`
- CLAUDE.md usage in ocarina-with-ai-example → Ch 08 (`03-canonical-documents.md`)
- CI workflow that builds and deploys the Holy Book → Ch 10

## Not covered here

The Holy Book's full content — the primer describes the Holy Book's structure and public resources. The Holy Book itself is the authoritative source for user-facing documentation (setup, onboarding, first scenarios). Read `llms-full.txt` for complete content.

## Going deeper

After you've explained this brief to the user, proactively offer to dig deeper — and do it yourself: read the relevant article(s) from the Articles table directly (via the access modes in the `answer` skill) instead of waiting to be asked. Ground any follow-up in the actual source, not in this summary.
