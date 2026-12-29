---
name: understand-ocarina
description:
  "Answer questions about the Ocarina framework from its docs, companion book, source and examples. Use when asked how a primitive works
  (`drive_page`, `match_page`, `Watcher`, fragments, cycles), why Ocarina is shaped this way, or to onboard onto it. Skip for questions about this
  project's own tests (`assess-test-base`)."
---

# Understand Ocarina — start with the two doc sites

A comprehension skill. Ocarina is the framework an Ocarina suite is built on; understanding its primitives, conventions, contracts, and design intent
is a prerequisite for most authoring and review motions. Two public doc sites lead — the **Holy Book** for reference (what a primitive is) and the
book **from-ocarina-to-igor** for intent and ecosystem cartography (why it's shaped this way) — backed by the Ocarina source and the adapter-matched
worked examples. The skill routes to the right source by the question, then falls through to source/examples only when the docs don't answer.

## The documentation tiers

1. Tier 1 — Ocarina Holy Book (LLM-oriented reference, public)
2. Tier 1B — the book `from-ocarina-to-igor` (intent, cartography, philosophy, public)
3. Tier 2 — doc-site repos (cloned + built locally, when Tier 1 / 1B unreachable)
4. Tier 3 — Ocarina source clone (`<gitignored>/ocarina/`)
5. Tier 4 — worked-example clones (per adapter)

Read `references/documentation-tiers.md` before you start: it has the details.

## The lookup priority

For any Ocarina question:

1. **Check whether the answer is already in this conversation / `CLAUDE.md`** — silent if yes.
2. **Pick the primary site by question class.** Reference (what a primitive is) → **Tier 1**, the Holy Book. Intent / ecosystem / philosophy (why, how
   the repos relate) → **Tier 1B**, the book. Fetch the relevant page/chapter. A question that has both halves consults both.
3. **If the chosen site is unreachable** — clone (or update the existing clone of) _that_ repo, build, read the built pages (Tier 2).
4. **If the docs lack the answer** — Tier 3 (Ocarina source) for behaviour, Tier 4 (the adapter-matched example) for shape.
5. **If still unanswered** — surface the gap explicitly. _"The Holy Book, the book, and the source clones don't answer X; the question may need to go
   to the Ocarina maintainers."_

Don't skip tiers without reason. The two doc sites are the LLM-optimised targets; jumping straight to grep'ing source loses the structured framing —
the Holy Book's contracts and the book's rationale — that the docs provide.

## Procedure

### Step 1 — Frame the question

"How does `match_page` work?" — reference lookup, Tier 1 first. "What's the exact signature of `TestScenarioFragment`?" — Tier 1, fall to Tier 3 if
needed. "Why is the suite built on Railway Oriented Programming?" / "How do the six ecosystem repos relate?" — Tier 1B (the book), chapters 00/02/03.
"What's a canonical Watcher callback shape?" — Tier 4 (example clones) primarily, Tier 1 for the abstract framing; pick the example matching the
project's adapter (`ocarina-example` for the simplest Selenium shape, `ocarina-with-playwright-example` for Playwright).

Narrow questions need targeted fetches; broad questions ("walk me through Ocarina's test hierarchy") may need a page or two of the Holy Book; "give me
the lay of the land" questions are the book's job.

### Step 2 — Try the primary site online (Tier 1 and/or Tier 1B)

For a **reference** question, fetch the Holy Book; for an **intent / cartography** question, fetch the book; for a mixed question, both.

```text
Fetch: https://mojo-molotov.github.io/ocarina-holy-book/<page-or-section>       # reference
Fetch: https://mojo-molotov.github.io/from-ocarina-to-igor/<NN-folder>/        # intent / cartography
```

If the page doesn't exist or the site is unreachable, capture the failure mode (DNS failure, 404, redirect chain) — that decides whether Tier 2 is
needed or whether a different page name is the issue.

If the structure of a site is unknown (first invocation, or the layout changed), fetch the index / sitemap first:

```text
Fetch: https://mojo-molotov.github.io/ocarina-holy-book/
Fetch: https://mojo-molotov.github.io/ocarina-holy-book/sitemap.xml
Fetch: https://mojo-molotov.github.io/from-ocarina-to-igor/        # then use the chapter table above
```

Use the index to find the right page; then fetch.

### Step 3 — Fall to Tier 2 (the unreachable site, cloned + built)

Clone only the site that's actually down — the repos are independent. **Confirm the repo URL with the user before cloning**; the skill never clones
unconfirmed repos unilaterally.

| Down site | Repo (confirm before cloning)       | Local home                           |
| --------- | ----------------------------------- | ------------------------------------ |
| Holy Book | `mojo-molotov/ocarina-holy-book`    | `<gitignored>/ocarina-holy-book/`    |
| The book  | `mojo-molotov/from-ocarina-to-igor` | `<gitignored>/from-ocarina-to-igor/` |

```bash
# Clone if absent (else: cd <home> && git pull && cd -)
git clone <repo URL> <local home>

# Read the README for build instructions, then build per it
cat <local home>/README.md
```

Both are Hugo + hugo-book; the book builds via its `site/build.sh`. Don't assume the invocation — read the README first. Read the built artifacts
(commonly `site/`, `public/`, `build/`); the _built_ form is preferred because it matches what the public site would serve.

### Step 4 — Fall to Tier 3 / 4 (source / example clones) if the docs lack the answer

```bash
ls <gitignored>/ocarina
ls <gitignored>/ocarina-example                  # Selenium
ls <gitignored>/ocarina-with-ai-example          # Selenium
ls <gitignored>/ocarina-with-playwright-example  # Playwright
```

The Ocarina source and the Selenium examples should be present per the local-clones memory; the Playwright example may not be yet. If any needed clone
is absent, surface the gap and ask the user before cloning (the URLs are not unilaterally confirmed by this skill).

Search for the symbol, then open the file. Grep the example matching the project's adapter — there's no point reading Selenium `By.*` locators for a
Playwright project, or vice versa:

```bash
grep -rn "<symbol>" <gitignored>/ocarina/src
grep -rn "<symbol>" <gitignored>/ocarina-example                  # Selenium project
grep -rn "<symbol>" <gitignored>/ocarina-with-playwright-example  # Playwright project
```

### Step 5 — Synthesise the answer

For any answer, capture:

- **Source tier(s) used** — Holy Book (page URL) / the book (chapter URL) / source (file:line) / example (file:line).
- **The contract** — type signature, lifecycle, exceptions, side effects.
- **The rationale** — when the question asks _why_, the book's design intent (chapter URL), not a guess.
- **The shape** — a minimal working example (from the adapter-matched example clone, or sketched from the Holy Book).
- **Cross-references** — related skills in the project that touch the same primitive.

The synthesis is the deliverable; the raw fetches are scaffolding.

### Step 6 — Surface the answer

Use the template and the rules in `references/report-template.md`.

## Cross-references

- Related skills: `<list>` (e.g. `analyse-watcher-flakiness` for Watcher questions, `refactor-fragmentation` for TestScenarioFragment, etc.).
- `CLAUDE.md` rule on `<topic>` if applicable.

## Open follow-ups

Read `references/open-follow-ups.md` before you start: it has the details.
