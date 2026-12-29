"""The check of the books' llms.txt files must see each kind of fault."""

# ruff: noqa: S101
import importlib.util
from pathlib import Path

import pytest

ROOT = Path(__file__).parents[1]
SPEC = importlib.util.spec_from_file_location(
    "check_llms", ROOT / "tooling" / "check_llms.py"
)
assert SPEC
assert SPEC.loader
check_llms = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(check_llms)

BASE = "https://example.org/book/"
GOOD = "# Book\n\n> Summary.\n\nFree text.\n\n### Notes\n\n- a note\n\n## Pages\n\n"


def _site(tmp_path: Path, english: str, href: str = "/book/fr/llms.txt") -> Path:
    (tmp_path / "fr").mkdir()
    (tmp_path / "page.md").write_text("page")
    (tmp_path / "fr" / "page.md").write_text("page")
    (tmp_path / "llms.txt").write_text(english)
    (tmp_path / "fr" / "llms.txt").write_text(f"{GOOD}- [Page]({BASE}fr/page.md)\n")
    link = f'<link rel="describedby" href="{href}">'
    (tmp_path / "fr" / "page.html").write_text(link)
    return tmp_path


def test_a_good_site_has_no_problem(tmp_path: Path) -> None:
    """The form of the standard is accepted, with free text and level-3 headings."""
    site = _site(tmp_path, f"{GOOD}- [A \\[page\\]]({BASE}page.md): note\n")
    assert check_llms.check_site(site, BASE) == []


@pytest.mark.parametrize(
    ("text", "problem"),
    [
        ("Hello\n", "first line"),
        ("# Book\n\n## Pages\n\n- [P](https://a.b/c)\n", "summary"),
        (f"{GOOD}| File | Note |\n", "not a link"),
        (f"{GOOD}Only text.\n", "no link"),
        (f"{GOOD}- [P](https://a.b/c): it&#39;s\n", "HTML entities"),
        (f"{GOOD}- [P]({BASE}gone.md)\n", "dead link"),
        (f"{GOOD}- [P]({BASE}fr/page.md)\n", "other language"),
    ],
)
def test_each_fault_is_reported(tmp_path: Path, text: str, problem: str) -> None:
    """One fault, one message that names it."""
    found = check_llms.check_site(_site(tmp_path, text), BASE)
    assert any(problem in line for line in found), found


def test_a_page_must_announce_the_file_of_its_language(tmp_path: Path) -> None:
    """A French page that points to the English file is reported."""
    text = f"{GOOD}- [P]({BASE}page.md)\n"
    found = check_llms.check_site(_site(tmp_path, text, "/book/llms.txt"), BASE)
    assert found == ["fr/page.html: /book/llms.txt, not /book/fr/llms.txt"]


def test_the_file_above_the_two_books_follows_the_standard() -> None:
    """It is written by hand, and no build checks it."""
    text = (ROOT / "books" / "llms.txt").read_text(encoding="utf-8")
    assert check_llms.check_form(text) == []
