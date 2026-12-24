#!/usr/bin/env python3
"""
Compares two versions of the book, page by page.

Usage:
    python3 check.py <folder of the old PDFs> <folder of the new PDFs> <folder for the pictures>

For each language: how many pages each version has, which ones changed, appeared or
vanished, and which ones are nearly empty. The pages that differ are drawn side by
side, old on the left, in <pictures>/<name>.png: look at them.

Page numbers are those of the PDF file (the cover is 1), not the printed ones, which
are not compared. Exits with 1 when a new page is nearly empty or a PDF is missing. Needs Ghostscript, pillow and numpy.
"""

import subprocess
import sys
import tempfile
from difflib import SequenceMatcher
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

DPI = 60
# The printed page number is left out: one more page would change all that follow.
BODY = (0.06, 0.93)
# Share of the height below which a page is nearly empty. A quote alone: 7%,
# the same quote after two lines of text: 12%.
MIN_FILL = 0.10
MAX_ROWS = 12


def render(pdf: Path, folder: Path) -> list[Image.Image]:
    folder.mkdir(parents=True)
    subprocess.run(["gs", "-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=png16m", f"-r{DPI}",
                    f"-sOutputFile={folder}/%04d.png", str(pdf)], check=True)
    return [Image.open(f).convert("RGB") for f in sorted(folder.glob("*.png"))]


def body(page: Image.Image) -> np.ndarray:
    pixels = np.asarray(page)
    return pixels[int(len(pixels) * BODY[0]):int(len(pixels) * BODY[1])]


def fill(page: Image.Image) -> float:
    rows = np.where((body(page) < 200).any(axis=(1, 2)))[0]
    return (rows[-1] + 1) / len(body(page)) if len(rows) else 0.0


def draw(rows: list[tuple[list, list]], old: list, new: list, target: Path) -> None:
    width, height = old[0].size
    sheet = Image.new("RGB", (2 * width + 6, len(rows) * (height + 6)), "gray")
    pen = ImageDraw.Draw(sheet)
    for line, pair in enumerate(rows):
        for column, (numbers, pages) in enumerate(zip(pair, (old, new))):
            if not numbers:
                continue
            place = (column * (width + 6), line * (height + 6))
            sheet.paste(pages[numbers[0]], place)
            pen.text((place[0] + 6, place[1] + 4), f"{('old', 'new')[column]} {numbers[0] + 1}", fill="red")
    sheet.save(target)


def compare(name: str, before: Path, after: Path, pictures: Path) -> bool:
    with tempfile.TemporaryDirectory() as scratch:
        old = render(before / name, Path(scratch) / "old")
        new = render(after / name, Path(scratch) / "new")
        matcher = SequenceMatcher(None, [body(p).tobytes() for p in old], [body(p).tobytes() for p in new], autojunk=False)
        rows = []
        for action, a, b, c, d in matcher.get_opcodes():
            if action == "equal":
                continue
            for k in range(max(b - a, d - c)):
                rows.append(([a + k] if a + k < b else [], [c + k] if c + k < d else []))
        print(f"{name}: {len(old)} pages -> {len(new)}")
        print("  old pages that changed or vanished:", [o[0] + 1 for o, _ in rows if o] or "none")
        print("  new pages that changed or appeared:", [n[0] + 1 for _, n in rows if n] or "none")
        if rows:
            pictures.mkdir(parents=True, exist_ok=True)
            for part in range(0, len(rows), MAX_ROWS):
                target = pictures / f"{Path(name).stem}-{part // MAX_ROWS + 1}.png"
                draw(rows[part:part + MAX_ROWS], old, new, target)
                print("  to look at:", target)
        empty = {version: [(n, f"{fill(p):.0%}") for n, p in enumerate(pages, 1) if n not in (1, len(pages)) and fill(p) < MIN_FILL]
                 for version, pages in (("old", old), ("new", new))}
        print("  nearly empty pages: old", empty["old"] or "none", "| new", empty["new"] or "none")
        return not empty["new"]


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)
    before, after, pictures = map(Path, sys.argv[1:])
    names, built = [sorted(p.name for p in folder.glob("ocarina-*.pdf")) for folder in (before, after)]
    if not names or names != built:
        raise SystemExit(f"Not the same PDFs on both sides: {names} in {before}, {built} in {after}")
    results = [compare(name, before, after, pictures) for name in names]
    raise SystemExit(0 if all(results) else 1)
