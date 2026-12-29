# Per-machine config (`CLAUDE.local.md`)

`CLAUDE.local.md` is gitignored and stores per-machine paths and adapter choice. If it's missing, create it from the template in `CLAUDE.md` →
"CLAUDE.local.md template" — and **ask for the paths, don't guess**. Things to fill in:

- **Adapter** — the choice from Step 5. Record as a section, e.g.:

  ```markdown
  ## Driver adapter

  - Adapter: `selenium` (Ocarina-shipped) | `playwright` (Ocarina-shipped) | `<name>` (local, at `src/lib/ext/ocarina/adapters/<name>/`)
  - Reason (one line, if the choice isn't the default Selenium).
  ```

  This is the load-bearing line — every other per-machine path below is conditional on it.

- **Driver paths** — only those the chosen adapter consumes.
  - Selenium → **chromedriver path** (`find ~/ -name chromedriver -type f 2>/dev/null` locates it on Unix-likes); add geckodriver / msedgedriver only
    when the suite is run against those browsers locally.
  - Playwright → no driver path needed; record the Playwright browser channel(s) installed (`chromium` / `firefox` / `webkit`) and the
    `~/Library/Caches/ms-playwright/...` cache directory if non-default.
  - HTTP / API adapter → no driver path; record the SUT base URL override if the local environment uses one.
  - Custom local adapter → whatever paths the adapter's `<Name>CliStoreSingleton` reads.
- **Ocarina source repo clone** — one clone of `mojo-molotov/ocarina` has the framework, the examples (`examples/`) and the Melody
  (`books/ocarina-melody`: the docs _and_ the `ai/skills/` battery Step 4 copies from). Used for framework-internals lookup (the Melody is
  authoritative for the documented surface; the source and the examples for everything else). It is also the canonical reference when building a local
  adapter (Step 5).
