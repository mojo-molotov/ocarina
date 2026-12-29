# Ocarina PDF Generator

## What this is

A system that turns a VitePress `docs/` folder (Markdown + images) into two polished A4 PDFs — one English and one French.

| File                                         | Role                                                                |
| -------------------------------------------- | ------------------------------------------------------------------- |
| `prompt.md`                                  | this file, the specification                                        |
| `script.py`                                  | builds the PDFs                                                     |
| `check.py`                                   | compares two versions page by page and finds the nearly empty pages |
| `requirements.txt`                           | the exact versions that made the published PDFs                     |
| `Noto*.ttf`                                  | the fonts                                                           |
| `.claude/agents/book-pdf-maker.md` (project) | the agent that runs all this in Claude Code                         |

## How to run it

### In this repository

Start Claude Code in `books/ocarina-melody`, where it finds the agent, and ask it for new PDFs: it hands the job to the `book-pdf-maker` agent, which
builds them aside, compares every page with the published version, looks at those that changed, then copies them to `pub/`.

By hand, from `books/ocarina-melody`:

```bash
python3 -m venv .tmp/pdf-env
.tmp/pdf-env/bin/pip install --only-binary :all: -r prompts/generate-books/requirements.txt
export PATH="$PWD/.tmp/pdf-env/bin:$PATH"      # script.py calls black
rm -rf .tmp/pdf                               # an old PDF would pass for a new one
python3 prompts/generate-books/script.py .tmp/pdf/after
python3 prompts/generate-books/check.py pub .tmp/pdf/after .tmp/pdf/pictures
cp .tmp/pdf/after/*.pdf pub/                   # once the changed pages have been looked at
```

Ghostscript (`gs`) compresses the PDFs and draws the pages for `check.py`. Without it, `script.py` falls back to pikepdf, and `check.py` does not run.

`arabic-reshaper` and `python-bidi` are **required**: they are imported at module level. `black` is optional (Python code blocks are reformatted with
`black --line-length 75` before rendering; without it the source is kept as it is), but the published PDFs were made with it.

### Elsewhere

Given only `docs.zip`, the fonts, this file and `script.py`: extract the archive, then set the paths in the `CONFIG` block at the top of `script.py`.

```python
HERE        = Path(__file__).resolve().parent    # prompts/generate-books, with the fonts
DOCS_DIR    = HERE.parents[1] / "docs"
FONTS_DIR   = HERE
OUTPUT_DIR  = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parents[1] / "pub"
PUBLIC_DIR  = DOCS_DIR / "public"                # images referenced by /assets/...
# … page layout (margins, A4), MIN_PAGE_FILL and _CODE_WRAP_COL follow.
```

The font filenames in `register_fonts()` must match what was provided. The emoji font is found through `FONTS_DIR.glob("NotoColorEmoji*.ttf")`.

### Outputs

Two compressed PDFs in `OUTPUT_DIR` (`pub/` by default, which the site publishes):

- `ocarina-en.pdf` — _The Melody of Ocarina_
- `ocarina-fr.pdf` — _La Mélodie d'Ocarina_

---

## Architecture overview

The script is a single file (~2070 lines), by design. Here is what it does, in order:

### 1. Font registration

Eight font files are registered with ReportLab. The NotoSans family (Regular/Bold/Italic/BoldItalic) handles all prose. NotoMono handles code blocks.
NotoArabic handles Arabic script. NotoSymbols2 and NotoMath are fallbacks for symbols not covered by NotoSans.

NotoColorEmoji is loaded separately via fontTools for color emoji rasterization (see §3).

For coverage lookups, three cmaps (NotoSans, NotoSymbols2, NotoMath) are loaded **once at boot via fontTools** as plain `set[int]` of codepoints — no
redundant ReportLab `TTFont` parses just for character coverage.

### 2. Character routing

Every character in the document goes through a simple decision:

**Can a text font render it? → Use that font. End.**

Specifically:

- `_ns_cmap` (NotoSans coverage) is checked first. If the codepoint is there, it's plain text — `drawString` or `<font>` tag, nothing else.
- `fallback_font_for(cp)` (memoized via `lru_cache`) checks NotoSymbols2 then NotoMath. If either covers it, that font is used as text. Characters
  like → (U+2192), ≤ (U+2264), ≥, ≠, ± are rendered this way — they are **text**, not emoji, and are rendered as vector glyphs in the correct color
  and size.
- Only if _no_ text font covers a codepoint AND it falls in an emoji range (`_is_emoji_cp`) does it go through the emoji PNG pipeline.

One exception: **VS16 promotion**. Some codepoints are in NotoSans (e.g. ℹ U+2139) but when followed by U+FE0F they should render as color emoji (ℹ️).
The script checks for this before the regular text path.

### 3. Color emoji rendering

NotoColorEmoji is a COLR v1 / SVG font. **Pillow cannot render it** (Pillow only supports CBDT/CBLC bitmap color fonts —
`draw.text(..., embedded_color=True)` produces empty images for this font).

The script uses fontTools + cairosvg instead:

1. Parse the font's SVG table with `fontTools.ttLib.TTFont`.
2. For a requested codepoint, look up the glyph ID via cmap (and cmap14 for VS16 sequences).
3. Find the SVG document covering that glyph ID, extract `<g id="glyphN">…</g>` via balanced-tag scan.
4. Prepend the shared `<defs>` block (needed for `xlink:href` gradient references).
5. Wrap in `<svg viewBox="0 -920 1280 1140">…</svg>` and render with `cairosvg.svg2png()` at **512×512 px**.

The viewBox `"0 -920 1280 1140"` matches the actual coordinate space of NotoColorEmoji glyphs (Y-down, negative = above baseline). **No `scale(1,-1)`
flip** — the SVG coordinates are already in screen convention.

Emoji are displayed at **13×13 pt** in inline text (valign=-2) and at `fontSize * 1.4` in code blocks. The high rasterization resolution (512 px)
ensures they remain crisp at normal zoom levels and in print, even though they are bitmap images embedded in a vector PDF.

The PNG cache is persistent across builds: it lives in `~/.cache/ocarina-pdf/emoji/` (not `/tmp`), so subsequent runs reuse already-rasterized glyphs.

Outline rasterization (`render_outline_png`) exists as a last resort for supplementary-plane symbols (cp ≥ U+10000) where ReportLab's `drawString` has
a glyph-index encoding bug. For BMP symbols, `drawString` with the fallback font works correctly.

### 4. Markdown parsing

A line-by-line state machine (no external Markdown library) that produces ReportLab `Flowable` objects. Handles:

- Fenced code blocks → `CodeBlock`
- Headings (H1–H6) → styled `Paragraph`
- Blockquotes → `_BlockquoteFlowable` (with left accent bar, supports page-splitting)
- Lists (ordered/unordered, with CommonMark continuation lines; both space- and tab-indented continuations are accepted)
- Images → `HtmlImage` (centered, max 300pt height; missing images log `[warn] image not found: …` at parse time, not silently)
- HTML blocks (`<p align="center">`, author signatures, etc.)
- Inline: bold, italic, code spans, links (with footnotes), autolinks

### 5. Inline parser (`inline_to_rl`)

Character-by-character loop that converts Markdown inline syntax to ReportLab Paragraph XML. The priority order matters:

1. Code spans (`` ` ``)
2. Bold-italic (`***`), bold (`**`)
3. Italic `_` (snake_case-safe) and `*`
4. Autolinks (`<https://…>`) and links (`[text](url)`)
5. VS16 strip (standalone variation selectors)
6. Arabic runs (reshaped via `arabic_reshaper` + `python-bidi`, then visually reversed for LTR display in a ReportLab Paragraph)
7. VS16 emoji promotion (NotoSans codepoint + FE0F → try color emoji)
8. Symbol/emoji runs (fallback font or emoji PNG)
9. Plain characters

`escape_xml` decodes HTML entities, normalizes NBSP, and escapes `&`, `<`, `>`, `"`, `'` for ReportLab's XML parser.

### 6. Code blocks

`CodeBlock` is a custom `Flowable` with:

- Pygments syntax highlighting (GitHub light theme)
- Pre-processing pipeline for Python: Black reformatting (`--line-length 75`) → comment wrapping. Black is gated strictly on
  `lang in ('python', 'py')`; blocks tagged `bash`, `text`, or untagged skip Black but still go through comment wrapping (any line over 75 cols
  starting with `#` is reflowed).
- Per-character font fallback in `draw()`: NotoMono for ASCII, NotoMath/NotoSymbols2 for BMP symbols (as text, via `drawString`), emoji PNGs for
  actual emoji, outline PNGs only for supplementary-plane symbols
- `split()` for pagination (avoids `LayoutError`)

### 7. Book structure

- **Cover**: dark background, white title/author. The author name defaults to `Igor Casanova`; a locale may override it via the `author` key in
  `LOCALES`.
- **Table of Contents**: a real hierarchical ToC. Custom `ToCEntry` flowables render three levels — chapters (bold, with a `Chapter N` prefix), H2 and
  H3 sub-headings (indented, progressively smaller and lighter) — each with a dotted leader and a right-aligned page number. It may span several
  pages.
- **Chapters**: ordered by frontmatter `date` field, each starting with a `ChapterMarker` sentinel. Every H2/H3 heading carries its own ToC data
  (`tag_heading`), which feeds both the ToC and the PDF outline. A separate marker placed before the heading could stay one page behind when the
  heading moves to the next page.

Page numbering starts at 1 on the first chapter page. Cover and ToC are not numbered.

**End of a chapter.** `post_no_empty_last_page` ties what closes a chapter (rule, centered quote, signature, footnotes) to the text before it, going
backwards until the group holds body text and is at least `MIN_PAGE_FILL` (70pt, five lines) high. The group is a `KeepTail`: invisible when it fits
on the page, otherwise the page break comes before it. If the group holds a tall text or code block, the break falls inside that block, with three
lines or more on each side. The ToC goes through the same function.

**PDF outline (bookmarks).** The script emits a navigable PDF outline so readers (Preview, Acrobat, etc.) show a real document tree in their sidebar.
`TrackingDoc.afterFlowable()` calls `canvas.bookmarkPage()` + `canvas.addOutlineEntry()` for every chapter and sub-heading marker. Outline levels are
clamped so a level never jumps by more than 1 from the previous entry (ReportLab raises `ValueError` otherwise — e.g. an H3 with no H2 above it). The
outline targets **real PDF pages** via `bookmarkPage`, whereas the visible ToC shows the **printed** page number — the two differ by the cover+ToC
offset, and conflating them makes readers jump to the wrong page.

### 8. Two-pass build

The ToC needs page numbers that are only known after layout. Both the ToC and the outline are derived from the chapter story's markers
(`scan_toc_struct` walks the flowables, recursing into `KeepTogether`), so their order, hierarchy and keys always match what is rendered — no separate
markdown re-parse. Pass 1 builds the document and `TrackingDoc.afterFlowable()` records the real PDF page of every marker in `page_index`. Because the
ToC entries come from the markers, the ToC already has its final size in pass 1, so those pages stay valid. The `pre_chapter_pages` offset (cover +
ToC page count) is then `page_index['ch1'] - 1`, and each visible page number is `real_page - pre_chapter_pages`. Pass 2 rebuilds with the correct
visible numbers and the final outline.

After pass 2, `nearly_empty_pages()` reads the height used on each page (`TrackingDoc.afterPage`). If a page other than the cover and the last one
holds less than `MIN_PAGE_FILL`, the script writes nothing for that language, goes on with the others, and exits with 1.

### 9. Compression

Ghostscript (`/ebook` profile) → pikepdf (lossless recompression) → uncompressed copy. Each step is a fallback for the previous, with explicit logging
of failures (return code + stderr).

---

## Known constraints and pitfalls

These are things that have caused bugs in past iterations. They are documented here so they are not re-introduced.

### Emoji / symbol rendering

- **Pillow cannot render NotoColorEmoji.** Do not use `ImageFont.truetype` + `embedded_color=True` for this font. It produces empty images.
- **NotoColorEmoji SVG coordinates are Y-down.** `viewBox="0 -920 1280 1140"`, no `scale(1,-1)`. Adding a Y-flip puts the glyph in the bottom corner.
- **→ and ≤ are text, not emoji.** They are covered by NotoMath. Routing them through the emoji pipeline produces ugly small PNG artefacts. The
  `_ns_cmap` / `fallback_font_for` check must happen before `_is_emoji_cp`.
- **BMP symbols in code blocks use `drawString`, not PNG.** ReportLab's glyph-index bug only affects supplementary-plane characters (cp ≥ 0x10000).
  For BMP symbols like ≤, `drawString` with the fallback font works correctly and preserves the Pygments syntax color.
- **Emoji vertical alignment in code blocks.** `drawString` puts text on the baseline at `y`; `drawImage` puts the image's _bottom_ at the given `y`.
  A naive `drawImage(png, x, y, em, em)` puts the emoji's bottom on the baseline, which makes it sit visually high above the text. The image must be
  lowered so that its center sits on the text's x-height. For NotoMono at `_FONT_SIZE = 8` (so `em = 11.2`), the right offset is `y - 3`. If you
  change `_FONT_SIZE`, retune that offset — it's not perfectly linear because NotoColorEmoji has some padding inside its viewBox.
- **Do not substitute emoji with ASCII placeholders.** Emoji in code blocks are rendered via the same per-character fallback pipeline (color PNG at
  512 px or fallback font). Replacing them with text like `[ok]` or `[book]` loses information and looks worse.

### File trees in code blocks

`├`, `─` and `└` must be drawn with NotoMono, which has them, never with the fallback font: there each corner has its own width, and the last line of
a tree moved to the right. `_is_emoji_cp` also claims these characters: exclude them before that test. `check.py` compares the text, so it does not
see this fault: look at the page.

### Links between two pages of the site

`[text](/using-ocarina-with-ai)` works on the site only. In a PDF, the footnote printed `/using-ocarina-with-ai` and the link led nowhere.
`absolute_url` gives it the full address, with `.html`.

### Links to the same page

`[text](#section)` stopped the build: ReportLab found no such destination (`format not resolved`). In a PDF, only the text of the link is printed.

### Date sorting

PyYAML parses `YYYY-MM-DD` as `datetime.date`, not `str`. Use `.isoformat()` before sorting to avoid `TypeError`.

This order is the order of the book, from "What is Ocarina?" to "The Symphony of Ocarina". The page turn on the site follows it too (`bookOrder`, in
`docs/.vitepress/theme/page-turn.ts`): change both together. The article list on the site shows the newest first, which is a choice of ergonomics, not
the order of the book.

### Arabic text

`arabic_reshaper` + `python-bidi` are **required dependencies**, imported at module level. The script will `ImportError` at boot if they are missing.
There is no built-in fallback — install the pip packages.

### Blockquote pagination

`_BlockquoteFlowable.split()` must be implemented. Without it, a blockquote spanning a full page raises `LayoutError`.

### Nearly empty pages

The end of a chapter used to overflow freely. The English edition had a page with a quote and nothing else, the French one two pages with a single
footnote, whose rule had stayed at the bottom of the page before. See "End of a chapter" above. What to know before touching it:

- **A `KeepTogether` claims an endless height** (`0xffffff`) when wrapped, to force a split. Measuring a group that contains one gives nonsense: open
  the groups first (`_ungroup`). Without that, a chapter that fitted on one page was cut in two.
- **The first element returned by `split()` must be placeable at once**, or ReportLab raises `Splitting error`. Return a `NullActionFlowable` first
  when what follows may be a group.
- **Footnotes are part of the chapter's flowables** before the end is grouped. Added afterwards, they would escape the rule.
- `_listWrapOn` and `NullActionFlowable` are ReportLab internals: hence the pinned versions in `requirements.txt`.

### `\x00BR\x00` sentinel length

The hard-break sentinel `'\x00BR\x00'` is **4 characters** (`\x00` + `B` + `R` + `\x00`). The check in `inline_to_rl` must use `text[i:i+4]` and
`i += 4`. Using `i:i+7` (or any value ≠ 4) means the slice never matches, the sentinel is emitted as raw text, the null bytes are stripped by
ReportLab, and a literal `BR` appears in the rendered PDF.

### Bold/italic spanning hard-break lines

A Markdown paragraph like:

```
**Opening sentence that is long enough to need a hard-break.
Closing sentence.**
```

has its closing `**` on a different physical line from the opening `**`. The trailing `  ` on the first line is a CommonMark hard-break. If `flush()`
splits the paragraph into per-segment strings (one per `<br/>`) and calls `inline_to_rl` separately on each segment, the opening `**` and closing `**`
will never be in the same call — neither is bold. The fix: `join_paragraph_lines` must return a **single string** with `\x00BR\x00` sentinels (not a
list of strings), and `flush()` must call `inline_to_rl` on the whole joined string in a single pass. `inline_to_rl` recognizes `\x00BR\x00` and emits
`<br/>` directly.

### `<br/>` in HTML blocks

`_strip_tags` originally used a plain `re.sub(r'<[^>]+>', '', s)` which removes **all** HTML tags, including `<br/>`. This caused `<br/>` tags inside
`<p align="center">` blocks to be silently dropped. Fix: `_strip_tags` must replace `<br/>` / `<br>` with `\x00BR\x00` **before** stripping other
tags. Since `inline_to_rl` already converts `\x00BR\x00` to `<br/>`, the line break is preserved end-to-end.

### `<strong>` and `<em>` in HTML blocks

Same root cause as `<br/>` above. `_strip_tags` stripped `<strong>` and `<em>` tags along with everything else, so bold and italic formatting inside
`<p align="center"><strong>…</strong></p>` blocks was lost. Fix: `_strip_tags` must convert `<strong>…</strong>` → `**…**` and `<em>…</em>` → `_…_`
before stripping remaining tags, so `inline_to_rl` receives Markdown markup it can render.

### `_flush_seg` in `CodeBlock.draw()`

Uses `nonlocal x`. The older `return x or old_x` pattern fails when `x == 0.0` (falsy).

### Ghostscript error logging

Non-zero return codes and stderr are logged. Earlier versions silently swallowed failures.

### Font filename variation

NotoColorEmoji ships under several names depending on the source (`NotoColorEmoji.ttf` from apt, `NotoColorEmoji-Regular.ttf` from upstream, etc.).
The script auto-discovers via `FONTS_DIR.glob("NotoColorEmoji*.ttf")`. The other fonts are looked up by exact filename in `register_fonts()` — if your
files are named differently, edit that one function.
