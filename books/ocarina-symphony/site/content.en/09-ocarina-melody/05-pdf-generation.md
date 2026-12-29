---
title: "09.05 — PDF generation (generate-books)"
description: "How the Melody makes its two PDFs, in FR and EN: a Python script, its specification and a script that checks them."
weight: 5
date: 2026-05-20
series: ["ocarina-melody"]
series_order: 5
---

# 09.05&nbsp;—&nbsp;PDF generation (`generate-books`)

> The public PDFs (`ocarina-en.pdf`, `ocarina-fr.pdf`) are made by a Python script from the `docs/` folder. An AI wrote this script, and a prompt is its specification.

## Tree

```
prompts/generate-books/
├── prompt.md                     # spec (read by the AI)
├── script.py                     # Python implementation
├── NotoSans-Regular.ttf
├── NotoSans-Bold.ttf
├── NotoSans-Italic.ttf
├── NotoSans-BoldItalic.ttf
├── NotoSansMath-Regular.ttf
├── NotoSansMono-Regular.ttf
├── NotoSansSymbols2-Regular.ttf
├── NotoNaskhArabic-Regular.ttf
└── NotoColorEmoji-Regular.ttf
```

Two files go with them: `requirements.txt` pins the versions of the libraries, and `check.py` compares two versions of the PDFs page by page.

### 1. A `prompt.md` + a `script.py`

`prompt.md`:

> # Ocarina PDF Generator
>
> ## What this is
>
> A system that turns a VitePress `docs/` folder (Markdown + images) into two polished A4 PDFs&nbsp;—&nbsp;one English and one French.

Anyone can run the script by hand, without an AI. When it has to change, the agent gets `prompt.md`: it says what the script must do, and which traps were already met.

### 2. The Noto fonts

Why Noto? Because Noto **covers all of unicode**&nbsp;—&nbsp;no missed glyphs, no empty boxes.

Critical for a doc that mixes:

- French + English + Arabic (multiple alphabets, specific Arabic _reshaper_).
- Arabic ("الجبر").
- Mathematical symbols.
- Emojis ("🎶", "📖", "✈️").

| Font                                        | Covers                                               |
| ------------------------------------------- | ---------------------------------------------------- |
| `NotoSans-{Regular,Bold,Italic,BoldItalic}` | Latin + Cyrillic + diacritics (the bulk of the text) |
| `NotoSansMath-Regular`                      | Mathematical symbols                                 |
| `NotoSansMono-Regular`                      | Code (monospace)                                     |
| `NotoSansSymbols2-Regular`                  | Misc symbols (arrows, etc.)                          |
| `NotoNaskhArabic-Regular`                   | Arabic                                               |
| `NotoColorEmoji-Regular`                    | Emojis (special render via PNG raster)               |

9 font files. Together they cover essentially all unicode used in the Melody.

### 3. `script.py`

```python
#!/usr/bin/env python3
"""
Ocarina PDF Generator
=====================

Generates one compressed A4 PDF per locale from a VitePress docs/ folder.

Usage:
    pip install -r requirements.txt
    python3 script.py [output folder]     # pub/ by default

Inputs:  docs/ folder with .md files + images, Noto font files
Outputs: ocarina-en.pdf, ocarina-fr.pdf in OUTPUT_DIR
"""
```

| Lib                               | Role                                                  |
| --------------------------------- | ----------------------------------------------------- |
| `reportlab`                       | Generates the PDF (layout, paragraphs, images)        |
| `pillow`                          | Manipulates images (resize, format conversions)       |
| `pyyaml`                          | Parses VitePress frontmatter                          |
| `pygments`                        | Highlights code (syntax coloring)                     |
| `pikepdf`                         | Compresses the PDF at the end                         |
| `numpy`                           | Math utility for layout                               |
| `arabic-reshaper` + `python-bidi` | Renders Arabic correctly (right-to-left + ligatures)  |
| `fonttools`                       | Reads the emoji SVG tables                            |
| `cairosvg`                        | Converts SVGs (extracted from the emoji table) to PNG |

### 4. Emoji rendering

`script.py`:

```python
"""
Character rendering philosophy:
    - Text characters (covered by NotoSans/NotoMath/NotoSymbols2) are always
      rendered as vector glyphs via drawString or <font> tags. Never as PNGs.
    - Color emoji (NotoColorEmoji) are rasterized to PNG via fontTools SVG
      table extraction + cairosvg. Pillow cannot render this font.
    - Outline PNG rasterization is a last resort for supplementary-plane
      symbols (cp >= U+10000) where ReportLab has a glyph-index encoding bug.
"""
```

| Type                                             | Strategy                                                                                       |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Text characters (plain text)                     | Native ReportLab vector glyph                                                                  |
| Color emoji ("real" emoji)                       | Extract SVG from font&nbsp;→&nbsp;rasterize via cairosvg →&nbsp;insert PNG into the PDF        |
| Supplementary plane symbols (rare but important) | PNG fallback&nbsp;—&nbsp;the airplane emoji is important for telling slipologists to clear off |

### 5. Output

```
pub/
├── ocarina-en.pdf
└── ocarina-fr.pdf
```

The `pub.ts` plugin on the VitePress side then exposes these files.

## Why AI for generation

| Traditional solution                                                                                                     | AI solution                                                                 |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Pandoc + LaTeX template + hours of fine-tuning + documentation drifting into other files (double work, sometimes triple) | A prompt + a script + AI, ingests the VitePress site directly from Markdown |
| Static layouts hard to customize per-page                                                                                | The AI adapts case by case                                                  |
| Costly maintenance (every doc change breaks the layout)                                                                  | The AI adapts                                                               |

## Generation cadence

Not automatic. The author launches it manually to refresh the PDFs. Releasing a new version is a deliberate choice.

## Check before publishing

One sentence added at the start of the book can shift every page after it. So the new PDFs are made in a folder of their own, then `check.py` compares them with the published ones. It reports the pages that changed, and those left almost empty. We look at these pages, and only then copy the PDFs to `pub/`.

## Result

A4 PDFs with:

- Cover.
- Table of contents.
- Good typography.
- Highlighted code (Pygments).
- Multi-language.
- Emojis.
- Compressed (pikepdf) for reasonable size.

Canonical URLs:

- https://mojo-molotov.github.io/ocarina/melody/ocarina-en.pdf
- https://mojo-molotov.github.io/ocarina/melody/ocarina-fr.pdf
