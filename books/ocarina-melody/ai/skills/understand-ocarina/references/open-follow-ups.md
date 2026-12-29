# Open follow-ups

- <if any aspect is unanswered or ambiguous — surface explicitly>.

```

Print the answer. The doc-site pages can be cached locally as a Tier 2 build, but **don't** copy Holy Book or book content into project files —
cross-reference URLs instead, so the canonical source stays canonical.

### Step 7 — Stop. The user picks the next motion.

The comprehension is the deliverable. Acting on the answer (extending coverage, refactoring a POM to use a primitive correctly, auditing a watcher) is
a different motion handled by another skill.

## Hard rules

- **Route by question class, not a fixed order.** Reference → Holy Book; intent/cartography/philosophy → the book. Within a class, only fall through to
  source/examples when the doc tier above doesn't answer. Skipping tiers loses structured framing.
- **Don't answer a _why_ from source alone.** The source shows behaviour, not intent — inventing a rationale from the code is exactly what the book
  exists to prevent. Cite the book's chapter, or say the intent is undocumented.
- **Never assume a doc repo's build system.** Both sites are Hugo + hugo-book today, but read the README first; build per its instructions.
- **Never clone unconfirmed repos unilaterally.** Confirm the URL with the user before cloning either doc site or any example. The existing Ocarina /
  `ocarina-example` / `ocarina-with-ai-example` clones are in memory and pre-confirmed; the book and `ocarina-with-playwright-example` may not be yet.
- **Cite tier + location for every load-bearing claim.** Holy Book URL, book chapter URL, source file:line, example file:line. A claim without a
  citation can't be re-verified.
- **Don't copy doc-site content into project files.** Cross-reference URLs. The Holy Book and the book are the canonical sources; mirroring them in the
  project root makes stale copies inevitable.
- **The doc-site URLs are `https://mojo-molotov.github.io/ocarina-holy-book` and `https://mojo-molotov.github.io/from-ocarina-to-igor/` per the skill's
  authoring date.** If one is unreachable consistently, it may have moved — verify with the user before assuming the URL is broken vs the site is
  unpublished.
- **Match the example to the adapter.** Read the Selenium examples for a Selenium project, `ocarina-with-playwright-example` for a Playwright one (the
  `Adapter:` line in `CLAUDE.local.md`). Reading the wrong-adapter example teaches the wrong locator/wait/submission shape.
- **Per `CLAUDE.md`: security testing is functional and static — never active.** Web fetches stay on the documentation domains; no exploration
  beyond the two doc sites and the confirmed source repos.
- **Don't extend coverage or refactor as part of this skill.** Comprehension only; acting on the answer is a separate motion.
- **`reference_ocarina_repos.md` memory may be stale.** Verify the clones are still at the documented paths before reading; re-clone if missing.

## When to run this skill

- A skill (this one or another) needs an Ocarina contract precisely (signature, lifecycle, exception behaviour) and the answer isn't already in
  `CLAUDE.md`.
- A contributor asks "how does Ocarina do X?" — the Holy Book is the starting point.
- A contributor asks "why is Ocarina built this way?" / "how do these repos fit together?" / "what's the philosophy here?" — the book is the starting
  point, and it's the right onboarding read for someone new to the whole ecosystem.
- After an Ocarina version bump — re-verify contracts that changed.
- Before authoring a new POM / scenario that uses an unfamiliar primitive — comprehension first, authoring second.
- During flakiness investigations when the primitive's behaviour (Watcher daemon timing, retry contract, transient classifier) is load-bearing.

## What this skill does NOT do

- It does not author code that uses the Ocarina primitive. Comprehension only; authoring is `extend-coverage` / `empiricism` / direct edit.
- It does not modify Ocarina source. The source clones are read-only references.
- It does not commit clones (the `<gitignored>/` path is gitignored by project convention).
- It does not mirror Holy Book or book content into the project. Cross-references the URL.
- It does not build a doc site unless its public site is unreachable. Building is the fallback, not the default.
- It does not unilaterally clone repos. Confirms with the user before any new clone (Ocarina / `ocarina-example` / `ocarina-with-ai-example` are
  already in memory; the book and `ocarina-with-playwright-example` may not be yet).
- It does not include attack-shape questions in any doc-site / source query. Per `CLAUDE.md` → "Security testing is functional and static —
  never active".
```
