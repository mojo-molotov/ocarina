"""Check the llms.txt files of a built site against https://llmstxt.org.

Usage: python3 tooling/check_llms.py <built site> <its address>

A page's language is in its address: French under /fr/, English elsewhere.
"""

import re
import sys
from html import unescape
from pathlib import Path

LINK = re.compile(r"^- \[(?:\\.|[^\]\\])+\]\((https?://[^)\s]+)\)(?:: \S.*)?$")
DESCRIBED_BY = re.compile(r"<link\b[^>]*\bdescribedby\b[^>]*>")
HREF = re.compile(r"""href=["']?([^"'\s>]+)""")
FENCE = "```"


def check_form(text: str) -> list[str]:
    """Return what breaks the order that the standard asks for."""
    lines = [line for line in text.splitlines() if line.strip()]
    if not lines or not lines[0].startswith("# "):
        return ["the first line must be the title, '# ...'"]
    problems = []
    if len(lines) < 2 or not lines[1].startswith("> "):  # noqa: PLR2004
        problems.append("a summary, '> ...', must follow the title")
    if any(line.startswith("# ") for line in lines[1:]):
        problems.append("only one '# ' title is allowed")
    if text != unescape(text):
        problems.append("HTML entities are left in the text")

    section, links, intro = "", 0, 0
    for line in [*lines, "## "]:
        if line.startswith("## "):
            if section and not links:
                problems.append(f"the section '{section}' has no link")
            section, links, intro = line[3:], 0, 0
        elif section and LINK.match(line):
            links += 1
        elif section:
            intro += 1
            if links or intro > 1 or line.startswith(("#", "|", "- ", FENCE)):
                problems.append(f"in '{section}', not a link: {line[:60]}")
    if not re.search(r"^## ", text, re.MULTILINE):
        problems.append("no '## ' section lists links")
    return problems


def check_links(text: str, *, french: bool, site: Path, base: str) -> list[str]:
    """Return the links that lead nowhere, or to a page in the other language."""
    problems = []
    for url in re.findall(r"^- \[.*?\]\((\S+?)\)", text, re.MULTILINE):
        if not url.startswith(base):
            continue
        path = url.removeprefix(base)
        target = site / path
        if not (target.is_file() or (target / "index.html").is_file()):
            problems.append(f"dead link: {url}")
        shared = path.startswith(("skills/", "CLAUDE"))
        if not shared and path.startswith("fr/") != french:
            problems.append(f"link to the other language: {url}")
    return problems


def expected_for(page: Path, site: Path) -> Path:
    """Return the closest llms.txt of a page, without leaving its language."""
    root = site / "fr" if page.is_relative_to(site / "fr") else site
    folder = page.parent
    while folder != root and not (folder / "llms.txt").is_file():
        folder = folder.parent
    return folder / "llms.txt"


def check_pages(site: Path, base: str) -> list[str]:
    """Return the pages that do not announce the llms.txt that covers them."""
    prefix = "/" + base.split("/", 3)[3]
    problems = []
    for page in sorted(site.rglob("*.html")):
        tag = DESCRIBED_BY.search(page.read_text(encoding="utf-8"))
        if not tag:
            continue
        href = HREF.search(tag[0])
        want = prefix + expected_for(page, site).relative_to(site).as_posix()
        if not href or href[1] != want:
            found = href[1] if href else "nothing"
            name = page.relative_to(site).as_posix()
            problems.append(f"{name}: {found}, not {want}")
    return problems


def check_site(site: Path, base: str) -> list[str]:
    """Return every problem of a built site."""
    files = sorted(site.rglob("llms.txt"))
    problems = [
        f"{name} is missing"
        for name in ("llms.txt", "fr/llms.txt")
        if not (site / name).is_file()
    ]
    for file in files:
        name = file.relative_to(site).as_posix()
        text = file.read_text(encoding="utf-8")
        french = name.startswith("fr/")
        found = check_form(text) + check_links(
            text, french=french, site=site, base=base
        )
        problems += [f"{name}: {problem}" for problem in found]
    return problems + check_pages(site, base)


def main() -> int:
    """Check the site given on the command line."""
    site, base = Path(sys.argv[1]), sys.argv[2].rstrip("/") + "/"
    problems = check_site(site, base)
    count = len(list(site.rglob("llms.txt")))
    print("\n".join(problems) or f"{count} llms.txt files follow the standard")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
