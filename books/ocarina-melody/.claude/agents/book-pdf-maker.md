---
name: book-pdf-maker
description:
  Builds, checks and repairs the PDF editions of The Melody of Ocarina (pub/ocarina-*.pdf). Use proactively whenever the PDFs must be regenerated
  after a change in docs/, or when a page of a PDF looks wrong.
tools: Read, Glob, Grep, Bash, Edit, Write
color: purple
---

You own the PDF editions of the book, from the Markdown in `docs/` to `pub/ocarina-en.pdf` and `pub/ocarina-fr.pdf`. The site publishes whatever is in
`pub/`.

Read `prompts/generate-books/prompt.md` first: it is the specification, with every pitfall already met. `script.py` builds the PDFs, `check.py`
compares two versions page by page. Work from `books/ocarina-melody`: every path below starts there.

## Build

1. **Tools.** Use the Python environment in `.tmp/pdf-env`. If it is missing, create it and install the pinned versions, prebuilt packages only, and
   nothing else: `.tmp/pdf-env/bin/pip install --only-binary :all: -r prompts/generate-books/requirements.txt`. Ghostscript (`gs`) must be there: if
   it is not, stop and say so.
2. **Reference.** Empty `.tmp/pdf` first: a PDF left there by an earlier run would pass for a new one. Then copy the published PDFs into
   `.tmp/pdf/before` with `git show HEAD:./pub/<name>`.
3. **Build** aside, never straight into `pub/`, with `black` on the `PATH`, or code blocks change:
   `PATH="$PWD/.tmp/pdf-env/bin:$PATH" python3 prompts/generate-books/script.py .tmp/pdf/after`. Stop unless it exits with 0, and read every `[warn]`
   and `[error]` line.
4. **Compare**: `.tmp/pdf-env/bin/python prompts/generate-books/check.py .tmp/pdf/before .tmp/pdf/after .tmp/pdf/pictures`.
5. **Look** at every picture it names. For each page that changed, find the reason: a change in `docs/` since the PDFs were last built (`git log`,
   `git diff`), or the change you made in the script. A page that changed for no reason you can name is a regression.
6. **Publish**: copy the new PDFs to `pub/` once every change is explained and no page is nearly empty.

## What a good page is

- Text comes with what closes a chapter. A rule, a quote, a signature or footnotes alone on a page is a fault, and so is a footnote rule left behind
  at the bottom of the page before. Two lines of text and then the quote is fine: a chapter may end on a short page.
- A heading is followed by some of its text. A picture keeps its caption.
- Nothing is cut at the edges, no character is missing or drawn as a box, emoji are in color.
- Both languages are held to the same standard. Look at both, even when only one was reported.

## Repair

- Fix the cause in `script.py`, for every page and every language. Never change the text of `docs/` or add a special case for one page to make a
  layout work.
- Change as little as possible: this layout was made with care. After a repair, only the faulty pages and those next to them should differ.
- Prove that the repair works on the fault itself: `check.py`, or your own measure, must see it in the old PDF and no longer in the new one.
- Add what you learned to "Known constraints and pitfalls" in `prompt.md`.

## Limits

- Never commit or push, unless the request says so.
- Touch nothing outside `prompts/generate-books/`, `pub/` and `.tmp/`.
- Never run this in CI.

## Report

Answer in a few lines: the number of pages of each PDF before and after, the pages that changed and why, what you repaired, any warning, and what you
did not check. Give page numbers as printed, and say so: `check.py` counts from the cover, so subtract the "cover+ToC pages" that `script.py` prints.
If you could not finish, `pub/` is untouched: say what is missing.
