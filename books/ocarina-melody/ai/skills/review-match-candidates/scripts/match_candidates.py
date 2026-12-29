#!/usr/bin/env python3
"""List the if/elif chains that test one expression again and again. Reads only.

    python match_candidates.py <file or folder>...
"""

from __future__ import annotations

import ast
import sys
from pathlib import Path


def subject(test: ast.expr) -> tuple[str, bool] | None:
    """What a test looks at, and whether `case` can say it directly."""
    if isinstance(test, ast.Call) and isinstance(test.func, ast.Name) and test.func.id == "isinstance" and len(test.args) == 2:
        return ast.unparse(test.args[0]), True
    if isinstance(test, ast.Compare) and len(test.ops) == 1:
        value = test.comparators[0]
        if isinstance(test.ops[0], (ast.Eq, ast.Is)):
            values = [value]
        elif isinstance(test.ops[0], ast.In) and isinstance(value, (ast.Tuple, ast.List, ast.Set)):
            values = value.elts
        else:
            return None
        # `case NAME` does not compare: it catches everything. Only literals and dotted names compare.
        return ast.unparse(test.left), all(isinstance(item, (ast.Constant, ast.Attribute)) for item in values)
    if isinstance(test, ast.BoolOp):
        parts = [subject(part) for part in test.values]
        if isinstance(test.op, ast.Or) and all(parts) and len({part[0] for part in parts}) == 1:
            return parts[0][0], all(part[1] for part in parts)
        if isinstance(test.op, ast.And) and parts[0]:
            return parts[0][0], False  # needs a guard: case X if ...
    return None


def scan(text: str) -> list[tuple[str, int, str]]:
    tree = ast.parse(text)
    inner = {id(node.orelse[0]) for node in ast.walk(tree) if isinstance(node, ast.If) and len(node.orelse) == 1 and isinstance(node.orelse[0], ast.If)}
    found = []
    for node in ast.walk(tree):
        if not isinstance(node, ast.If) or id(node) in inner:
            continue
        chain = [node]
        while len(chain[-1].orelse) == 1 and isinstance(chain[-1].orelse[0], ast.If):
            chain.append(chain[-1].orelse[0])
        subjects = [subject(part.test) for part in chain]
        if len(chain) < 3 or not all(subjects) or len({part[0] for part in subjects}) != 1:
            continue
        direct = all(part[1] for part in subjects)
        found.append(("High" if direct else "Maybe", node.lineno, f"{len(chain)} branches on `{subjects[0][0]}`" + ("" if direct else ", with a guard or a bare name")))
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
    for tier, place, why in sorted(found):
        print(f"{tier}  {place}  {why}")
    print(f"{len(found)} candidates in {len(files)} files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
