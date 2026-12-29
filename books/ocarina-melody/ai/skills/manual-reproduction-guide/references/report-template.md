# Surface — produce the guide

Render the assembled guide. Default: print in chat. If the user wants to keep it:

- **As a recipe in the gap inventory** — append a "Manual reproduction" / "Confirmation recipe" block to the relevant entry. (The project already does
  this for §B-BROWSER-1; mirror the shape.)
- **As a one-off in `<gitignored>/repro_<topic>.md`** — for findings still under investigation, not yet ready for the gaps file.

Use this exact template for the assembled guide:

```markdown
# Manual reproduction — <one-sentence finding>

## Setup

- Browser: `<browser, version>` (note: not the OS unless OS-specific).
- Target: <https://<sut-url>/> (the deployed app; not the github source).
- Credentials: `DEMO_USERNAME` / `DEMO_PASSWORD` from `src/constants/credentials.py` (public).

## Manual reproduction

<numbered steps — layer 1>

## If you want to confirm a hypothesis (optional)

<layer 2, only if needed>

## Contrast — same steps in <other browser> (optional)

<layer 3, only if the finding is a cross-browser difference>

## Cross-references

- Documented in: the gap inventory <entry-ref>, the FRD §<ref> (if applicable).
- Related automated test: `<test name>` in `<scenario file>`.
- Related probe: `<probe file>` (deleted; see `write-a-probe`).
```
