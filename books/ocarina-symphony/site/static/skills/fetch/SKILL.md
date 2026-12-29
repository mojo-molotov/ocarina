---
name: fetch
description: "Fetch Ocarina primer content at the right depth, chapter brief or full article, from a local copy, a clone or the web. Use it once you know which chapter or article you need."
---

# Skill: fetch-primer

**Goal**: fetch primer content at the right depth — brief only, or full article — depending on context and what the question actually needs.

**Primer base URL**: `https://mojo-molotov.github.io/ocarina/symphony/`  
**Related skills**: `{base}/skills/navigate/SKILL.md` · `{base}/skills/answer/SKILL.md` · `{base}/skills/locate/SKILL.md` · `{base}/skills/synthesize/SKILL.md`

**Prerequisite**: a chapter folder and optional article path (from `navigate/SKILL.md`, `locate/SKILL.md`, or `answer/SKILL.md`).

---

## Decision: which mode are you in?

| Tools available | Mode |
| --- | --- |
| Bash/shell tools (Read, grep, git) **and** repo already cloned | **Local mode** |
| Bash/shell tools, repo not yet cloned | **Clone mode** |
| WebFetch only — no Bash, no filesystem access | **Remote mode** |

---

## Local mode

The repo is at a known path. Use `Read` directly.

```
Brief:    books/ocarina-symphony/site/llms/en/{chapter}.md, and the file names of the chapter's folder
Article:  books/ocarina-symphony/site/content.en/{path-from-navigate}
```

Read the brief first. If the brief answers the question: stop.  
If article depth is needed: read the specific article file. Do not read the whole chapter.

---

## Clone mode

No local copy. Run once, then switch to Local mode.

```bash
git clone https://github.com/mojo-molotov/ocarina.git /tmp/ocarina
```

Then read from `/tmp/ocarina/books/ocarina-symphony/site/content.en/` and `/tmp/ocarina/books/ocarina-symphony/site/llms/en/`.

Clone is preferred over remote fetching: the raw markdown is unprocessed, diagrams are intact, all articles are available offline for the session.

---

## Remote mode

No shell access. Use HTTP fetch only.

### Fetch the brief

```
GET https://mojo-molotov.github.io/ocarina/symphony/{chapter}/llms.txt
```

The brief is the chapter's `llms.txt`. It lists every article with a one-line description and flags which ones contain ASCII diagrams. Read it to decide whether to go deeper.

### Fetch a specific article

Every article is served as Markdown next to its HTML page, at `index.md`. Drop the `.md` of the source path and add `/index.md`:

```
GET https://mojo-molotov.github.io/ocarina/symphony/{article-path-without-.md}/index.md
```

Example:
```
https://mojo-molotov.github.io/ocarina/symphony/02-ocarina/05-orchestration/02-test-executor/index.md
```

A chapter's `_index.md` is served at `{chapter}/index.md`. French versions are under `fr/`, `llms.txt` files included.

If that fails, fetch the source from GitHub:

```
GET https://raw.githubusercontent.com/mojo-molotov/ocarina/main/books/ocarina-symphony/site/content.en/{article-path}
```

### Fallback

If neither the Markdown version nor GitHub gives enough depth, instruct the user to clone the repo:
```
git clone https://github.com/mojo-molotov/ocarina.git
```

---

## Depth rules

**Stop at the brief** when:
- The question is "what exists" / "where is X" / "what does Y do at a high level"
- The brief's key concepts bullet answers it directly

**Fetch one article** when:
- The question names a specific class, method, or flow
- The brief says "see article N" or flags a diagram you need

**Fetch multiple articles** when:
- The question spans a sub-folder (e.g. all of `03-railway/`, all of `05-orchestration/`)
- You need to trace a behavior across several levels (e.g. retry logic: `TestFlow` + `TestExecutor`)
- Hard limit: **8 articles per question**. Above that, ask the user to narrow the scope.

---

## Diagram articles

If a question requires a visual structure, look for the articles that the brief marks "Contains an ASCII diagram". The raw ASCII diagram is only in the source file — fetch it directly (Local/Clone, or its Markdown version in Remote mode), do not rely on the rendered HTML.

Never modify or reformat an ASCII diagram when quoting it.
