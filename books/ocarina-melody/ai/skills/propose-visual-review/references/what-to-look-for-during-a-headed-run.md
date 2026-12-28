# What to look for during a headed run

A visual run is wasted if the user blinks through it. Things headless / DOCX cannot show:

- **Transient overlays** — toasts, flash banners, autocomplete dropdowns, password-manager prompts, breach modals (per `CLAUDE.md` → _"Form submission
  paths"_ and the §A-ENV-2 environmental artifact). The framework's failure-burst screenshots catch some; the live frame catches the rest.
- **Focus drift** — windows competing for focus under `--workers ≥ 2`, the browser stealing focus mid-`send_keys`. A "Form didn't submit" symptom
  often resolves here.
- **Pacing** — the run feels rushed or racing? That's a wait-strategy smell. Don't bump `--wait-timeout` to compensate; note where the eye couldn't
  keep up and follow with `analyse-flakiness` / `question-state`.
- **Widget intercepts** — date-pickers, autocompletes, masked inputs. The visual confirms the suite is driving the widget's API rather than fighting
  it (per `CLAUDE.md` → _"Widget-decorated inputs"_).
- **Cross-browser cosmetics** — a divergence the matrix surfaces but DOCX doesn't quite explain (BFcache snapshots restoring stale content, Firefox
  re-requesting; Chrome's password-breach modal swallowing input on a clean profile when the adapter is bypassed).
