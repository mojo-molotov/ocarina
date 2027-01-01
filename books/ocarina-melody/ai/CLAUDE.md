# Ocarina Test Suite — Claude Context

Orientation for Claude (and any contributor) working in an Ocarina-based browser test suite. The hard couplings here are **Ocarina itself**, the
browsers it drives (Firefox/Chromium, Chrome, Edge, Safari/WebKit), and the host OSes (macOS, Windows, Linux). Everything else — the SUT's backend
stack, the spec format, the project layout, **and the driver adapter (Selenium or Playwright)** — is interoperable and you should resist baking
assumptions about it into rules. This file is the framework-neutral core; the adapter-specific mechanics live in the appendices (see "Driver
adapter").

References:

- Framework source: <https://github.com/mojo-molotov/ocarina>
- The Melody (docs): <https://github.com/mojo-molotov/ocarina/tree/main/books/ocarina-melody>
- Worked example, minimal (Selenium): <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-example>
- Worked example with gap inventory and AI proof (Selenium): <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>
- Worked example on the Playwright adapter: <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-playwright-example>

When a rule below cites a worked example, the link points into one of those example repos. When a rule cites the framework itself, it points at
`mojo-molotov/ocarina`. When a rule cites the docs, it points at the Melody.

## Driver adapter

Ocarina is **adapter-shaped**. The framework's hard couplings are the test hierarchy (`Test → TestSuite → TestCampaign → TestCycle`), the scenario DSL
(`drive_page` / `act` / `match_page`), the typed plumbing around them, the reporting plugins, and `POMBase` — all adapter-neutral. _How_ it drives the
browser is delegated to an adapter. Two adapters ship with Ocarina (Playwright since **v1.1.3**):

- **Selenium** — `create_selenium_test`, `WebDriverWait`, `By.*` locators, `--driver-path` + a real chromedriver. Worked examples: `ocarina-example`,
  `ocarina-with-ai-example`.
- **Playwright** — `create_playwright_test`, string locators with auto-wait, `driver.submit(lambda page: …)` thread-marshalling,
  `--browser chromium|firefox|webkit` (no driver path). Worked example: `ocarina-with-playwright-example`.

**The adapter is a setup decision, not an assumption.** `setup-environment` chooses it and records it on the adapter line of `CLAUDE.local.md`. This
core file names the neutral surface ("the adapter's `create_*_test`", "the adapter's CLI store", "wait for the element to be ready"); the concrete
mechanics — the wait API, the selector form, the submission primitives, navigation, the CLI flags — live in the matching appendix:

- **`CLAUDE.selenium.md`** — Selenium realisation of every driver-level rule below.
- **`CLAUDE.playwright.md`** — Playwright realisation of the same.

When a rule below says "→ see the adapter appendix", open the one for the adapter on your `CLAUDE.local.md` line. A principle here and a mechanic in
an appendix never disagree; the appendix is the realisation, not a fork.

### The SUT in the worked examples

The hard-won rules below are illustrated against **CURA Healthcare**, the demo app exercised by `ocarina-with-ai-example`:

- Deployed: <https://katalon-demo-cura.herokuapp.com/>
- Source (PHP, open source): <https://github.com/katalon-studio/katalon-demo-cura>
- Demo credentials (public, hardcoded): `John Doe` / `ThisIsNotAPassword`

CURA is a small healthcare-booking app — login, appointment form, history, profile. It has documented behavioural gaps (no server-side date
validation, no booking uniqueness check, history ordered by submission, no CSRF token on deployed forms despite the source calling
`$antiCSRF->insertHiddenToken()`, `session_destroy()` without cookie expiry). Those gaps are the project's intentional-fail tests and the worked
examples throughout this document. Real SUT, real findings — not made-up illustrations.

## Project-shaped documents

A mature Ocarina project usually carries the following, under whatever names and formats the team prefers. The FRD source can be Markdown, JSON, Jira,
Confluence, PDF, OpenAPI — Claude is multi-modal; the format is interoperable, the rule is that the document exists and is the single source of truth
for its concern. (The rest of this document uses "FRD" as the standard QA term for this artifact; substitute whichever name your team uses.)

- A **README** — human-facing entry point (what it is, how to run, how to report).
- An **FRD** (Functional Requirements Document) — functional requirements, IDs, business rules, the known-defect catalogue. Read before writing or
  changing tests. (`CURA_FRD.md` in `ocarina-with-ai-example`; could be a Confluence page, a Jira epic, an OpenAPI spec, or a PDF in your project.)
- A **test-strategy doc** — taxonomy, expected pass/fail categories, the suite/campaign tree. Keep coverage tables and the hierarchy in sync with the
  code.
- A **gap inventory** — defects discovered while testing, each source-cited. Add an entry on discovery; remove on fix. (`IDENTIFIED_GAPS.md` in
  `ocarina-with-ai-example` is the canonical shape.)
- A **`CLAUDE.local.md`** — gitignored, machine-specific (driver paths, framework clones). Template below.

## Project philosophy

An Ocarina suite leans on strictness in every dimension a project chooses to apply it: maximal linter rules (Ruff `select = ["ALL"]` in
`ocarina-with-ai-example`), strict type checking, `--workers ≥ 2` in CI, a multi-browser matrix. The pressure exists to make the better solution
visible — and to make the hacky shortcut uncomfortable.

- **No tricks or hacks.** JS-clicks to skip hit-testing, lint suppressions to silence a rule, `time.sleep` to mask a race, `driver.implicitly_wait` to
  patch a timing bug. If a hack is genuinely the only option, document why no clean fix exists and mark it so a reader doesn't copy the pattern.
- **Teach the pattern, not the symptom.** A rule must read as reusable knowledge — _the behaviour to handle correctly_ — not a log of which browser,
  version, library, or POM showed the problem first. Symptom-bound names expire silently the moment they drift. Use concrete examples freely (CURA's
  specific gaps below illustrate every rule), but keep symptom names out of the rule statement itself; they belong in the call-site comment or in the
  gap inventory.

## Engagement profile — the latitude this file assumes

This file is written at **maximum latitude**: CURA is an open-source public demo, so the rules below assume you read the SUT's source (`gh api` the
PHP), drive throwaway probes against the live app, use public demo credentials, and research the ecosystem on the open web. That is the _most
permissive_ a suite is ever meant to be. A real engagement (a client site, an internal app, an NDA, live PII) is narrower — and when it is, the
`profile-environment` skill emits a `CLAUDE.profile.md` appendix (concatenated after this core and the adapter appendix) that **tightens** these
defaults: it may forbid source-reading, live probing, web egress, or unredacted screenshots, and may gate what runs without sign-off.

**The profile only ever tightens, never loosens** — and the security hard line below ("functional and static, never active") is invariant no matter
what an engagement "allows". When a `CLAUDE.profile.md` appendix is present it is the final word; if a rule here grants a latitude the appendix
withdraws, the appendix wins.

## CLAUDE.local.md template

`CLAUDE.local.md` is gitignored and stores per-machine paths and the **driver-adapter choice**. If it's missing, create it with the template below —
and ask for the paths, don't guess. The adapter line is load-bearing: every driver path below it is conditional on it (Selenium needs a chromedriver
path; Playwright needs none — it manages its own browsers). The exact per-machine fields each adapter consumes are in its appendix
(`CLAUDE.selenium.md` / `CLAUDE.playwright.md`) → "`CLAUDE.local.md`".

```markdown
# Local machine config

## Driver adapter

- Adapter: `selenium` | `playwright` (the choice from setup-environment)
- Adapter-specific paths (see the adapter appendix): chromedriver path for Selenium; nothing for Playwright.

## Ocarina source repo (git clone)

One clone has everything: the framework in `src/`, the examples in `examples/`, the books in `books/`.

- **ocarina**: `/path/to/ocarina`
```

Use the clone to look up framework internals, public types, opinionated interfaces, and conventions. The Melody is authoritative for the documented
surface; the clone is authoritative for everything else.

## Ocarina hierarchy

`Test → TestSuite → TestCampaign → TestCycle`. `TestCycle` accepts `smoke_tests_campaigns=` (gate, fail-fast) and `campaigns=` (main); smoke runs
first and gates main.

A **scenario** builds a sequence of `drive_page(...)`. Each `drive_page` chains `act()` calls with `.failure()` / `.success()` handlers from the
project's `logs.py` — never inline lambdas.

### Name the chain, then return it

**Never write a chain directly in a `return`.** There, mypy and pyright silently accept two different pages in one `drive_page`
([python/mypy#21875](https://github.com/python/mypy/issues/21875), [ocarina#19](https://github.com/mojo-molotov/ocarina/issues/19)). Other DSL misuse
(wrong connector for the page, missing `.failure()` / `.success()`) is still caught.

```python
def _scenario(driver: WebDriver, logger: ILogger) -> TestChain:
    chain = (
        drive_page(...),
        drive_page(...),
    )

    return chain
```

- **Same blind spot, same fix**: `chain: TestChain = [...]` (leave the variable unannotated), `Scenario(test_chain=[...])`, and `then=[...]` inside a
  `when` (name each `drive_page` first).
- **Parentheses or brackets.** A tuple works everywhere. A list works only when the function has no return annotation: across several pages mypy
  infers `list[object]` and rejects it against `TestChain`. Switch to a tuple; never answer with `# type: ignore` or an annotation on the variable.
- **Keep the trailing comma** in a one-element tuple: without it, the chain is not a sequence.
- **Ruff's `RET504` asks for the opposite**: switch it off for `src/tests/scenarios/**` in `per-file-ignores`, and never apply its fix.

Full explanation: [Melody — blind spot](https://mojo-molotov.github.io/ocarina/melody/scenarios-composability.html#blind-spot).

## Test strategy patterns

Whatever cycle name and shape a project picks, a few rules carry across:

- **"Smoke" is structural, not lexical.** Express the gate via `TestCycle.smoke_tests_campaigns=`; never put "smoke" in a name string.
- **Smoke is the minimum that proves the system is alive.** A test belongs in smoke iff its failure makes the rest of the cycle uninformative. A basic
  authenticated entrypoint usually qualifies; nothing else usually does.
- **Each main campaign is feature-shaped, not method-shaped.** Group by _what_ is being exercised; let each campaign expose `happy_paths` /
  `failure_modes` / `baseline` suites as needed.
- **Default mode is fail-fast.** Use `mode="wait-for-all-smoke-tests"` only if you genuinely need both smoke campaigns to attempt regardless of the
  first failing.

### Test duplication with `--workers`

With `--workers N`, Ocarina duplicates single-test suites up to N times to flush concurrency hazards (race conditions, session cleanup, driver reuse).
The `[COPY N]` annotations are not noise — they confirm the saturation framework is active. Expect them on small smoke suites; this is a feature.

## Running tests

```bash
python -u src/main.py \
  --browser <adapter browser> \
  --workers 3 \
  --wait-timeout 10 \
  --logger terminal+file
  # + the adapter's driver flags — Selenium: --driver-path; Playwright: --video-dir / --trace-dir. See the adapter appendix.
```

- **Never `--workers 1`.** Single-worker runs mask concurrency failures and diverge from CI. Match the workers count to your CI matrix; CI is the
  canonical reference.
- **Use `python src/main.py`, not `python -m src.main`.** `src/` is the source root directory, not a package — script form correctly puts `src/` on
  `sys.path[0]` so intra-suite imports read `from constants.urls import …`, never `from src.constants.urls import …`. Don't package `src`. CI uses the
  script form.

Neutral CLI flags (all optional with defaults; every adapter exposes them):

| Flag                             | Purpose                                        |
| -------------------------------- | ---------------------------------------------- |
| `--profile-path`                 | Browser profile directory to start from        |
| `--not-headless`                 | Show the browser UI                            |
| `--workers N`                    | Parallelism                                    |
| `--wait-timeout`                 | Per-operation wait, seconds                    |
| `--only ID …` / `--exclude ID …` | Filter tests by id                             |
| `--tag TAG …`                    | Run only the tests with one of these tags      |
| `--logger`                       | `mute` / `terminal` / `file` / `terminal+file` |

`--browser` is shared but its **values are adapter-specific** (`chrome|firefox|edge|safari` vs `chromium|firefox|webkit`); the driver flags
(`--driver-path` vs `--video-dir`/`--trace-dir`) are adapter-specific entirely. → see the adapter appendix.

Use `--logger terminal+file` when reports must be generated (the DOCX generator reads the log tree).

## Reports and screenshots

Every run writes into a gitignored reports directory (conventionally `.reports/`):

- **DOCX proofs** — `.reports/docx/<run-id>/` — one document per test, embedding a screenshot at every page transition.
- **JSON results** — `.reports/json/<uuid>.json` — machine-readable pass/fail.

Both come from `run_plugins` wired in `main.py` (via `generate_docx_proof` / `generate_json_results`). The DOCX generator reads the log tree and
embeds any line prefixed `"Screenshot: "`.

### Screenshots

The project's `logs.py` typically exposes three handler factories:

- `create_just_log_error(*, logger)` — failure handler, logs the error.
- `create_just_log_success(*, logger)` — success handler, logs the message only.
- `create_log_success_and_take_screenshot(*, driver, logger)` — success handler, logs **and** captures one `PASS` screenshot.

Bind the screenshot factory as `log_and_screenshot` — the name describes what the handler does, not when it is used.

**Rules:**

- **Every `drive_page` produces at least one `log_and_screenshot`.** A `drive_page` models one page's worth of work and almost always ends by
  submitting / navigating / verifying — it _is_ a page transition. The report's screenshot sequence must let a reader replay the journey `drive_page`
  by `drive_page`; "one screenshot per scenario" collapses a multi-page journey into a single still. (Pre/post fragments are the exception:
  setup/teardown is not the journey being proven — fragment scenarios use plain `log_success`.)
- **One screenshot per `drive_page`, on the act that shows its resulting state** — the terminal act in almost every case (the submit, the navigation,
  the verify).
  - When the terminal act is pure glue whose destination is the _next_ `drive_page`'s subject (a "click through to homepage" that the next
    `drive_page` then verifies), screenshot the most meaningful earlier act instead — the one that captures _this_ `drive_page`'s page.
  - Never screenshot a mid-fill act (selecting a dropdown, typing into a field). Same page, no state change.
- **Exception — a `drive_page` that drives a _component_, not a page.** When `drive_page` wraps a component interaction (driving a sidebar, toggling a
  widget), don't apply the per-`drive_page` rule mechanically — and don't reflexively skip it either. Screenshot when **either** holds:
  - The interaction is itself a _visible_ part of the journey — a sidebar sliding in, an overlay opening, a panel expanding. The user saw that frame;
    the report should have it. A visible component change is as much "the journey" as a navigation.
  - It produced a page state worth a frame that an adjacent `drive_page` doesn't already capture.

  Skip only when the interaction is invisible (no on-screen change) **or** redundant with an adjacent frame. The question is never "is this a
  `drive_page`?" but "did the user see something here that the journey would otherwise miss?"

- **No manual failure shots.** With `autoscreen_on_fail=True` on the `TestSuite` adapter, the framework fires a burst of 4 shots on any failure. The
  burst is intentional (catches transient UI states like toasts and flash messages) — do not add manual fail screenshots.

## Scenario fragments

Reusable pre/post-conditions live under `src/tests/scenarios/_fragments/`. Wire them via:

- `pre_test_scenarios_fragments=[fragment_fn, ...]` — before the main scenario chain.
- `post_test_scenarios_fragments=[fragment_fn, ...]` — after.

A fragment has the scenario shape `(driver, logger: ILogger) -> list[ChainRunner]` — `driver` is the adapter's driver type (`WebDriver` for Selenium,
`PlaywrightDriver` for Playwright). The framework concatenates pre + scenario + post into one `ChainRunner` sequence.

### When to extract a fragment

- **Don't extract preemptively.** Two scenarios sharing 3 acts is a coincidence. Wait for **3+ scenarios** with the same block.
- **The block must be a precondition/postcondition, not the focus of any test.** A login-focused test doesn't use a `login_as_X` fragment — login _is_
  the test there, and uses `log_and_screenshot` for the meaningful page transition. The fragment uses plain `log_success` because login-as-setup is
  not a journey frame in callers' context.
- **Unhappy-path tests stay self-contained.** Tests like `failed_logins` or `unauthenticated_*_access` don't use the auth fragment — they must stay
  independent of authenticated state.

## Data-driven tests

When several scenarios share the same flow and only inputs vary, generate them from a dataset. Pattern (mirrors `ocarina-example/.../multi_login.py`
in <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-example>):

1. **Dataset** — frozen dataclass + a `Sequence[Case]`. A separate module under `<feature>/datasets/<name>.py` when reused; inline in the scenario
   file when tiny.
2. **Scenario factory** — `_create_<name>_scenario(case: Case)` returns the closure binding the case into the chain (return type is the adapter's test
   scenario — `SeleniumTestScenario` / `PlaywrightTestScenario`).
3. **Test list comprehension** — `<feature>_tests = [create_<adapter>_test(name=…, test_scenario=_create_…(case)) for case in cases]` (the adapter's
   `create_*_test` — `create_selenium_test` / `create_playwright_test`).
4. **Suite wiring** — unpack: `tests=[*<feature>_tests, …]`.

### When to use it

- **Same flow shape, varying parameters.** Identical `drive_page` structure differing only in input values is a candidate. Three is a clear win.
- **Don't force it when terminal-step semantics differ a lot.** A dataset works when branches are one conditional act; if every case needs a bespoke
  verification chain, the list comprehension hides more than it expresses.
- **Test names come from the data.** Use a `_test_name(case)` helper or an f-string so the name is meaningful in `pretty_print_results` output.
- **Test names must not contain `/` or `\`.** Ocarina writes the test name as a filename; either slash creates a missing subdirectory and the run
  fails at step 1 with `[Errno 2] No such file or directory`. Use `-` (e.g. `back-forward`, not `back/forward`).
- **Failure cases share the suite, not the structure.** Two failure-mode tests can live in the same suite without sharing a flow shape.

## Shared back/forward navigation — don't hand-roll the dance per POM

A POM needing back-button navigation reuses a single shared implementation of the capture-URL + back/forward + wait-for-URL-change pattern rather than
duplicating it. The principle is constant: don't re-implement the `back()` → wait-for-change dance in each POM. The shape is adapter-specific → see
the adapter appendix: Selenium ships `SeleniumBackAndForwardNavigationMixin`; on Playwright, drive `page.go_back()` / `page.go_forward()` through
`driver.submit` (check whether a navigation mixin ships before hand-rolling — `understand-ocarina`; if none, extract a shared helper rather than
copying the dance).

## Conventions

- **Read the FRD first.** Element IDs, form field order, URL paths come from the FRD (whatever format your project uses).
- **Public-demo SUTs: no env vars / dotenv.** CURA is a public demo; its URL and credentials live in `src/constants/` and are imported.
- **Every other SUT: secrets come from the environment**, through Ocarina's `EnvGetters` (`ocarina.opinionated.infra.env`), with `Literal` keys that
  mypy checks. Locally they are in a gitignored `.env`, in the CI in its secrets. Never in the source, never in a chat. Use accounts made for the
  tests, with the fewest rights possible. The Playwright example has the pattern in `adapters/agnostic/env_getters.py`.
- **A secret typed in a page is hidden on every screenshot.** Many apps show an API key in clear text while it is typed, and the CI hands out the
  screenshots: on a public repository, to anyone. Hide the field in **one** screenshotter that everything uses, the watchers included. Mind the
  fallback: when the full page fails, Ocarina calls the driver's own `save_screenshot`, without your mask. Test it with a **fake** key, and look at
  the picture. Videos and Playwright traces show the secret too: never upload them. A key that may have been seen is replaced, not hidden. → see the
  adapter appendix.
- **URLs go in `src/constants/urls.py` as full URLs.** Never inline a URL in a scenario, page, or connector. POMs take a single
  `url: str = <DEFAULT_URL>` parameter, defaulted to the constant. Scenarios construct pages with just `Page(driver=driver)` and pass `url=...` only
  to override. Same rule for shared fixture data (credentials, hardcoded names) — extract to `src/constants/<topic>.py`.
- **Opinionated CLI keys.** Never rename keys read from the adapter's CLI store singleton (`SeleniumCliStoreSingleton` /
  `PlaywrightCliStoreSingleton`) — it's `"workers"`, not `"max_workers"`. The key names are Ocarina's convention and are shared across adapters.
- **Log factories, never inline lambdas.** `.failure(log_error("msg"))` / `.success(log_success("msg"))`.
- **`TYPE_CHECKING` guard.** All type-only imports live inside `if TYPE_CHECKING:`, after all runtime imports.
- **`transient_errors`.** Add types here only when they should auto-retry. Deterministic findings (e.g. a `BackForwardCacheExposureError`) never go
  here.
- **No dead connectors.** A connector function must be used in at least one scenario; speculative ones are caught in review.
- **No direct HTTP calls.** The suite tests through the browser. Raw HTTP (`requests`, `httpx`, `curl`) is out of scope unless a direct call is the
  only way to functionally exercise a specific user path (state seeding the UI can't produce). When in doubt: if a real user can do it through a
  browser, do it through a browser.
- **POM encapsulates page mechanics.** Don't expose multi-step UI (`open_nav` then `click_link`) to scenarios. Merge into one POM method (e.g.
  `logout()` opens the nav and clicks the link internally).
- **No FRD references outside `#` comments.** Test names, log messages, exception messages, docstrings — none contain `FRD §x.x` / `JIRA-1234` /
  Confluence anchors. Those references belong in the FRD and in inline comments. The FRD number means nothing to someone reading a test report.

## Hard-won rules

Each rule statement leads. History and forbidden footguns follow only when load-bearing.

### Verify SUT behaviour — don't theorise

When the SUT's source is accessible (open source, or you own it), read it before building on a server-side claim. CURA is open source, so the
worked-example command is:

```bash
gh api repos/katalon-studio/katalon-demo-cura/contents/<file>.php --jq '.content' | base64 -d
```

For other stacks: clone a Node/Java/Go/Ruby/Python/.NET repo; pull individual files via `gh api`; for a closed-source SUT with an API contract, read
the OpenAPI / Protobuf / GraphQL schema instead.

When to read it:

- A test fails on a claim you can't observe from the browser (CSRF mechanics, session lifecycle, redirect logic, validation rules).
- A code comment asserts _"the SUT does X"_ and is load-bearing for a workaround.
- You're about to add a workaround based on what you _think_ the SUT does.

Don't reach for the source for things the browser already tells you (rendered HTML, visible errors, URL changes) or things the FRD already documents.

When a comment asserts a load-bearing behaviour, confirm against the source and cite the file/function inline. If the claim is wrong, fix the test and
the comment in the same change.

**Forbidden as workarounds for hypothesised behaviour:** `driver.delete_all_cookies()`; `driver.refresh()` / `location.reload(true)` to "bypass
cache"; query-string cache-busters (`?_=<ts>`); session-reset rituals (logout-then-relogin) "to refresh the CSRF token"; any browser-state
manipulation a real user wouldn't perform. A real user logs out by clicking logout and logs back in by filling the form — nothing more. If the test
needs more than that to pass, the test is wrong or the SUT is broken; in the second case the test should fail (and document the gap), not paper over
it.

_History:_ a propagated `"CSRF token consumed after first booking"` comment in `ocarina-with-ai-example` seeded multiple such workarounds; the
deployed CURA login form has no CSRF token at all (the PHP source calls `$antiCSRF->insertHiddenToken()` but the deployed app doesn't render the
input). Always verify the claim against the deployed app before propagating the workaround.

### Inspect the SUT for security / spec gaps

This is the **encouraged** use of source inspection (when source is available). CURA is a worked instance — full of gaps that the deployed app shows
but the browser alone can't fully explain:

- No CSRF on deployed forms (source calls `$antiCSRF->insertHiddenToken()`; deployment doesn't render it).
- No server-side input validation on the appointment form (client-side `required` strippable; submit accepted).
- No booking uniqueness check (same facility/date/programme accepted N times).
- History rendered in submission order instead of by visit date.
- `session_destroy()` without cookie expiry on logout.
- `$antiCSRF->isValidRequest()` called against an undefined variable in `appointment.php` (a PHP gotcha — the call returns truthy on an undefined, so
  the check is silently bypassed).

Most are invisible from the browser. The source tells you the difference between a correctly-enforced rule and a coincidence.

Proactively read it when:

- Adding or revising a gap test — read first, then write the test against the _actual_ mechanism so the failure message matches reality.
- A gap test passes when you expected it to fail (or vice versa) — find out whether the SUT, the deployment, or the test scaffolding changed.
- A test comment makes a load-bearing claim about server-side behaviour.
- You spot a bug pattern in one file (e.g. an undefined `$antiCSRF` in `appointment.php`) — grep the rest for the same pattern.

Every gap goes into the gap inventory and, if user-facing, into the FRD's known-bugs section (CURA's are in `CURA_FRD.md` §9). The point is that a
future reviewer doesn't have to re-derive what we already know.

### Security testing is functional and static — never active

This is a **functional** test suite. Its scope ends at _what a real user can do through the browser_, plus _reading source for gap analysis_. Inside
that scope:

- Static analysis is welcome and encouraged (the previous rule).
- Functional tests that exercise security-relevant behaviour through the **normal UI/HTTP path** — submitting an empty visit date through the real
  form, attempting a duplicate booking through the real form, asserting no CSRF input by reading the rendered HTML, checking that the back-button
  doesn't expose a logged-out view by pressing back — are fine.

**Forbidden, no exceptions:**

- Crafted attack payloads of any kind: SQL injection strings, XSS / HTML / JS payloads, command injection, header/parameter pollution, path traversal,
  deserialisation payloads.
- Token tampering, signature stripping, cookie forgery, session-fixation attempts, forced-browsing fuzzers.
- Cross-origin POSTs constructed outside the suite, scripted directory enumeration, DOS, rate-floods — anything that escalates from "use the app like
  a user" to "attack the app like an adversary".

The line is intent and shape: a functional test uses the application the way the UI permits; an active security test fabricates inputs the UI would
never produce. "We tested that CURA accepts a duplicate booking" — fine. "We tested `' OR 1=1 --` in the username field" — not this kind of suite.
Active security testing belongs in Burp / ZAP / sqlmap / a dedicated engagement.

**Scripts in the page: the widget's API only.** `execute_script` and `page.evaluate` may call the API of a third-party widget, to enter a value that a
human could enter through it. They must not change what protects the form: `required`, `disabled`, `readonly`, `maxlength`, `pattern`, a hidden field,
the `action`. Suspect a gap in the server's validation? Document it from the source when the profile allows reading it, or as a manual note in the gap
inventory. Never automate it.

### When the CI meets an anti-bot check

A runner in a datacenter often gets a challenge page that no real visitor sees. Confirm it with three signals before you blame the SUT:

1. the failure screenshots show the challenge page, not the app;
2. another browser passes in the same run, or the same browser passes on an ordinary connection;
3. a real person does not meet it.

**Never evade it**: no stealth plugin, no fingerprint patch, no solver, no cached copy of the page.

| Who owns the protection | What to do                                                                                                                                                                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A third party           | Record it in the gap inventory as an **environment artifact**, with the evidence. Keep the browser in the matrix, red. No `continue-on-error`: it would hide the next real regression. A self-hosted runner is possible, if the owner agrees. |
| The team or the client  | The owner adds a narrow exemption for a secret header. The suite reads it from the environment and sends it **to the SUT only**: see the appendix. The profile records the authorisation.                                                     |

### Throwaway probes — when source-reading and the suite don't agree

A **probe** is a one-off script that drives the browser (or raw HTTP) through a suspect flow and prints concrete runtime state (URL, page title, form
HTML, hidden inputs, cookies, inter-request timings, network events). It **bypasses the Ocarina workflow entirely** — no `create_*_test`, no suites,
no campaigns, no assertions. Probes live in a gitignored directory, are **never committed or pushed**, and are deleted once the answer lands in a
durable artifact.

Reach for one when the framework's error surface doesn't show enough — a bare `TimeoutException` or `AssertionError` you can't act on. The trigger is
the visibility gap, not where you are in the test lifecycle:

- **Before** authoring a new test, when the behaviour you're about to assert against is load-bearing and you don't fully trust your model. Probe
  first; design the test around what you saw.
- **During** authoring, when the scenario keeps flaking and the failure mode shifts run-to-run. Stop tuning waits in the dark; print state at each
  step.
- **After** a regression, when the diagnostic points at a symptom (timeout, missing element) but doesn't explain it. Find out whether the SUT changed,
  the deployment drifted, or a parallelism artifact crept in.
- Whenever you suspect a deployment-vs-source discrepancy (the source says X, the live HTML appears to do Y).

A probe is **not** a test (no assertions, not in CI, not parallel-safe), not a long-lived artifact, not something to commit. The output is the
_answer_, not the script — once the answer lands in the gap inventory, the spec doc, a new test, or a source-cited comment, delete the probe.

### Evidence is local — re-derive for every new question

A probe's value is that it removes inference, so it must not _contain_ one — and the same principle extends past the probe itself. A probe's output is
evidence only for what _that_ probe literally did; a prior run's diagnosis is evidence only for _that_ run's failure. Neither extends to a new
question without re-derivation. The trap, in both cases, is reading stale evidence as if it answered the current question.

**For probes — "exact target" means all of: exact locator, exact screen / page state, exact wait condition, exact action.**

- **A locator is half a location — the screen is the other half.** The same selector on two screens is two different targets:
  `By.CSS_SELECTOR, "button[type='submit']"` on the login page ≠ the same on a form page elsewhere.
- **Never infer from a probe written for a different element/screen/use-case.** Real slip: an Enter-on-button probe used `button[type='submit']` while
  the dispatcher it validated used `By.ID, "btn-book-appointment"`. "Probably the same button" is the exact inference the probe existed to kill.
- **Same locator, same screen, same condition, same action.** If the code uses `By.ID, "x"` with `element_to_be_clickable` and `Keys.ENTER`, the probe
  uses the same three. "Close enough" leaves a hole exactly where you needed certainty.
- **One probe, one question, one target.** Reusing a probe for a second target means editing it to the new exact screen/locator/action and re-running
  — not reading the old output.

**For diagnoses across runs — logs, screenshots, and prior comments describe a _past_ failure.** For a _current_ failure, treat them as hypotheses to
test, not conclusions to inherit. Re-derive the cause from this run's evidence (current screenshot, current network response, current source) before
reaching for the previously-tried fix. One extra check is cheap; stacking workarounds on a wrong diagnosis is what ends in a reboot.

### Probe sequences vs ritual workarounds — multi-action "dances"

A scenario sometimes needs a long chain that doesn't map to a single user intent: log in → page A → page B → log out → press back → assert; or submit
→ log out → log back in → submit again → check history. Call any such chain a **dance**. Two kinds, and the difference matters.

**Probe sequence (legitimate).** The dance _is_ the test. Removing any step changes what's being tested. CURA-worked examples:

- `Logout - Session holds under back-forward stress (3 cycles)` — log out, then hammer back/forward against the history page N times; a single
  back-press can miss a cache edge case that only surfaces once the cache has been hit and re-hit.
- `Appointments - Saturation` — 5 sequential bookings _in one session_ probes whether CURA imposes any per-session rate limit. Repetition is the test.
- `History - Empty state on fresh login` → `click 'Go to Homepage'` → `verify homepage` — the click-through is the FRD's specified path (REQ-HIST-4).

**Ritual workaround (not legitimate).** Glue around a _hypothesis_ about SUT behaviour. Symptoms:

- The justifying comment asserts a SUT behaviour ("CSRF token consumed after first submission", "logout doesn't expire the cookie so we must clear
  cookies") that was never verified against the source.
- Removing the step doesn't change _what_ the test exercises, only whether it works.
- The dance touches browser state a real user wouldn't (`delete_all_cookies()`, `location.reload(true)`, query-string cache-busters, manual
  session-cookie expiry).

**When you write a dance,** ask: if a user did exactly this sequence by hand, does each step have a reason from their perspective? Yes → probe
sequence, keep it, document the _concern being probed_ in the scenario docstring. No → stop, read the source, fix the underlying assumption.

The same physical action can be a probe in one test and a workaround in another — intent, not gesture. _logout→relogin as the focus of a
session-integrity probe_ → probe sequence; _logout→relogin between two bookings to "refresh the CSRF token"_ → ritual workaround (removed in
`ocarina-with-ai-example`; the CSRF theory was unsupported by the PHP).

### A cross-browser behavioural difference is a finding, not a test to route around

When a test passes on one browser and fails on another, the divergence **is the result** — that's what the multi-browser matrix exists for. **Never
skip a test on the browser where it fails.**

Investigate which side of the line the failure is on:

- Real user-facing defect → the test is gold; stays red until the app is fixed; finding goes in the FRD / gap inventory.
- Genuine browser/driver interaction defect → document in the gap inventory, keep the test. A red cell that means something beats a green cell that
  lied.
- Test scaffolding that only works on one browser → the one case where you fix the _test_ — but you fix it to work on **both**, never by removing it
  from one.

"Passes everywhere except Chrome" is not a reason to stop running it on Chrome. It is a reason to find out why.

### Functional testing simulates a real human — ask "would a real person hit this?"

Every test here stands in for a person clicking through the SUT (CURA, in the worked example) in a browser. When a test fails — especially on one
browser only — the decisive question is not "why is the automation unhappy?" but: **would a real person, doing exactly this in this browser, hit the
same wall?**

- **Yes** → real user-facing defect. The test is doing its job.
- **No — only the automation path is affected** (the tool can't reach the element a real user reaches) → tool artifact. Fix in the test/POM, not in a
  bug report against the app.

Answer it empirically, not by reasoning — but _how_ you escalate from synthetic toward real depends on the adapter. Selenium has a real
synthetic→trusted gap to walk (`.click()` → re-find → keyboard → ActionChains → CDP); Playwright dispatches trusted input by default, so the question
collapses to actionability. → see the adapter appendix ("Functional testing simulates a real human" / "Trusted input by default").

### Confirming a back-forward-cache exposure — the back-then-reload check

A page served from the browser's back-forward cache (BFcache) is restored from a local snapshot with **no server round-trip** — any server-side access
control (logout redirect, session check, auth gate) never runs. After `driver.back()` lands on a page that should be inaccessible, the URL alone
cannot tell you whether the server _allowed_ it or the browser served a _cache_.

**`back()` → reload.** A reload always reaches the server, unlike back-navigation. If `back()` did not redirect away but a reload does, `back()`
served a BFcache snapshot — the server's invalidation is intact; only the cache layer exposed the stale view. If the reload also fails to redirect,
the server itself isn't invalidating — a worse, separate finding. Two outcomes, two distinct failure messages. (The reload instrument is the adapter's
server-reaching reload — Selenium `driver.refresh()`, Playwright `page.reload()` → see the adapter appendix.)

This is the one place a programmatic reload is legitimate. The "load-bearing SUT behaviour" rule forbids a reload _inserted to paper over_ a flaky
test ("reload to bypass cache and hope it passes"); here the reload **is the instrument of the assertion** — the thing that separates the two causes.
Intent is the dividing line.

**A confirmed BFcache exposure raises a dedicated, non-transient exception** (e.g. `BackForwardCacheExposureError` in `src/lib/errors.py`). Never a
bare `AssertionError`; never a raw driver/`WebDriverException`. The finding is deterministic and must never land in `transient_errors` (and so must
never surface as an auto-retried timeout). Catch the adapter's timeout from the reload-wait and re-raise as the dedicated type. The exception name in
the report _is_ the diagnosis.

BFcache eligibility varies by browser and version — some browsers admit even `no-store` pages to BFcache; others honour `no-store` and re-request.
That divergence is the matrix's job to surface. In `ocarina-with-ai-example`, `HistoryPage.verify_back_button_did_not_restore_view` is the worked
example, split across `post_logout_bfcache_exposure` and `post_logout_server_invalidation`.

### Known gaps raise a dedicated exception, never a retried one

The BFcache rule above holds for **every** intentional-fail test: it raises a subclass of `KnownGapError`, never `PageVerificationError`, a driver
timeout, `AssertionError`, or anything listed in `transient_errors`.

```python
class KnownGapError(Exception):
    """A confirmed defect of the SUT. Never in transient_errors: no retry."""


class BackForwardCacheExposureError(KnownGapError):
    """The browser restored an authenticated page after logout."""
```

- **Why**: a retried gap fails several times with full timeouts before the red that everyone expects, and the report shows retries, as for a flake.
- `KnownGapError` inherits from `Exception`, directly or through `ComparisonError`, so that no parent class can bring it into `transient_errors`.
- In the page object, catch the driver's timeout and raise the gap error with a message that says what the SUT did.
- **No bare `AssertionError`** in `src/pages/`: see the next rule for the other failures.

### A flake never fails a journey, a wrong result is never retried

**A test must not be turned away from its target by a random error.** A journey that meets a known flake warns, tries again and goes on: red means
"the journey does not work", never "we were unlucky". To test the flake itself, write a separate test for it, without retries
(`introduce-pom-retries`, the two-test split).

So a check accuses the SUT only when it **sees** the fault:

| What happened                                                                       | Error                         | Retried   |
| ----------------------------------------------------------------------------------- | ----------------------------- | --------- |
| Something did not show up in time: a page, a message, a redirect                    | `PageVerificationError`       | Yes       |
| The page **shows** a wrong result: another clinic, a history on screen after logout | `UnexpectedResultError`       | **Never** |
| A known flaky step is refused at every attempt of its `_with_retries` loop          | `UnexpectedResultError`       | **Never** |
| A known gap                                                                         | A subclass of `KnownGapError` | **Never** |

```python
class UnexpectedResultError(Exception):
    """The page shows a wrong result. Never retried."""
```

- **Why**: a defect that shows a wrong value one time in three passes at the second attempt. The run is green, and nobody sees the defect.
- `UnexpectedResultError` inherits from `Exception`, directly or through `ComparisonError`, and is never in `transient_errors`.
- **A timeout is not a proof.** The page can be slow, or another random error came first. When it runs out, look at what is on screen: the history is
  displayed without a login → `UnexpectedResultError`; nothing decides → it stays retried. A real defect is still red after the last attempt.
- **A green that needed several attempts is a warning to read**, not a clean green: `Test died! Life: 1/9` in the terminal.
- **A loop that runs out**: compare its count with the rate of the flake. Ten refusals in a row of a form that refuses 17 % of the time happen twice
  in 100 million: the step is broken. If bad luck can explain it, raise the count.

### Prove that a check can still fail

A green run shows that the suite passes. It does not show that it still catches a defect. After any change to **how a check fails** (its error class,
`transient_errors`, a wait, the `on_failure` hook of `act`), prove both:

1. **Compare before and after, check by check**: which error it raised, which one it raises now, and whether each is retried. A check that failed at
   once and is now retried is a loss, even if every test keeps its colour.
2. **Inject the fault**, on a throwaway copy: make the page object read a wrong value **once**, then run. The test must be red. Then make an expected
   element missing **once**: the test must warn and end green; missing **always**, it must be red. Try it on the old code too: it shows what the
   change did.

The same known reds as before, or zero findings from a script, are not that proof: neither looks at a defect that the SUT does not have today.

**A rule is not a proof either**, this file included. Before you apply one across a suite, write what it changes for a defect that comes and goes. If
the suite then sees less, stop and report the rule.

_History:_ a rule of this book asked for `PageVerificationError` everywhere. Applied to `ocarina-with-ai-example`, it made 15 checks of a result
retryable: a wrong clinic on the confirmation could pass at the second attempt. The runs kept the same reds, and the checker had 0 findings. Its
correction went too far the other way: every timeout became a wrong result, and one slow message turned a whole journey red. Prove **both** sides: a
wrong value seen once is red, a flake met once is green with a warning.

### Scenario file structure

**One scenario per file.** Hand-written multi-scenario files are not allowed — split them. The only exception is **data-driven families**, where a
factory generates N tests from a `Sequence[Case]` and lives in one file because the flow is shared and only inputs vary.

**Top docstring gives the flow as arrows.** A reader must know exactly what the file exercises before reading any code. The arrow form
(`open page → fill form → submit → verify confirmation`) is the same mental model as the scenario itself (chained `act()` calls). The docstring also
lists pre/post-fragments and any setup/teardown specific to the file. If a section has none, write `(none)` — explicit "no setup" is information.

```python
"""Submit the primary form and verify the result lands in history.

Flow:
  open form → fill (field1, field2, field3) → submit
  → verify confirmation → open history → verify submitted record matches input

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""
```

**All `create_*_test()` at the bottom.** When a file declares more than one test, group all scenario-builder functions first and all the adapter's
`create_*_test(...)` assignments (`create_selenium_test` / `create_playwright_test`) at the bottom in one block. Never interleave scenario → test →
scenario → test. A reader should be able to glance at the bottom and see the file's public surface — names, fragments, wiring — without scanning every
scenario body.

```python
def _scenario_a(driver, logger): ...
def _scenario_b(driver, logger): ...
def _scenario_c(driver, logger): ...

# create_*_test = the adapter's test factory (create_selenium_test / create_playwright_test)
test_a = create_test(name="...", test_scenario=..., pre_test_scenarios_fragments=[...])
test_b = create_test(name="...", test_scenario=..., pre_test_scenarios_fragments=[...])
test_c = create_test(name="...", test_scenario=..., pre_test_scenarios_fragments=[...])
```

### POM selectors live at the top of the class

All of a POM's selectors belong in **one block** at the top of the class — immediately after the docstring (Selenium `By.*` tuples as class
attributes) or at the top of `__init__` (Playwright string locators, which need the driver to build). No locators declared further down next to the
method that uses them. A POM's selectors are its contract with the DOM; one place means a reader updating an element ID, auditing for fragility, or
grepping finds them instantly. The selector _form_ is adapter-specific → see the adapter appendix.

### Always wait for an element to be ready — never read the DOM raw

The principle is adapter-independent: **never operate on an element snapshot taken before the element is ready.** A raw, un-waited read snapshots the
DOM at call time and either misses or goes stale while the page is still rendering — intermittent and hard to reproduce. Every POM method that locates
an element waits for the right readiness condition first (clickable to click/type, visible to read text, present to script against, gone to assert
disappearance, URL-changed to assert a redirect).

How you wait is the biggest adapter difference, so the mechanics live in the appendix:

- **Selenium** — explicit `WebDriverWait` with the matching `expected_condition`; the implicit wait is 0; `find_elements` plural after `verify()` is
  the one exception. The full condition table is in `CLAUDE.selenium.md`.
- **Playwright** — locators auto-wait per action, up to `--wait-timeout`; there is no implicit wait and no condition table, but a present-element
  `wait_for(state="hidden")` can blow the whole budget — race the two outcomes. See `CLAUDE.playwright.md`.

**Not an exception: "this page is static / already loaded / verify() ran first."** Don't skip the wait on reasoning about a specific page. The rule is
a principle, not a per-page observation; "exceptions by reasoning" reintroduce the flakiness the rule exists to prevent. Only the adapter-listed
exceptions are valid.

### Widget-decorated inputs: drive the widget's API, don't fight its intercepts

When a third-party widget decorates a plain `<input>` (datepicker, autocomplete, masked-input, rich-text editor, etc.), its own keyboard/click
handlers intercept ordinary field interaction, click-outside, and focus changes. Fighting those intercepts yields a fragile sequence (type → escape →
tab → click around the overlay → hope).

The pattern: bypass the widget's user-facing interface and drive its own affordance/scripting API, then make the widget reflect the new state. The
form sees a normal `<input value="...">` on submit; the widget doesn't fight you because you went through its own API. **Corollary:** when a widget
can render an overlay on top of nearby elements, fill the widget-backed field _last_, or close the widget before interacting with the next field.

The concrete realisation (Selenium: set value via `execute_script` + the widget's hook; Playwright: locator affordances + idempotent toggles) → see
the adapter appendix. Worked examples: CURA's `txt_visit_date` Bootstrap datepicker (`ocarina-with-ai-example`, Selenium); the OTP-checkbox label
toggle in `DashboardLoginPage` (`ocarina-with-playwright-example`).

### Setup/teardown actions: prefer the URL, save the UI click for the test that owns it

When a feature has a URL-level entry point (a GET that performs the action server-side and returns a known target page) and the same feature is
reachable via a UI element wired through scripted event handlers:

- **Tests where the action is incidental** (pre/post-fragments, intermediate state transitions) use the URL. `driver.get(<action_url>)` is direct, has
  no event-handler dependency, and blocks until the server's redirect lands.
- **Tests where the action is the subject under verification** ("the sidebar link still works", "the submit button still routes correctly") click the
  UI element, because _that path_ is what they assert.

This keeps unrelated tests focused while preserving a dedicated test that owns the UI path and fails loudly if event wiring breaks.

Worked example (in `ocarina-with-ai-example`): `Sidebar.logout()` uses `driver.get(LOGOUT_URL)` because logout is teardown in every test except one;
`Sidebar.logout_via_sidebar()` drives the real `#menu-toggle` → Logout-link click and is used by exactly one test, `logout.py`, which owns that path.

**Watch the justification, not just the split.** CURA's `Sidebar.logout()` originally carried "a jQuery dispatch race that proved unreliable in
headless Chrome" — and that was false. A probe drove the exact sidebar path in clean headless Chrome (password manager off, as
`create_drivers_pool.py` builds it) and it worked 5/5; the "race" was the Chrome password-breach modal swallowing the click, the same misdiagnosis as
the Enter-on-button case (see "Form submission paths"). The URL-for-teardown split is still right — but on its real merit (a direct GET is the most
reliable way to _reach_ a post-action state), never on an invented browser bug. If you write "prefer the URL because the UI path is flaky", prove the
flakiness with a probe first or don't claim it.

### Shared UI components live in `pages/components/`, named for the component

Some UI is not a page — it is chrome rendered on _every_ page (a sidebar, a header, a cookie banner, a global modal). It has no URL, isn't a
navigation target, and parking its actions on one arbitrary page object (or in a vague `commons.py` grab-bag) misleads every reader about where that
behaviour belongs.

Model each such component as its own POM under `src/pages/components/`, **named for the component**, not for its role:

- `pages/components/sidebar.py` → `class Sidebar` ✓
- `pages/components/commons.py`, `pages/components/shared.py`, `pages/components/misc.py` ✗ — "Commons" is not a thing on the screen; `Sidebar` is. A
  grab-bag filename invites a grab-bag class.

One component, one file, one class. A component POM still subclasses `POMBase` (+ `SeleniumTitleMixin`); `verify()` checks the component is present
(in CURA, `Sidebar` verifies `#menu-toggle`). Connectors live in `connectors/test_steps/<component>.py`, mirroring the filename. Worked example:
`Sidebar` in `ocarina-with-ai-example` owning `logout()`, `logout_via_sidebar()`, and the nav-link methods.

### TYPE_CHECKING imports must be verified against the actual module

With `ignore_missing_imports = true` in `pyproject.toml`, mypy will not flag a wrong import path inside an `if TYPE_CHECKING:` block — the name
resolves nominally at type-check time and never runs, so typos and wrong-module references persist silently. Verify any new `TYPE_CHECKING` import
against the actual module's public API rather than copy-pasting from a similar-looking module.

Example: in Ocarina, `ILogger` lives at `ocarina.ports.ilogger`, not at `ocarina.custom_types.logger` (that module does not exist).

### Alias imports that shadow a kwarg or local name

When the same identifier is both a kwarg of a function you call and the name of a function/symbol you import, the import shadows the kwarg in your
module and produces confusing call-site errors. Alias the import under a private name (`_xxx`).

Example: `from ocarina.opinionated.launcher.bootstrap import run_plugins as _run_plugins` because `bootstrap(run_plugins=...)` also accepts a
`run_plugins` kwarg.

### Long string literals — implicit concatenation

When a strict linter enforces a line length (Ruff's default `E501` is 88 chars) and a string literal in `.failure()` / `.success()` would exceed,
split with Python implicit string concatenation — adjacent literals separated by whitespace are joined at compile time:

```python
.success(
    log_success(
        "First part of the message "
        "continued on the next line"
    )
),
```

No backslash continuation, no `+` concatenation, no f-string tricks. Run `ruff format src/` after to normalise indentation, then `ruff check src/` to
confirm `E501` is resolved.

### Form submission paths — and verifying _why_ one "doesn't work"

Three interactions submit a form, all legitimate browser behaviour and all valid dispatcher paths: clicking the submit control; Enter on a focused
text input (HTML implicit submission); Enter on a focused submit button. A POM exposes them as a random-choice dispatcher dict, drawn with `get_rng()`
so that `--seed` replays it, and logs the path it chose before taking it, so that a failure can be replayed (see `review-submit-dispatchers`); which
forms expose which dispatchers is per POM and belongs in the test-strategy doc. The concrete primitives are adapter-specific (`element.click()` /
`send_keys(Keys.ENTER)` vs `locator.click()` / `locator.press("Enter")`) → see the adapter appendix.

The one real caveat is a JS widget bound to an input that intercepts Enter — CURA's Bootstrap datepicker on `txt_visit_date` toggles its calendar on
Enter instead of submitting, so Enter-on-that-input is not a submission path (Enter-on-the-submit-button still is). See "Widget-decorated inputs".

**The hard-won part:** _"Enter on a `<button>` is unreliable"_ was once treated as fact and propagated into three files in `ocarina-with-ai-example` —
a **misdiagnosis**. The Chrome password-breach modal was silently swallowing _all_ input after a login (clicks included); "Enter didn't submit" got
pinned on the interaction path rather than the modal. A probe later showed Enter-on-button submits 12/12 in a clean browser (with the password manager
disabled per `create_drivers_pool.py`). Before you declare an interaction path unreliable, find out _why_ it failed; a swallowed input, an
intercepting widget, and a genuinely-bad path all look identical from "the form didn't submit."

### No magic numbers — least of all in log messages

A magic number is a bare literal whose meaning isn't obvious from a name. Two rules, the second stricter:

1. **In code:** a literal carrying meaning — a count, an offset, a threshold — gets a named constant. Genuinely arbitrary values are allowed (a date
   offset just needs to be "far enough out") but justified in a comment and kept as implementation detail.
2. **In log / `success` / `error` / screenshot messages: never.** A hardcoded number in a log line is the surest way to produce a stale, noisy log:
   the message says `5` while the code does something else, and the reader trusts the message. It also adds nothing — the log already enumerates the
   events. A reader seeing five `Booking confirmed` lines knows it happened five times; writing "5" into a sixth line is dead weight. If a quantity
   genuinely must appear, interpolate the named constant (`f"... {_SATURATION_COUNT} ..."`) so it can't drift — but first ask whether it needs to be
   there. Usually not; let the log's own line count speak.

**A message must never claim more than its `act` verified.** A `.success(...)` line states exactly what the `act` it hangs off just checked — no more.
"All N submissions recorded" is a lie if the assertion only confirmed one of them (this was a real bug: a saturation test whose check proved "value
appears ≥ once" while its message announced "all 5 recorded"). If you want the message to say "all N", the assertion behind it must verify all N. An
overstated message is worse than no message, because the reader believes it.

### Use the constant — never retype its value

A value bound to a named constant or variable belongs everywhere by that name: in code, in messages, in test names, in fixtures. Retyping the literal
duplicates the source of truth — change the constant, miss one of the copies, and the suite quietly contradicts itself. That is what variables _exist
for_.

_Example:_ a test imports `DEMO_USERNAME` and uses it correctly in `login_with_credentials(DEMO_USERNAME, DEMO_PASSWORD)` and in
`f"Submitted login as {DEMO_USERNAME}"` — but the test name slipped through as `"Valid Login - John Doe"`. Wrong; should be
`f"Valid Login - {DEMO_USERNAME}"`.

The one exception is the constant's own definition (`DEMO_USERNAME = "John Doe"` — by definition the literal lives there). Everywhere else
interpolates. If you find yourself typing a value that already has a name in scope (or one easily added to `src/constants/`), use the name — or add
one.

### Datasets are authoring decisions — stop and ask before running

A test dataset is not implementation detail. It is a deliberate authoring decision about _what_ to exercise: which input, which date, which
credentials, which combination of fields, which edge values. Those choices belong to the user, not to whoever happens to be typing.

**When you create or modify a dataset, do not run the tests automatically.** Stop, report what you added or changed ("I built these cases: X, Y, Z; I
changed Q from A to B"), and wait for the user to review and approve — _then_ run. This applies to anything that is meaningfully _test input_:

- explicit case tuples (dataset rows, inline failure-case lists),
- lists of values used as test data (date matrices, batch inputs),
- module-level constants used as test inputs (named values, comments embedded in submissions),
- new credentials or usernames,
- pairwise models, and the rows that a script computes from them: two approvals, one for the model and one for the rows.

**When nobody is there to approve**, there are two paths and no other:

1. **Stop before the live run** (the default). Write the constants, page objects and scenarios, run the static checks, then present the dataset.
2. **Run only what is already approved**: datasets already in `src/constants/`, or a kind of data that a human pre-authorised in a signed clause of
   `CLAUDE.profile.md`. Never write that clause yourself.

"Run first, ask afterwards" is not a third path, even with fictitious values.

**Never use real personal data as an input** (a real e-mail, phone number, funded wallet), even on an app that stores nothing: the screenshots and the
DOCX proofs copy it, and they are shared.

Mechanical refactors that don't change the data (renaming a field, reordering, restyling) don't trigger this — only changes to _what is being tested_.
When in doubt, treat it as a dataset change and ask.

A silent dataset choice plus a green run looks like "I ran the tests successfully" while quietly imposing the author's idea of coverage on the user.
Stopping surfaces the decision.

### Strict linter conventions

When a project enables a strict ruleset like Ruff's `select = ["ALL"]`, a few rules come up a lot. Know them so you can read suppressions and write
clean code:

- `TC002` / `TC003` — runtime imports must not be in `TYPE_CHECKING` blocks.
- `S105` — hardcoded passwords flagged; suppress with `# noqa: S105` on credential constants.
- `D401` — docstrings in imperative mood ("Build…" not "Builds…").
- `ANN` — return type annotations required on public functions.

## Dev setup and quality checks

Both are walked by the `setup-environment` skill (venv, dev tooling, the Ocarina skill battery copied into Claude Code's skills directory,
`CLAUDE.local.md` paths, the `ruff` / `mypy` / `pre-commit` quality loop, and a smoke-check of the runner). Run that skill on first checkout or after
any change that would alter `pip install` resolution. The quality loop — `ruff format src/` then `ruff check src/` then `mypy src/` then
`pre-commit run --all-files --config .pre-commit-config.yaml` — runs before every commit and must match what CI runs.

## CI workflows

Two workflows are conventional:

| Workflow     | Trigger             | What it does                                                                                |
| ------------ | ------------------- | ------------------------------------------------------------------------------------------- |
| `<name>_ci`  | every PR            | Lint + typecheck (`ruff format` check, `ruff check`, `mypy`). Fast; gates merges.           |
| `<name>_e2e` | manual or scheduled | Full cycle on a multi-browser matrix, `fail-fast: false`, `--workers N`, uploads artifacts. |

The e2e matrix uses `fail-fast: false` — a Firefox failure doesn't abort Chrome. **Never collapse the matrix to a single browser** to "simplify" a
run; browser-specific back-navigation (BFcache, session) is exactly what the matrix catches. Both jobs must pass before calling the suite green.

**Lost artifacts must be visible.** Logs, screenshots and reports sit in hidden folders, which `upload-artifact` skips without
`include-hidden-files: true`. Never set `if-no-files-found: ignore` on them. The first run of a job writes to `.ocarina_logs/`, the next ones to
`.ocarina_logs_<id>/`: upload `.ocarina_logs*/`. **The CI runs the same hooks as you**: `pre-commit run --all-files`, not a second copy of the `ruff`
and `mypy` commands.

If e2e is manual, it doesn't gate merges — it's explicit and expensive. To require it on a PR, dispatch from the branch and link the run in the PR
description.

## PR descriptions

Two required sections, every PR:

- **`## Summary`** — what changed and why, one short paragraph. Lead with the rule or pattern you applied, not the file list.
- **`## Test plan`** — checklist. `[x]` what you ran locally (`ruff format && ruff check && mypy`, full e2e cycle); `[ ]` what only the manual e2e
  workflow can confirm (artifact upload, cross-browser parity, fresh DOCX render). State the local result: `All N tests pass locally (X.Xs)`. The PR
  gate runs `lint-and-typecheck` only, so this is the sole functional signal until someone dispatches the e2e workflow.

When the PR touches tests, page objects, connectors or gaps, the test plan also has: `[ ] Suite hygiene clean (suite_gardener.py --strict)`. The
script is in the `audit-ai-setup` skill.

### Hierarchy slice (when test boundaries shift)

Ocarina's `Cycle → Campaign → Suite → Test` hierarchy makes impact legible in two lines. When a PR adds, removes, relocates, or renames anything in
that hierarchy — including moving a test in or out of the smoke gate — render the affected slice as a tree under the Summary:

    Smoke (fail-fast gate):
      Prerequisites
        └─ Authentication baseline       (valid_login)

    Main:
      Authentication
        ├─ Session management             (logout)
        └─ Failure modes                  (failed_logins + unauthenticated_access)
      Submissions
        ├─ Happy paths                    (submission_tests, data-driven)
        └─ History                        (view_history)
      User journeys
        └─ Cross-feature flows            (submit_and_verify_history)

When only part of the cycle is touched, render only that part — but keep smoke visible if the change crosses the gate. Annotate name diffs inline
(`old → new`) inside the leaf node.

Skip the tree for changes that don't shift boundaries: constant extraction, POM cleanup, scenario-internal refactors, CI tweaks, doc-only changes.
Those are prose with a Summary and Test plan.

### Optional sub-sections

Use them when they earn their space:

- **Filesystem / Suites / Campaigns** — a short before-after when several files move at once.
- **CLAUDE.md** — when CLAUDE.md is touched, list the sections added or edited.
- **Net delta** — `Net: +N / −M lines, K fewer files` is more honest than "small refactor".

### Stacking and rebasing

When a PR's base branch is squash-merged, the dependent PR auto-closes (its base branch is deleted). Rebase the dependent branch onto the new `main`
and reopen — title and body can be reused as-is. Note in the new PR that it replaces the auto-closed one.
