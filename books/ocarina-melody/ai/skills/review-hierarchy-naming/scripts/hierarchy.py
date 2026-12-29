#!/usr/bin/env python3
"""Print the cycle > campaign > suite > test tree of a suite, and the levels that repeat their parent's name. Reads only.

    python hierarchy.py --root <suite>
"""

from __future__ import annotations

import argparse
import ast
import re
import sys
from pathlib import Path

LEVELS = {"TestCycle": "cycle", "TestCampaign": "campaign", "TestSuite": "suite"}
CHILDREN = ("smoke_tests_campaigns", "campaigns", "suites", "tests")
EMPTY_WORDS = {"test", "tests", "suite", "suites", "campaign", "campaigns", "main", "the", "all"}


def plain(name: str) -> str:
    """The words that say something, without case, plural and filler."""
    words = [word for word in re.findall(r"\w+", name.casefold()) if word not in EMPTY_WORDS]
    return " ".join(word.removesuffix("s") for word in words)


class Tree:
    def __init__(self, source: Path) -> None:
        self.places: dict[int, str] = {}
        self.owners: dict[str, list[ast.AST]] = {}  # function or variable name -> what makes the object
        self.texts: dict[str, str] = {}
        self.cycles: list[ast.Call] = []
        for file in sorted(source.rglob("*.py")):
            try:
                tree = ast.parse(file.read_text(encoding="utf-8"))
            except (OSError, SyntaxError, ValueError) as error:
                print(f"NOT READ  {file}  {type(error).__name__}", file=sys.stderr)
                continue
            for node in ast.walk(tree):
                if isinstance(node, ast.Call):
                    self.places[id(node)] = f"src/{file.relative_to(source).as_posix()}:{node.lineno}"
                    if self.level(node) == "cycle":
                        self.cycles.append(node)
            for node in tree.body:
                if isinstance(node, ast.FunctionDef):
                    self.owners.setdefault(node.name, []).append(node)
                elif isinstance(node, (ast.Assign, ast.AnnAssign)) and node.value:
                    for target in node.targets if isinstance(node, ast.Assign) else [node.target]:
                        if isinstance(target, ast.Name):
                            self.owners.setdefault(target.id, []).append(node.value)
                            if isinstance(node.value, ast.Constant) and isinstance(node.value.value, str):
                                self.texts[target.id] = node.value.value

    @staticmethod
    def level(call: ast.Call) -> str | None:
        name = call.func.attr if isinstance(call.func, ast.Attribute) else getattr(call.func, "id", "")
        return LEVELS.get(name) or ("test" if re.fullmatch(r"create_\w*test", name) else None)

    def name(self, call: ast.Call) -> str:
        value = next((keyword.value for keyword in call.keywords if keyword.arg == "name"), None)
        if isinstance(value, ast.Constant):
            return str(value.value)
        if isinstance(value, ast.Name) and value.id in self.texts:
            return self.texts[value.id]
        return f"<{ast.unparse(value)}>" if value else "<no name>"

    def made_by(self, node: ast.AST, seen: frozenset[str] = frozenset()) -> list[ast.Call]:
        """The constructor calls behind a list item: a call, a factory, a variable or an unpacked list."""
        if isinstance(node, ast.Call) and self.level(node):
            return [node]
        name = getattr(node.func, "id", None) if isinstance(node, ast.Call) else getattr(node, "id", None)
        if isinstance(node, ast.Starred):
            return self.made_by(node.value, seen)
        if name:
            if name in seen:
                return []
            return [call for owner in self.owners.get(name, []) for call in self.made_by(owner, seen | {name})]
        found, todo = [], list(ast.iter_child_nodes(node))
        while todo:  # the outermost constructors only
            child = todo.pop(0)
            if isinstance(child, ast.Call) and self.level(child):
                found.append(child)
            else:
                todo += ast.iter_child_nodes(child)
        return found

    def walk(self, call: ast.Call, depth: int, lines: list[str], repeats: list[str]) -> None:
        parent, level = self.name(call), self.level(call)
        lines.append(f"{'  ' * depth}{level}: {parent}  ({self.places[id(call)]})")
        for keyword in call.keywords:
            if keyword.arg not in CHILDREN:
                continue
            items = keyword.value.elts if isinstance(keyword.value, (ast.List, ast.Tuple)) else [keyword.value]
            for item in items:
                children = self.made_by(item)
                if not children:
                    lines.append(f"{'  ' * (depth + 1)}? not followed: {ast.unparse(item)}")
                for child in children:
                    name = self.name(child)
                    if name == parent or (plain(name) == plain(parent) and plain(name)):
                        kind = "Exact" if name == parent else "Near"
                        repeats.append(f"{kind}  {level} {parent!r} > {self.level(child)} {name!r}  {self.places[id(child)]}")
                    self.walk(child, depth + 1, lines, repeats)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Print the test tree and the names that repeat.")
    parser.add_argument("--root", type=Path, default=Path())
    source = parser.parse_args(argv).root / "src"
    tree = Tree(source)
    if not tree.cycles:
        print(f"no TestCycle in {source}", file=sys.stderr)
        return 2
    lines: list[str] = []
    repeats: list[str] = []
    for cycle in tree.cycles:
        tree.walk(cycle, 0, lines, repeats)
    print("\n".join(lines))
    print("\n" + "\n".join([*dict.fromkeys(repeats), f"{len(set(repeats))} repeated names. Synonyms are for the reader to find."]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
