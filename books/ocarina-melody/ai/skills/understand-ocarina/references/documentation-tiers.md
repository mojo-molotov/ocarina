# The documentation tiers

Two public doc sites are the primary surface; they answer **different classes of question** and you route by the question, not by a fixed order:

- **Reference — _what_ a primitive is** (signature, contract, lifecycle, exceptions): the **Holy Book** (Tier 1).
- **Intent / cartography / philosophy — _why_ Ocarina is shaped this way, _how the ecosystem fits together_** (repo relations, Railway/functional
  design rationale, ecosystem-wide CI/CD, tester independence): the **book `from-ocarina-to-igor`** (Tier 1B).

Many real questions touch both ("how does `match_page` work _and why does it retry the way it does_"): get the contract from the Holy Book and the
rationale from the book. Below each primary site is its own clone-and-build fallback; the source and example clones sit beneath both.

### Tier 1 — Ocarina Holy Book (LLM-oriented reference, public)

The canonical LLM-facing **reference**, hosted at:

```
https://mojo-molotov.github.io/ocarina-holy-book
```

(Adapt if the live URL has changed — verify with the user before reverting to a cached or alternate location. The URL above is the documented public
home at the time this skill was authored.)

The Holy Book is **the primary source for reference questions** when reachable. It's structured for LLM consumption: page-per-concept, examples, type
signatures, contracts.

**Fetch specific pages directly** once the page-list is known. Search the web only when looking for a concept whose page name is unknown.

### Tier 1B — the book `from-ocarina-to-igor` (intent, cartography, philosophy, public)

A chaptered reverse-engineering of the **whole Ocarina ecosystem** — the companion to the Holy Book's per-primitive reference. Hosted at:

```
https://mojo-molotov.github.io/from-ocarina-to-igor/
```

This is **the primary source for the _why_** — design intent, the six-repo cartography, the functional/Railway rationale, ecosystem-wide CI/CD, the
philosophy of tester independence. It's a Hugo + hugo-book site (EN default, FR via the language switcher) with Pagefind search (`⌘K` / `Ctrl+K`). The
chapter map, useful for choosing the page to fetch:

| Chap. | Subject                                                     |
| :---: | ----------------------------------------------------------- |
|  00   | Big picture: cartography, execution flow, repo relations    |
|  01   | Philosophy of Igor Casanova                                 |
|  02   | The Ocarina framework, internal mechanics                   |
|  03   | Functional programming with Ocarina (Effect, Thunk, Result) |
|  04   | Internal tests of the framework                             |
|  05   | The Igoristan (public SUT)                                  |
|  06   | `tests-workers` (Vercel Edge backend)                       |
|  07   | `ocarina-example` (canonical Selenium suite)                |
|  08   | `ocarina-with-ai-example` (AI-co-authored suite)            |
|  09   | The Holy Book (docs + AI skills)                            |
|  10   | CI/CD across the whole ecosystem                            |
|  11   | The independence of testers                                 |
|  12   | The manifesto, deciphered                                   |
|  99   | Glossary, file index                                        |

**Fetch the chapter page** at `https://mojo-molotov.github.io/from-ocarina-to-igor/<NN-folder>/` once the chapter is known; a web search (or the live
`⌘K` Pagefind index) when the chapter is unknown. The folder slugs match the table (`00-big-picture/`, `03-functional/`, …).

### Tier 2 — doc-site repos (cloned + built locally, when Tier 1 / 1B unreachable)

When a public site isn't reachable (DNS / not-yet-published / offline / 404), fall back to **that site's** source repo. The skill **clones, builds,
and reads** the built artifacts locally. The fallback is per-site: a 404 on the Holy Book doesn't mean the book is down too.

Standard local homes (proposed, confirm with user before creating):

```
<gitignored>/ocarina-holy-book/        # Holy Book repo  (mojo-molotov/ocarina-holy-book)
<gitignored>/from-ocarina-to-igor/     # the book repo   (mojo-molotov/from-ocarina-to-igor)
```

Both are **Hugo + hugo-book** sites: the book builds via its `site/build.sh` (Hugo with minification + a Pagefind index via `npx`); confirm the Holy
Book's generator from its README rather than assuming it matches. Either way, **read the repo's README on first clone and follow its build
instructions** — don't assume the build invocation. Read the built artifacts (commonly `site/`, `public/`, `build/`); the built form is preferred
because it matches what the public site serves.

### Tier 3 — Ocarina source clone (`<gitignored>/ocarina/`)

For questions the docs don't answer — internals, undocumented edge cases, type-level details, decorator chains. The source is the ultimate authority
on behaviour but the worst authority on intent: for the _why_, the book (Tier 1B, esp. chapters 02/03) is the deliberate explanation; the source only
shows the _what_.

Already present per memory:

- `<gitignored>/ocarina` — the Ocarina source.
- `<gitignored>/ocarina-example` — minimal Selenium example showing canonical patterns.
- `<gitignored>/ocarina-with-ai-example` — richer Selenium example (gap inventory, AI proof, dispatcher dataset, full cycle).
- `<gitignored>/ocarina-with-playwright-example` — the Playwright worked example (same suite as `ocarina-example`, Selenium backend swapped for
  Playwright). May not yet be in the clones memory — see the Tier-4 note.

### Tier 4 — worked-example clones (per adapter)

Canonical reference for _how to use_ the primitives, not just what they are. When the docs describe a concept abstractly and you need the working
shape, the example clones are the canonical _shape_ source. **The right example depends on the project's driver adapter** (the `Adapter:` line in
`CLAUDE.local.md` — Ocarina is adapter-shaped; see `CLAUDE.md` → "Driver adapter"):

- **Selenium** — `ocarina-example` (minimal demo) and `ocarina-with-ai-example` (richer project, gap inventory, AI-friendly conventions).
- **Playwright** — `ocarina-with-playwright-example`. A fork of `ocarina-example` that swaps only the framework-coupling layer
  (`create_playwright_test`, string locators with auto-wait, `driver.submit(lambda page: …)` thread-marshalling, `--browser chromium|firefox|webkit`
  and no `--driver-path`). The test logic — page objects, scenarios, suites, campaigns, the `e2e` cycle — is identical to the Selenium version, so
  it's the canonical place to see **what an adapter swap does and doesn't touch**.

When the question is adapter-neutral (hierarchy, scenario DSL, reporting), prefer the simplest example (`ocarina-example`). When it's adapter-specific
(how waits, locators, or submission differ), read the example matching the adapter in play — and the matching `CLAUDE.<adapter>.md` appendix.

> **Naming note.** The Playwright example's canonical repo is `mojo-molotov/ocarina-with-playwright-example`. The older URL
> `…/ocarina-with-playwright` (as still linked in `CLAUDE.md`) 301-redirects to it — same repo, stale name. Clone the canonical name.
