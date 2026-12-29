### Key concepts

- **Melody URL**: `https://mojo-molotov.github.io/ocarina/melody/`
- **`llms.txt` / `llms-full.txt`**: generated at build time, in English at the root and in French under `/fr/`. `llms.txt` follows https://llmstxt.org: an index of the pages. `llms-full.txt` is the whole Melody in one file, a common habit that the standard does not define.
- **52 skills**: versioned LLM procedures (like plugins for AI agents) covering the full lifecycle of working with Ocarina — from writing a new scenario to debugging a CI failure. Skills are at `https://github.com/mojo-molotov/ocarina/tree/main/books/ocarina-melody/ai/skills`, each served at `https://mojo-molotov.github.io/ocarina/melody/skills/<name>/SKILL.md`.
- **`CLAUDE.md`**: the AI operating instructions file, exposed publicly so users can copy it into their own projects. `CLAUDE.slim.md` is the short version, to load by default. `CLAUDE.selenium.md` and `CLAUDE.playwright.md` add the rules of each tool.
- **PDF generation**: a Python script (`prompts/generate-books/script.py`, Reportlab) builds the English and French PDFs; `check.py` checks them before they are published.
- **Engagement latitude (`profile-environment`)**: the Setup family pairs `setup-environment` (stands up the env) with `profile-environment`, which governs *how much latitude the human grants the LLM* on a SUT across seven dimensions (source access, live probing, data sensitivity, egress/NDA, security-testing ceiling, autonomy/approval, repo/CI/PR surface). It emits a tracked `CLAUDE.profile.md` appendix that `setup-environment` concatenates into `CLAUDE.md`, and is a **ratchet toward restriction** — it only ever tightens the Melody's max-latitude defaults (authored against the open CURA demo) and the security hard line, never loosens them.
- **Two languages**: EN sits at the `docs/` root (VitePress default locale), FR under `docs/fr/`. Every Melody page exists in both — full parallel trees, routed automatically by VitePress.
- **Docs for humans *and* LLMs** (ideology): "It's AI itself. AI that works on raw data." — the Melody operationalizes that bet; without it an LLM has to *guess* how Ocarina works, with it it *consults* docs written for it. The chapter landing page also maps the `docs/` pages to their Melody chapter titles (What is Ocarina?, First steps, First scenarios, First jutsus, First real-world hurdles, Extensibility, Using Ocarina with AI).

### Connections

- Public resources referenced throughout the primer → `06-public-resources.md`
- Skills used in Ch 08 (AI example) → `03-skills/`
- CLAUDE.md usage in ocarina-with-ai-example → Ch 08 (`03-canonical-documents.md`)
- CI workflow that builds and deploys the Melody → Ch 10

### Not covered here

The Melody's full content — the primer describes the Melody's structure and public resources. The Melody itself is the authoritative source for user-facing documentation (setup, onboarding, first scenarios). Read `llms-full.txt` for complete content.
