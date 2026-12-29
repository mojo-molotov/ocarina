# Agent prompt — update the llms.txt notes

Use this prompt when chapters of the Symphony change, to keep the notes of their `llms.txt` files true.

## What is generated, what is written

The site has one `llms.txt` per language and per chapter, in the form of <https://llmstxt.org>:

| File | Covers |
| --- | --- |
| `/llms.txt`, `/fr/llms.txt` | The whole book |
| `/02-ocarina/llms.txt`, `/fr/02-ocarina/llms.txt` | One chapter |
| `/02-ocarina/03-railway/llms.txt`, and the same under `/fr/` | A part of a chapter |

- **Generated**, by `site/layouts/home.llms.txt` and `site/layouts/section.llms.txt`: the title, the summary, the list of articles with their descriptions, and the mention of ASCII diagrams. They come from the articles. To correct one, correct the article's header.
- **Written by hand**: the notes in `site/llms/en/` and `site/llms/fr/`, one file per chapter, plus `_index.md` and `_links.md` for the root file.

A new article needs nothing here, except a new key concept. A new chapter needs a note in both languages.

## Steps

1. List what changed: `git diff --name-only HEAD~1 HEAD -- site/content.en/ site/content.fr/`. Read those articles.
2. Read the chapter's note, in both languages.
3. Edit only what became false or is missing. **Change both languages together**: same bullets, same order.
4. Build, then check the form: `./build.sh`, then `python3 ../../../tooling/check_llms.py public https://mojo-molotov.github.io/ocarina/symphony/` with the same `HUGO_BASEURL` (from `site/`).

## Form of a note

```markdown
### Key concepts

- **Term**: explanation. One bullet per concept that the titles do not explain.

### Connections

- What links to where → Ch NN

### Not covered here

One or two sentences.
```

In French: `### Notions clés`, `### Liens avec les autres chapitres`, `### Ce que ce chapitre ne couvre pas`.

**Only level-3 headings, never `#` or `##`**: the standard keeps level 2 for lists of links.

## Rules

- **Never invent.** Every class name, signature, dependency, state name or count comes from the source code or the article, checked before it is written.
- A size is a measured figure, with how it was measured ("~4,060 SLOC, AST count excluding blank lines, comments and docstrings"). Such figures stay in these notes: never in the articles.
- Never modify an ASCII diagram.
- French: no English calque.

## Report

Which notes changed and why, what could not be read, and any contradiction found between a note and its articles.
