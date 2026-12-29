#!/usr/bin/env python3
"""List the `# type: ignore` comments, those on Ocarina's own names first. Reads only.

    python type_ignores.py <file or folder>...
"""

from __future__ import annotations

import ast
import io
import re
import sys
import tokenize
from pathlib import Path

COMMENT = re.compile(r"#\s*type:\s*ignore(?P<code>\[[^\]]*\])?")


def scan(text: str) -> list[tuple[str, int, str]]:
    """(tier, line, why) for each comment. A text that only quotes one does not count."""
    ours = set()
    for node in ast.walk(ast.parse(text)):
        if isinstance(node, ast.ImportFrom) and (node.module or "").split(".")[0] == "ocarina":
            ours |= {alias.asname or alias.name for alias in node.names}
        elif isinstance(node, ast.Import):
            ours |= {(alias.asname or "ocarina") for alias in node.names if alias.name.split(".")[0] == "ocarina"}
    found, names, ignores = [], set(), []
    for token in tokenize.generate_tokens(io.StringIO(text).readline):
        if token.type == tokenize.NAME:
            names.add(token.string)
        elif token.type == tokenize.COMMENT and (match := COMMENT.search(token.string)):
            ignores.append((token.start[0], match["code"]))
        elif token.type in (tokenize.NEWLINE, tokenize.ENDMARKER):  # the whole statement, on all its lines
            for line, code in ignores:
                touched = sorted(names & (ours | {"ocarina"}))
                if touched:
                    found.append(("High", line, f"touches {', '.join(touched)}"))
                elif not code:
                    found.append(("Moderate", line, "no error code: it hides every error of the line"))
                else:
                    found.append(("Low", line, f"hides {code}"))
            names, ignores = set(), []
    return found


def main(argv: list[str]) -> int:
    files = [file for name in argv for file in (sorted(Path(name).rglob("*.py")) if Path(name).is_dir() else [Path(name)])]
    if not files or argv[0] in ("-h", "--help"):
        print(__doc__, file=sys.stderr)
        return 2
    found = []
    for file in files:
        try:
            found += [(tier, f"{file}:{line}", why) for tier, line, why in scan(file.read_text(encoding="utf-8"))]
        except (OSError, SyntaxError, ValueError) as error:
            print(f"NOT READ  {file}  {type(error).__name__}", file=sys.stderr)
    for tier, place, why in sorted(found, key=lambda item: ("High", "Moderate", "Low").index(item[0])):
        print(f"{tier}  {place}  {why}")
    print(f"{len(found)} in {len(files)} files. Stale ones: run mypy with --warn-unused-ignores.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
