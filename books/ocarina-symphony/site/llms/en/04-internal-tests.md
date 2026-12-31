### Key concepts

- **Five test families**: cram (CLI), pytest scenarios (integration), mypy-plugins (static types), syrupy snapshots (serialization), hypothesis (property-based).
- **Playwright actor, two test levels**: `test_playwright_driver_actor.py` mocks `sync_playwright` to exercise the owner-thread marshalling logic in CI with no browser (re-entrancy, `call_timeout`/dead-driver, no thread leak); `test_playwright_adapter.py` is a real-browser smoke (warmup cross-thread, mixin, screenshotter, watcher, trace/video) that auto-skips without Chromium. The Playwright CLI also has its own cram `.t` files (`pw_cli_*.t`, no `--driver-path`, plus `--video-dir`/`--trace-dir`). `infra/playwright/*` is omitted from the coverage metric (like Selenium) but the actor logic is still tested via the mock.
- **`FakeDriver`**: a `WebDriver` test double that records calls without opening a browser. Core fixture for all framework tests.
- **`RecordingPOM`**: a `POMBase` subclass that captures which methods were called, in what order.
- **`pytest-mypy-plugins`**: tests that assert a type annotation is or isn't accepted by mypy — the only way to test generic bounds and discriminated union exhaustiveness statically.
- **Hypothesis** is used to generate arbitrary combinations of actions and invariant inputs, proving the railway's error-handling is sound under any sequence.
- **Coverage policy**: Ocarina does not chase 100% line coverage. The policy documents which paths are intentionally untested (e.g., driver lifecycle under real network conditions).
- **Allure history**: each CI run on `main` uploads a new Allure report to GitHub Pages, maintaining a browsable test history at `https://mojo-molotov.github.io/ocarina/allure-report/`. Built with Allure 3 (`allure@3.34.1`, "Awesome" report); config (output dir, `historyPath`, failure categories) lives in `allurerc.mjs` — the standalone `categories.json` is gone — and trend history is a single `history.jsonl` (Allure 2 trends are incompatible and restart on the first Allure 3 build).
- **"From the outside like a user"** (approach): the tests never inspect internal machinery — no asserts on private attributes, no mocks of framework internals, just a minimal fake driver + pool and small constructors. The guarantee is that tests validate the public contract, not the implementation. The chapter landing page also carries a summary table sizing each family (21 pytest scenario files, 17 cram `.t` files, 4 mypy-plugins `.yml`, 2 syrupy `.ambr`, 1 hypothesis file).

### Connections

- The framework being tested → Ch 02
- FP concepts that hypothesis exercises → Ch 03
- CI workflow that runs all test families → Ch 10 (ocarina workflows)

### Not covered here

Step-by-step Selenium debugging, geckodriver troubleshooting. Test results for specific historical runs are in the Allure report, not here.
