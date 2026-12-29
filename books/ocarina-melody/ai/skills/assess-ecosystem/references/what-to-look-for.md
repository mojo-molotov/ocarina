# What to look for — eight ecosystem surfaces

### 1. The SUT's upstream

Where does the SUT live? (`github.com/<sut-org>/<sut-repo>` is one example shape — when the SUT is open source.) Read:

- The README / wiki — anything the SUT maintainers say about _intended_ behaviour (vs the deployed app).
- Open + closed issues — bugs others have filed, especially around the same gaps your project tracks.
- The source layout — what files are deployed, what endpoints exist beyond the form-rendered ones.
- Commit history — recent fixes that might explain a gap flipping resolved.

The SUT's upstream often confirms or refutes the gap inventory entries: if a documented gap matches an open upstream issue, that's external
corroboration.

### 2. The driver adapter (Selenium / WebDriver _or_ Playwright)

Release notes, behavioural change notes between versions — for whichever adapter the suite is wired on:

- **Selenium** — `selenium.dev/documentation/webdriver/` for current behaviour; the `seleniumhq/selenium` GitHub release notes (especially around
  `expected_conditions`, `Keys`, `Options`, BiDi); the W3C WebDriver spec when the question is "what should the protocol do here?".
- **Playwright** — `playwright.dev/python/docs/` for current behaviour; the `microsoft/playwright-python` release notes (auto-waiting, locators,
  tracing/video, `expect` web-first assertions); the upstream `microsoft/playwright` changelog for engine-level changes across
  chromium/firefox/webkit.

Useful when a probe behaves differently across adapter versions, or when a wait/auto-wait condition's semantics are load-bearing.

### 3. Browser release notes

Chrome, Firefox. The release notes are where BFcache, autoplay, password-manager, and security-context changes land:

- `chromereleases.googleblog.com` and the Chromium status / feature flags pages.
- `firefox-source-docs.mozilla.org` and Mozilla's release notes.

Critical when a cross-browser finding (e.g. a known BFcache exposure) might be explained by a documented browser change rather than a SUT quirk.

### 4. Hosting / infra platform

If the SUT is on Heroku (one common platform):

- Heroku's eco / free-tier docs — dyno sleep behaviour, request timeouts, concurrency limits.
- Heroku's incident history for the platform region.

A finding like rapid-POST contention on a shared eco dyno is exactly the kind of finding that Heroku docs can confirm — _yes, eco dynos serialize this
way under load._

### 5. Test framework / harness

Ocarina lives at `<gitignored>/ocarina` (per the memory). Public docs / repo:

- The Ocarina README / docs if public.
- Issue tracker if public — quirks others ran into.

This surface is small for proprietary frameworks; for popular ones (pytest, Playwright, Cypress) it's huge.

### 6. Public discussion of the SUT

People talk about the SUT on the internet. Search:

- Stack Overflow for `<sut-name>` or `<sut-name>`.
- GitHub for repos that fork / import the SUT's tests — they may have already discovered selectors, gaps, flakes.
- Blog posts / tutorials — the SUT vendor's own tutorials, vendor walkthroughs, third-party guides.

This is where **re-usable artifacts** live: a published selector list, an already-mapped form flow, a community-noted gap.

### 7. Third-party libraries the test suite imports

For the project: the adapter library (`selenium` or `playwright`), `pytest` (if used downstream), `ruff`, `mypy`. Each one has:

- Versioned release notes.
- Migration guides for major versions.

Useful when a CI break correlates with a library bump.

### 8. Adjacent / similar testbeds

Other public demo apps in the same family:

- Sauce Demo, ParaBank, the-internet (Heroku), automation-practice.
- Patterns from those projects sometimes transfer (e.g. "the-internet" has documented BFcache examples).

Cross-pollination — if another testbed solved the same problem, the solution shape is worth a glance.
