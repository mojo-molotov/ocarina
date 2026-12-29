# Pick the driver adapter

Resolve in this order:

1. **Ask the user.** _"Selenium or Playwright (both ship with Ocarina)? Or a custom/local adapter (HTTP-only for API-side coverage, CDP-direct, a
   project-internal experimental one)?"_ Don't infer from grep ambiguities; confirm the choice.
2. **Check Ocarina's shipped adapters.** Both Selenium and Playwright ship in the box. Confirm against the installed Ocarina (or its clone — path
   tracked in `CLAUDE.local.md`):
   ```bash
   ls .venv/lib/python3.*/site-packages/ocarina/infra/ 2>/dev/null || ls <ocarina-clone>/src/ocarina/infra/
   # expect a selenium/ and a playwright/ directory
   ```
   For **Playwright**, the suite depends on the `playwright` package and needs its browser binaries: after `pip install .`, run `playwright install`
   (or the project's `make playwright-install`) to fetch chromium/firefox/webkit. For **Selenium**, no `playwright install`; you supply a driver
   binary path instead (Step 6). Pin the install if the adapter is gated behind an extras group (`pip install .[playwright]` — read `pyproject.toml`'s
   optional-dependencies first).
3. **Build it locally if Ocarina doesn't ship it.** Place the adapter under `src/lib/ext/ocarina/adapters/<name>/`, mirroring the shape of the
   Selenium or Playwright adapter (`src/lib/ext/ocarina/adapters/<name>/` in this project, or `ocarina/infra/<selenium|playwright>/` upstream — read
   either as the reference). The local adapter follows the same philosophy as the shipped ones:
   - **Typed end-to-end.** Public surface fully annotated; nothing relies on `Any`. `Effect` / `Thunk` / `TestScenario` signatures match the Ocarina
     primitives.
   - **CLI store + driver pool + driver builder.** Same triad shape: a `<Name>CliStoreSingleton`, a `create_<name>_drivers_pool` factory, a
     `<Name>DriverBuilder`. Keyword names match Ocarina's conventions (`workers`, not `max_workers`; see `CLAUDE.md` → "Opinionated CLI keys").
   - **Mixins where Ocarina has them.** If a navigation / title / wait mixin exists on the Selenium side and applies to the new adapter, build the
     equivalent (`<Name>BackAndForwardNavigationMixin`, `<Name>TitleMixin`). Don't re-invent the wheel; mirror the contracts.
   - **No tricks.** The strictness budget (`ruff select = ["ALL"]`, strict mypy, no `# type: ignore` on framework symbols) applies to the local
     adapter as it does to the suite. Suppressions in adapter code are caught by `review-type-ignore` the same way.
   - **No active security paths.** The adapter exposes the user-facing app surface; raw HTTP / DevTools manipulation outside that surface is out of
     scope (per `CLAUDE.md` → "Security testing is functional and static — never active").

   Don't fork Ocarina to add the adapter. Local adapters live in the suite; if it earns its way back into the framework, that is a separate upstream
   contribution, not a setup step.

4. **Record the choice in `CLAUDE.local.md`.** The adapter selection is per-machine information (different contributors may experiment with different
   adapters before one is canonised). See Step 6 for the template addition.

A non-Selenium adapter changes what driver paths matter (Playwright manages its own browsers — no chromedriver path; an HTTP adapter has no driver
binary at all). Step 5 only asks for paths the chosen adapter actually consumes.
