#!/usr/bin/env python3
"""Find what lint and type checks miss in an Ocarina suite. Standard library only, no test is run.

    python suite_gardener.py --root <suite> [--strict] [--format text|json]

Exit code 1: findings, with --strict. Exit code 2: no Ocarina suite there.
To accept one finding, write on its line:  # suite-gardener: ignore RULE_ID - the reason
"""

from __future__ import annotations

import argparse
import ast
import json
import re
import subprocess
import sys
from collections.abc import Iterator
from dataclasses import asdict, dataclass
from pathlib import Path

GAP_ID = re.compile(r"\b[A-Z]-[A-Z]{2,}-\d+\b")
LOCAL_PATH = re.compile(r"(?<![\w.%/])(?:[A-Za-z]:\\{1,2}Users\\{1,2}|/(?:Users|home)/)(?P<user>[\w.-]+)")
NOBODY = {"user", "username", "you", "me", "name", "example", "runner", "yourname", "your-name", "..."}
TAMPERING = re.compile(
    r"removeAttribute\s*\("
    r"|setAttribute\s*\(\s*['\"](?:required|disabled|readonly|maxlength|pattern|hidden)['\"]"
    r"|\.(?:disabled|readOnly|required)\s*=\s*false",
    re.IGNORECASE,
)
SCRIPT_CALLS = {"execute_script", "execute_async_script", "evaluate", "evaluate_all", "evaluate_handle", "eval_on_selector", "eval_on_selector_all"}
IGNORE = re.compile(r"suite-gardener:\s*ignore\s+(?P<rule>[A-Z_0-9]+)\s*[-—:]\s*\S")


@dataclass(frozen=True)
class Finding:
    rule: str
    file: str
    line: int
    message: str
    fix: str


@dataclass
class Module:
    path: str  # from the root, with /
    text: str
    tree: ast.Module

    def is_in(self, *folders: str) -> bool:
        return any(self.path.startswith(f"src/{folder}/") for folder in folders)


def called(node: ast.AST) -> str:
    """The last name of what a call calls: `a.b.c()` gives c."""
    target = node.func if isinstance(node, ast.Call) else node
    return target.attr if isinstance(target, ast.Attribute) else target.id if isinstance(target, ast.Name) else ""


def calls(tree: ast.AST, *names: str) -> Iterator[ast.Call]:
    for node in ast.walk(tree):
        if isinstance(node, ast.Call) and (not names or called(node) in names):
            yield node


def functions(tree: ast.AST) -> Iterator[ast.FunctionDef]:
    return (node for node in ast.walk(tree) if isinstance(node, ast.FunctionDef))


def docstrings(tree: ast.AST) -> set[int]:
    owners = (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)
    found = set()
    for node in ast.walk(tree):
        if isinstance(node, owners) and node.body and isinstance(node.body[0], ast.Expr) and isinstance(node.body[0].value, ast.Constant):
            found.add(id(node.body[0].value))
    return found


class Suite:
    def __init__(self, root: Path) -> None:
        self.root = root
        self.findings: list[Finding] = []
        self.modules: list[Module] = []
        for path in sorted((root / "src").rglob("*.py")):
            name = path.relative_to(root).as_posix()
            if "__pycache__" in name or name.startswith("src/incubator/"):
                continue
            text = path.read_text(encoding="utf-8", errors="replace")
            try:
                self.modules.append(Module(name, text, ast.parse(text)))
            except SyntaxError as error:
                self.add("UNREADABLE", name, error.lineno or 1, "Python cannot read this file", "Correct the syntax error first.")
        self.playwright = any("playwright" in module.text and module.is_in("lib", "pages") for module in self.modules)
        self.bases = {
            node.name: [called(base.value if isinstance(base, ast.Subscript) else base) for base in node.bases]
            for module in self.modules
            for node in ast.walk(module.tree)
            if isinstance(node, ast.ClassDef)
        }

    def add(self, rule: str, file: str, line: int, message: str, fix: str) -> None:
        self.findings.append(Finding(rule, file, line, message, fix))

    def family(self, name: str) -> set[str]:
        """A class and all its known ancestors."""
        found: set[str] = set()
        todo = [name]
        while todo:
            current = todo.pop()
            if current not in found:
                found.add(current)
                todo += self.bases.get(current, [])
        return found

    def documents(self, pattern: str) -> list[tuple[str, str]]:
        paths = sorted({*self.root.glob(pattern), *self.root.glob(f"docs/{pattern}")})
        return [(path.relative_to(self.root).as_posix(), path.read_text(encoding="utf-8", errors="replace")) for path in paths]

    def workflows(self) -> list[tuple[str, str]]:
        folder = self.root / ".github/workflows"
        return [(path.relative_to(self.root).as_posix(), path.read_text(encoding="utf-8")) for path in sorted(folder.glob("*.y*ml"))]

    # --- Dead code ----------------------------------------------------------

    def dead_code(self) -> None:
        """Follow the names from the tests and main.py. What they never reach is dead."""
        kinds = {
            "pages": ("DEAD_POM", "Wire it into a scenario, move it to src/incubator/, or delete it."),
            "lib/connectors": ("DEAD_CONNECTOR", "Use it in a scenario, or delete it."),
            "tests/scenarios/_fragments": ("DEAD_FRAGMENT", "Use it in a scenario, or delete it."),
            "lib/ext/playwright": ("DEAD_HELPER", "Use it in a page object, or delete it."),
            "lib/ext/selenium": ("DEAD_HELPER", "Use it in a page object, or delete it."),
        }
        # A scenario often has the name of the connector it uses: a name counts for the
        # module that it comes from. When that is unknown, it counts for every module.
        defined = {
            f"{module.path.removeprefix('src/').removesuffix('.py').replace('/', '.')}:{name}"
            for module in self.modules
            for node in module.tree.body
            for name in (
                [node.name]
                if isinstance(node, (ast.FunctionDef, ast.ClassDef))
                else [target.id for target in getattr(node, "targets", []) if isinstance(target, ast.Name)]
            )
        }
        units: list[tuple[str, str, ast.stmt, str, str, set[str]]] = []
        live: set[str] = set()
        for module in self.modules:
            here = module.path.removeprefix("src/").removesuffix(".py").replace("/", ".")
            renamed = {}
            for node in ast.walk(module.tree):
                if isinstance(node, (ast.Import, ast.ImportFrom)):
                    origin = (getattr(node, "module", None) or "").removeprefix("src.")
                    for alias in node.names:
                        source = f"{origin}:{alias.name}"
                        renamed[alias.asname or alias.name.split(".")[0]] = source if source in defined else alias.name

            def names(tree: ast.AST, renamed: dict[str, str] = renamed, here: str = here) -> set[str]:
                found = set()
                for node in ast.walk(tree):
                    if isinstance(node, ast.Name):
                        local = f"{here}:{node.id}"
                        found.add(renamed.get(node.id, local if local in defined else node.id))
                    elif isinstance(node, ast.Attribute) and isinstance(node.value, ast.Name) and node.value.id in renamed:
                        found.add(node.attr)
                return found

            kind = next((value for folder, value in kinds.items() if module.is_in(folder)), None)
            for node in module.tree.body:
                if kind and isinstance(node, (ast.FunctionDef, ast.ClassDef)):
                    units.append((f"{here}:{node.name}", module.path, node, *kind, names(node) - {f"{here}:{node.name}"}))
                else:
                    live |= names(node)
        changed = True
        while changed:
            before = len(live)
            for key, _, _, _, _, uses in units:
                if key in live or key.split(":")[1] in live:
                    live |= uses
            changed = len(live) > before
        for key, path, node, rule, fix, _ in units:
            name = key.split(":")[1]
            if key in live or name in live or name.startswith("_"):
                continue
            if rule == "DEAD_POM" and not (isinstance(node, ast.ClassDef) and "POMBase" in self.family(name)):
                continue
            self.add(rule, path, node.lineno, f"no test reaches {name}", fix)

    # --- Python patterns ----------------------------------------------------

    def patterns(self) -> None:
        explicit_waits = any("WebDriverWait" in module.text for module in self.modules)
        zeroed = any(
            call.args and isinstance(call.args[0], ast.Constant) and call.args[0].value == 0
            for module in self.modules
            for call in calls(module.tree, "implicitly_wait")
        )
        for module in self.modules:
            texts = {
                target.id: node.value.value
                for node in module.tree.body
                if isinstance(node, ast.Assign) and isinstance(node.value, ast.Constant) and isinstance(node.value.value, str)
                for target in node.targets
                if isinstance(target, ast.Name)
            }
            for call in calls(module.tree, *SCRIPT_CALLS):
                script = " ".join(
                    node.value if isinstance(node, ast.Constant) else texts.get(node.id, "")
                    for node in ast.walk(call)
                    if (isinstance(node, ast.Constant) and isinstance(node.value, str)) or isinstance(node, ast.Name)
                )
                if TAMPERING.search(script):
                    self.add(
                        "DOM_TAMPERING", module.path, call.lineno, "a script changes what protects the form",
                        "Remove it. Document the gap of the server's validation in IDENTIFIED_GAPS.md, from the source.",
                    )
            for node in ast.walk(module.tree):
                if module.is_in("pages") and isinstance(node, ast.Raise) and node.exc and called(node.exc) == "AssertionError":
                    self.add(
                        "BARE_ASSERTION_ERROR", module.path, node.lineno, "a page object raises AssertionError",
                        "Raise UnexpectedResultError for a wrong result, or a KnownGapError subclass for a known gap.",
                    )
                if isinstance(node, ast.JoinedStr) and node.values and isinstance(node.values[0], ast.Constant):
                    start = node.values[0].value
                elif isinstance(node, ast.BinOp) and isinstance(node.left, ast.Constant):
                    start = node.left.value
                else:
                    start = ""
                if isinstance(start, str) and start.startswith("file://"):
                    self.add("PW_UNSAFE_FILE_URI", module.path, node.lineno, "a file:// address built from text breaks on Windows", "Use Path(path).resolve().as_uri().")
                if isinstance(node, ast.With) and any(
                    isinstance(item.context_expr, ast.Call) and called(item.context_expr) == "suppress" and "TimeoutException" in map(called, item.context_expr.args)
                    for item in node.items
                ):
                    if any(True for child in node.body for _ in calls(child, "get_timeout")):
                        self.add(
                            "SEL_SUPPRESSED_FULL_TIMEOUT", module.path, node.lineno, "waits the whole timeout for something that may never come",
                            "Read the state first, or wait 2 seconds at most.",
                        )
                if (
                    "test_campaign" in module.path
                    and isinstance(node, ast.ImportFrom)
                    and node.module == "ocarina.dsl.testing.oc_test_suite"
                    and any(alias.name == "TestSuite" and alias.asname is None for alias in node.names)
                ):
                    self.add("UNADAPTED_TESTSUITE_IMPORT", module.path, node.lineno, "the campaign takes the framework's TestSuite", "Import the project's own TestSuite, from its adapters.")
            clean = {id(call) for function in functions(module.tree) if any(True for _ in calls(function, "rmtree")) for call in calls(function, "mkdtemp")}
            for call in calls(module.tree, "mkdtemp"):
                if id(call) not in clean:
                    self.add("PW_MKDTEMP_LEAK", module.path, call.lineno, "nobody deletes this folder", "Use tempfile.TemporaryDirectory() in a with block.")
            if "test_suite" in module.path:
                for call in calls(module.tree):
                    for keyword in call.keywords:
                        if keyword.arg == "shots" and isinstance(keyword.value, ast.Constant) and keyword.value.value not in (None, 1):
                            self.add("WATCHER_BURST_4", module.path, call.lineno, "a watcher's report takes a burst of screenshots", 'Use: shots = 4 if prefix == "FAIL" else 1.')
            if explicit_waits:
                for call in calls(module.tree, "implicitly_wait"):
                    if call.args and not (isinstance(call.args[0], ast.Constant) and call.args[0].value == 0):
                        self.add("SEL_IMPLICIT_WAIT_MIX", module.path, call.lineno, "an implicit wait next to WebDriverWait: each empty find_elements() lasts the whole timeout", "Call driver.implicitly_wait(0).")
                for call in calls(module.tree, "create_selenium_driver"):
                    if not zeroed:
                        self.add("SEL_IMPLICIT_WAIT_MIX", module.path, call.lineno, "create_selenium_driver sets an implicit wait", "Call implicitly_wait(0) on the driver, right after this.")

    def constants(self) -> None:
        known = {}
        for module in self.modules:
            if module.is_in("constants"):
                for node in module.tree.body:
                    targets = node.targets if isinstance(node, ast.Assign) else [node.target] if isinstance(node, ast.AnnAssign) else []
                    value = getattr(node, "value", None)
                    if isinstance(value, ast.Constant) and isinstance(value.value, str) and len(value.value) >= 8:
                        for target in targets:
                            if isinstance(target, ast.Name) and target.id.isupper():
                                known[value.value] = f"{target.id} from {module.path.removeprefix('src/').removesuffix('.py').replace('/', '.')}"
        for module in self.modules:
            if module.is_in("tests"):
                ignored = docstrings(module.tree)
                for node in ast.walk(module.tree):
                    if isinstance(node, ast.Constant) and isinstance(node.value, str) and node.value in known and id(node) not in ignored:
                        self.add("HARDCODED_CONSTANT_DRIFT", module.path, node.lineno, "this text already has a constant", f"Import {known[node.value]}.")

    # --- Known gaps ---------------------------------------------------------

    def gap_tests(self) -> None:
        retried: set[str] = set()
        where = ("", 1)
        for module in self.modules:
            for node in ast.walk(module.tree):
                targets = node.targets if isinstance(node, ast.Assign) else [node.target] if isinstance(node, ast.AnnAssign) else []
                if any(isinstance(target, ast.Name) and target.id == "transient_errors" for target in targets) and isinstance(node.value, (ast.Tuple, ast.List)):
                    retried |= {called(item) for item in node.value.elts}
                    where = (module.path, node.lineno)
        for name in sorted(self.bases):
            family = self.family(name)
            if "KnownGapError" in family and family & retried:
                self.add("TRANSIENT_GAP_TEST", *where, f"{name} is retried, through {', '.join(sorted(family & retried))}", "KnownGapError inherits from Exception only, and is never in transient_errors.")

        for module in self.modules:
            if not module.is_in("pages"):
                continue
            # Raised in an `except`, or in verify(): the page did not arrive. Elsewhere, the code has compared something.
            arrival = {
                id(node)
                for owner in ast.walk(module.tree)
                if isinstance(owner, ast.ExceptHandler) or (isinstance(owner, ast.FunctionDef) and owner.name == "verify")
                for node in ast.walk(owner)
            }
            for node in ast.walk(module.tree):
                if not isinstance(node, ast.Raise) or not node.exc or id(node) in arrival:
                    continue
                family = self.family(called(node.exc))
                if "PageVerificationError" in family and family & retried:
                    self.add(
                        "WRONG_VALUE_RETRIED", module.path, node.lineno, f"a wrong result raises {called(node.exc)}, which is retried",
                        "Raise UnexpectedResultError, a plain Exception that is never in transient_errors: a retry would hide a defect that comes and goes.",
                    )

        connectors = {node.name: node for module in self.modules if module.is_in("lib/connectors") for node in module.tree.body if isinstance(node, ast.FunctionDef)}
        methods: dict[str, list[tuple[Module, ast.ClassDef, ast.FunctionDef]]] = {}
        for module in self.modules:
            if module.is_in("pages"):
                for owner in ast.walk(module.tree):
                    if isinstance(owner, ast.ClassDef):
                        for node in owner.body:
                            if isinstance(node, ast.FunctionDef):
                                methods.setdefault(node.name, []).append((module, owner, node))

        def raised(owner: ast.ClassDef, method: ast.FunctionDef, seen: set[str]) -> set[str]:
            found = {called(node.exc) for node in ast.walk(method) if isinstance(node, ast.Raise) and node.exc}
            for call in calls(method):
                if isinstance(call.func, ast.Attribute) and called(call.func.value) == "self" and call.func.attr not in seen:
                    helper = next((node for node in owner.body if isinstance(node, ast.FunctionDef) and node.name == call.func.attr), None)
                    if helper:
                        found |= raised(owner, helper, seen | {call.func.attr})
            return found - {""}

        reported = set()
        for module in self.modules:
            if not module.is_in("tests/scenarios"):
                continue
            if "known_gap" not in module.path and not re.search(r"intentional[\s-]*fail|\bpins? [A-Z]-[A-Z]{2,}-\d", ast.get_docstring(module.tree) or "", re.IGNORECASE):
                continue
            for function in module.tree.body:
                acts = sorted(calls(function, "act"), key=lambda call: (call.lineno, call.col_offset)) if isinstance(function, ast.FunctionDef) else []
                if not acts or len(acts[-1].args) < 2:
                    continue
                # An earlier step may already stop on the gap: verify_rejected(gap=SomeKnownGapError).
                if any("KnownGapError" in self.family(node.id) for call in acts for node in ast.walk(call) if isinstance(node, ast.Name)):
                    continue
                connector = connectors.get(called(acts[-1].args[1]))
                for call in calls(connector) if connector else []:
                    for owner_module, owner, method in methods.get(called(call), []):
                        errors = raised(owner, method, {method.name})
                        place = (owner_module.path, method.lineno)
                        if errors and place not in reported and all(error == "AssertionError" or self.family(error) & retried for error in errors):
                            reported.add(place)
                            self.add(
                                "TRANSIENT_GAP_TEST", *place,
                                f"{owner.name}.{method.name} ends the gap test {module.path} with {', '.join(sorted(errors))}",
                                "Raise a KnownGapError subclass: the test then fails once, without a retry, and names the gap.",
                            )

    # --- Documents ----------------------------------------------------------

    def strategy(self) -> None:
        exact, patterns, positions = set(), [], {}
        for module in self.modules:
            if module.is_in("tests/scenarios"):
                for call in calls(module.tree):
                    if not re.fullmatch(r"create_\w*test", called(call)):
                        continue
                    for keyword in call.keywords:
                        if keyword.arg != "name":
                            continue
                        if isinstance(keyword.value, ast.Constant):
                            exact.add(keyword.value.value)
                            positions[keyword.value.value] = (module.path, call.lineno)
                        elif isinstance(keyword.value, ast.JoinedStr):
                            patterns.append("".join(re.escape(part.value) if isinstance(part, ast.Constant) else ".+" for part in keyword.value.values))
                        else:
                            patterns.append(".+")  # a name made elsewhere: anything may match
        fix = "Regenerate the document with write-test-strategy. Never add a block under an old one."
        for path, text in self.documents("*TEST_STRATEGY.md"):
            lines = text.splitlines()
            expected = 1
            section, titles, column = 0, set(), None
            for number, line in enumerate(lines, 1):
                heading = re.match(r"##\s+§?(\d+)\b", line)
                if heading:
                    section, titles = int(heading[1]), set()
                    if section != expected:
                        self.add("STRATEGY_DRIFT", path, number, f"section {section} comes where section {expected} should be", fix)
                    expected = section + 1
                elif section == 7 and re.match(r"#{3,}\s", line):
                    title = line.strip("# ").casefold()
                    if title in titles:
                        self.add("STRATEGY_DRIFT", path, number, f"section 7 has {line.strip('# ')!r} twice", fix)
                    titles.add(title)
                if not line.startswith("|"):
                    column = None
                    continue
                cells = [cell.strip() for cell in re.split(r"(?<!\\)\|", line)[1:-1]]
                if column is None:
                    column = next((index for index, cell in enumerate(cells) if re.fullmatch(r"(affected |pinning )?tests?( name)?", cell, re.IGNORECASE)), -1)
                elif 0 <= column < len(cells):
                    for name in re.findall(r"`([^`]+)`", cells[column]):
                        if " " in name and name not in exact and not any(re.fullmatch(pattern, name) for pattern in patterns):
                            self.add("STRATEGY_DRIFT", path, number, f"no test is called {name!r}", fix)
            missing = {name for name in exact if name not in text}
            if len(missing) * 2 < len(exact):  # the document names its tests exactly, so an absent one is a drift
                for name in sorted(missing):
                    self.add("STRATEGY_DRIFT", *positions[name], f"{name!r} is not in {path}", fix)

    def gap_references(self) -> None:
        inventories = self.documents("*IDENTIFIED_GAPS.md")
        if not inventories:
            return
        known, retracted = set(), set()
        for _, text in inventories:
            for line in text.splitlines():
                if line.startswith("#"):
                    known |= set(GAP_ID.findall(line))
                    if "RETRACTED" in line.upper():
                        retracted |= set(GAP_ID.findall(line))
        files = [(module.path, module.text) for module in self.modules if module.is_in("tests")]
        for path, text in files + self.documents("*TEST_STRATEGY.md") + self.documents("*FRD*.md"):
            historic = False
            for number, line in enumerate(text.splitlines(), 1):
                if line.startswith("#") and path.endswith(".md"):
                    historic = "RETRACTED" in line.upper()
                if historic or "RETRACTED" in line.upper():
                    continue
                for gap in sorted(set(GAP_ID.findall(line))):
                    if gap in retracted or (gap not in known and gap[0] in {item[0] for item in known}):
                        state = "retracted" if gap in retracted else "unknown in the gap inventory"
                        self.add("GAP_REFS_DRIFT", path, number, f"{gap} is {state}", "Correct or remove the reference.")

    def local_paths(self) -> None:
        listed = subprocess.run(["git", "-C", str(self.root), "ls-files", "-z"], capture_output=True, check=False)  # noqa: S603, S607
        for name in listed.stdout.decode("utf-8", "replace").split("\0"):
            path = self.root / name
            if not name or name.endswith(("CLAUDE.local.md", ".local")) or not path.is_file() or path.stat().st_size > 1_000_000:
                continue
            data = path.read_bytes()
            if b"\0" in data:
                continue
            for number, line in enumerate(data.decode("utf-8", "replace").splitlines(), 1):
                if any(match["user"].casefold() not in NOBODY for match in LOCAL_PATH.finditer(line)):
                    self.add("LOCAL_PATH_LEAK", name, number, "a path of somebody's machine is in a tracked file", "Remove it. Such paths belong in CLAUDE.local.md, which is gitignored.")

    def pipelines(self) -> None:
        hooks = (self.root / ".pre-commit-config.yaml").exists()
        for path, text in self.workflows():
            lines = [re.sub(r"(^|\s)#.*", "", line) for line in text.splitlines()]
            starts = [index for index, line in enumerate(lines) if re.match(r"\s*- (name|uses|run|id|if):", line)] + [len(lines)]
            for start, end in zip(starts, starts[1:]):
                step = "\n".join(lines[start:end])
                if "upload-artifact@" in step and re.search(r"\.ocarina_logs|\.reports|\.screenshots", step):
                    if "include-hidden-files: true" not in step:
                        self.add("CI_ARTIFACT_LOST", path, start + 1, "upload-artifact skips hidden folders: nothing is uploaded", "Add include-hidden-files: true.")
                    if re.search(r"\.ocarina_logs_", step) and not re.search(r"\.ocarina_logs(?!_)", step):
                        self.add("CI_ARTIFACT_LOST", path, start + 1, "the first run writes to .ocarina_logs, without a suffix", "Upload .ocarina_logs*/ instead.")
                    for offset, line in enumerate(lines[start:end]):
                        if re.search(r"if-no-files-found:\s*['\"]?ignore", line):
                            self.add("CI_ARTIFACT_LOST", path, start + offset + 1, "missing logs, shots or reports are ignored in silence", "Use if-no-files-found: error (or warn).")
            if hooks and "pre-commit run" not in "\n".join(lines):
                for number, line in enumerate(lines, 1):
                    if re.search(r"\b(ruff (check|format)|mypy) ", line + " ") and "install" not in line and not re.match(r"\s*(- )?name:", line):
                        self.add("CI_PRECOMMIT_DRIFT", path, number, "the CI has its own copy of the checks", "Run: pre-commit run --all-files --config .pre-commit-config.yaml")
                        break

    def secrets(self) -> None:
        """A secret typed in a page ends up on the screenshots, and the CI hands those out."""
        typed = any(
            isinstance(argument, ast.Constant) and re.search(r"key|token|secret", str(argument.value), re.IGNORECASE)
            for module in self.modules
            if module.is_in("pages", "lib/connectors", "tests")
            for call in calls(module.tree, "get_value")
            for argument in call.args
        )
        if not typed:
            return
        fix = "Use one screenshotter that hides the field, for the full page and for the fallback save_screenshot."
        for module in self.modules:
            for call in calls(module.tree, "create_playwright_screenshotter", "create_selenium_screenshotter"):
                self.add("SECRET_ON_SCREENSHOT", module.path, call.lineno, "a page receives a secret, and this screenshot does not hide it", fix)
            for call in calls(module.tree, "screenshot"):
                if not any(keyword.arg == "mask" for keyword in call.keywords):
                    self.add("SECRET_ON_SCREENSHOT", module.path, call.lineno, "a page receives a secret, and this screenshot has no mask", fix)

    def inspect(self) -> list[Finding]:
        for check in (self.dead_code, self.patterns, self.constants, self.gap_tests, self.strategy, self.gap_references, self.local_paths, self.pipelines, self.secrets):
            check()
        kept = []
        for finding in sorted(set(self.findings), key=lambda item: (item.rule, item.file, item.line, item.message)):
            lines = (self.root / finding.file).read_text(encoding="utf-8", errors="replace").splitlines()
            line = lines[finding.line - 1] if finding.line <= len(lines) else ""
            if not any(match["rule"] == finding.rule for match in IGNORE.finditer(line)):
                kept.append(finding)
        return kept


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Find what lint and type checks miss in an Ocarina suite.")
    parser.add_argument("--root", type=Path, default=Path())
    parser.add_argument("--strict", action="store_true", help="exit with 1 when there are findings")
    parser.add_argument("--format", choices=["text", "json"], default="text")
    args = parser.parse_args(argv)
    if not (args.root / "src/tests").is_dir():
        print(f"no Ocarina suite in {args.root}: src/tests is missing", file=sys.stderr)
        return 2
    findings = Suite(args.root.resolve()).inspect()
    if args.format == "json":
        print(json.dumps([asdict(finding) for finding in findings], indent=2, ensure_ascii=False))
    else:
        for finding in findings:
            print(f"{finding.rule} {finding.file}:{finding.line} — {finding.message} | Fix: {finding.fix}")
        print(f"{len(findings)} findings")
    return 1 if args.strict and findings else 0


if __name__ == "__main__":
    raise SystemExit(main())
