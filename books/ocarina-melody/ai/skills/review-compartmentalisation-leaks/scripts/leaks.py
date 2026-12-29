#!/usr/bin/env python3
"""List the literals that sit outside their module. Candidates only: a person decides. Reads only.

    python leaks.py --root <suite>
"""

from __future__ import annotations

import argparse
import ast
import re
import sys
from pathlib import Path

SECRET = re.compile(r"passw(or)?d|secret|token|api_?key|username", re.IGNORECASE)
WAIT = re.compile(r"timeout|retries|attempts|delay|interval", re.IGNORECASE)
SELECTORS = {"locator", "find_element", "find_elements", "get_by_role", "get_by_text", "get_by_label", "get_by_test_id", "query_selector", "wait_for_selector"}


def scan(name: str, text: str) -> list[tuple[str, int, str]]:
    """`name` starts from src/. The kinds have the names of references/leak-kinds.md."""
    tree = ast.parse(text)
    if name.startswith(("constants/", "incubator/")):
        return []
    quiet = {id(node.value) for node in ast.walk(tree) if isinstance(node, ast.Expr)}  # docstrings
    in_test = name.startswith("tests/")
    outside_pages = in_test or name.startswith("lib/connectors/")
    found = []

    def number(node: ast.AST) -> bool:
        return isinstance(node, ast.Constant) and type(node.value) in (int, float) and node.value not in (0, 1)

    for node in ast.walk(tree):
        if isinstance(node, ast.Constant) and isinstance(node.value, str) and id(node) not in quiet and re.match(r"(https?|wss?)://.", node.value):
            found.append(("URL", node.lineno, node.value[:70]))
        pairs = []
        if isinstance(node, ast.keyword) and node.arg:
            pairs = [(node.arg, node.value)]
        elif isinstance(node, (ast.Assign, ast.AnnAssign)) and node.value:
            pairs = [(target.id, node.value) for target in (node.targets if isinstance(node, ast.Assign) else [node.target]) if isinstance(target, ast.Name)]
        for key, value in pairs:
            if in_test and SECRET.search(key) and isinstance(value, ast.Constant) and isinstance(value.value, str) and value.value:
                found.append(("Credential", value.lineno, f"{key}=<hidden>"))
            if WAIT.search(key) and number(value) and not key.isupper():
                found.append(("Magic number", value.lineno, f"{key}={value.value}"))
        if isinstance(node, ast.Call):
            called = node.func.attr if isinstance(node.func, ast.Attribute) else getattr(node.func, "id", "")
            if called in ("sleep", "WebDriverWait") and any(number(argument) for argument in node.args):
                found.append(("Magic number", node.lineno, ast.unparse(node)[:70]))
            if outside_pages and called in SELECTORS:
                found.append(("Selector", node.lineno, ast.unparse(node)[:70]))
            if in_test and called == "getenv":
                found.append(("Configuration", node.lineno, ast.unparse(node)[:70]))
        if isinstance(node, ast.Attribute):
            owner = getattr(node.value, "id", "")
            if outside_pages and owner == "By":
                found.append(("Selector", node.lineno, ast.unparse(node)))
            if in_test and owner == "os" and node.attr == "environ":
                found.append(("Configuration", node.lineno, "os.environ"))
            if outside_pages and node.attr.startswith("_") and not node.attr.startswith("__") and owner not in ("self", "cls"):
                found.append(("Cross-layer", node.lineno, f"private: {ast.unparse(node)[:60]}"))
    return sorted(set(found), key=lambda item: (item[1], item[0]))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="List the literals that sit outside their module.")
    parser.add_argument("--root", type=Path, default=Path())
    source = parser.parse_args(argv).root / "src"
    if not source.is_dir():
        print(f"{source} is missing", file=sys.stderr)
        return 2
    count = 0
    for file in sorted(source.rglob("*.py")):
        name = file.relative_to(source).as_posix()
        try:
            found = scan(name, file.read_text(encoding="utf-8"))
        except (OSError, SyntaxError, ValueError) as error:
            print(f"NOT READ  src/{name}  {type(error).__name__}", file=sys.stderr)
            continue
        for kind, line, what in found:
            print(f"{kind}  src/{name}:{line}  {what}")
            count += 1
    print(f"{count} candidates. Not searched: texts of the interface typed inline (kind 7), read the scenarios for those.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
