#!/usr/bin/env python3
"""Compute a t-way covering array from an input model, and prove it. Standard library only.

    python pairwise.py --input model.ipm.json --format markdown
    python pairwise.py --input model.ipm.json --verify-only rows.json

Exit code 1: the proof fails. Exit code 2: the model is wrong, nothing was computed.
The model is data: its constraints are parsed, never executed.
"""

from __future__ import annotations

import argparse
import ast
import itertools
import json
import keyword
import math
import random
import re
import sys
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

UNSET = -1
EXACT_COUNT_CAP = 100_000
RESTART_TUPLE_CAP = 3_000
RESTARTS = 25
RESERVED = {"true", "false", "null", "implies", "iff", "case_id"}
LITERALS = {"true": True, "false": False, "null": None}


class ModelError(ValueError):
    """The input model is wrong."""


class UnsafeConstraintError(ModelError):
    """A constraint uses something else than comparisons and boolean logic."""


# --- Values -----------------------------------------------------------------


def same(left: Any, right: Any) -> bool:
    """Equality where `true` is not 1."""
    return isinstance(left, bool) == isinstance(right, bool) and left == right


def key(value: Any) -> tuple[str, str]:
    return ("bool" if isinstance(value, bool) else "number" if isinstance(value, (int, float)) else "str", repr(value))


def position(value: Any, among: list[Any]) -> int:
    return next((index for index, other in enumerate(among) if same(value, other)), UNSET)


def show(value: Any) -> str:
    return value if isinstance(value, str) else json.dumps(value)


# --- Constraints ------------------------------------------------------------


@dataclass
class Constraint:
    id: str
    expr: str
    rationale: str
    tree: ast.expr
    uses: frozenset[str]


COMPARISONS = (ast.Eq, ast.NotEq, ast.Lt, ast.LtE, ast.Gt, ast.GtE, ast.In, ast.NotIn)


def parse_constraint(id_: str, expr: str, rationale: str, names: set[str]) -> Constraint:
    def refuse(node: ast.AST, why: str) -> None:
        raise UnsafeConstraintError(f"constraint {id_}: {why} is not allowed ({type(node).__name__})")

    uses: set[str] = set()

    def check_operand(node: ast.expr) -> None:
        if isinstance(node, ast.Name):
            if node.id in names:
                uses.add(node.id)
            elif node.id not in LITERALS:
                refuse(node, f"the unknown name {node.id!r}")
        elif isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub) and isinstance(node.operand, ast.Constant):
            if isinstance(node.operand.value, bool) or not isinstance(node.operand.value, (int, float)):
                refuse(node, "a minus sign before something else than a number")
        elif not (isinstance(node, ast.Constant) and isinstance(node.value, (str, int, float, bool, type(None)))):
            refuse(node, "this value")

    def check(node: ast.expr) -> None:
        if isinstance(node, ast.BoolOp):
            for value in node.values:
                check(value)
        elif isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.Not):
            check(node.operand)
        elif isinstance(node, ast.Call):
            if not (isinstance(node.func, ast.Name) and node.func.id in {"implies", "iff"}):
                refuse(node, "a call other than implies(a, b) and iff(a, b)")
            if len(node.args) != 2 or node.keywords:
                refuse(node, "a helper without exactly two arguments")
            for value in node.args:
                check(value)
        elif isinstance(node, ast.Compare):
            check_operand(node.left)
            for op, right in zip(node.ops, node.comparators):
                if not isinstance(op, COMPARISONS):
                    refuse(op, "this comparison")
                if isinstance(op, (ast.In, ast.NotIn)):
                    if not isinstance(right, (ast.Tuple, ast.List, ast.Set)):
                        refuse(right, "`in` without a literal list")
                    for item in right.elts:  # type: ignore[attr-defined]
                        if isinstance(item, ast.Name) and item.id not in LITERALS:
                            refuse(item, "a name inside a literal list")
                        check_operand(item)
                else:
                    check_operand(right)
        elif isinstance(node, (ast.Name, ast.Constant)):
            check_operand(node)
        else:
            refuse(node, "this expression")

    try:
        tree = ast.parse(expr.strip(), mode="eval").body
    except (SyntaxError, ValueError, RecursionError) as error:
        raise ModelError(f"constraint {id_}: cannot be read: {error}") from None
    check(tree)
    if not uses:
        raise ModelError(f"constraint {id_}: names no parameter")
    return Constraint(id_, expr, rationale, tree, frozenset(uses))


UNKNOWN = object()


def evaluate(constraint: Constraint, row: dict[str, Any]) -> bool | None:
    """True, False, or None while a value that matters is missing."""
    complete = constraint.uses <= row.keys()

    def operand(node: ast.expr) -> Any:
        if isinstance(node, ast.Name):
            return LITERALS[node.id] if node.id in LITERALS else row.get(node.id, UNKNOWN)
        if isinstance(node, ast.UnaryOp):
            return -node.operand.value  # type: ignore[attr-defined]
        return node.value  # type: ignore[attr-defined]

    def compare(op: ast.cmpop, left: Any, right: ast.expr) -> bool | None:
        if isinstance(op, (ast.In, ast.NotIn)):
            if left is UNKNOWN:
                return None
            found = any(same(left, operand(item)) for item in right.elts)  # type: ignore[attr-defined]
            return found == isinstance(op, ast.In)
        other = operand(right)
        if left is UNKNOWN or other is UNKNOWN:
            return None
        if isinstance(op, (ast.Eq, ast.NotEq)):
            return same(left, other) == isinstance(op, ast.Eq)
        kinds = {key(left)[0], key(other)[0]}
        if len(kinds) > 1 or kinds == {"bool"}:
            if complete:
                raise ModelError(f"constraint {constraint.id}: cannot order {show(left)} and {show(other)}; test the special value first")
            return None
        if isinstance(op, ast.Lt):
            return left < other
        if isinstance(op, ast.LtE):
            return left <= other
        return left > other if isinstance(op, ast.Gt) else left >= other

    def both(values: Any) -> bool | None:
        unknown = False
        for value in values:
            if value is False:
                return False
            unknown = unknown or value is None
        return None if unknown else True

    def negate(value: bool | None) -> bool | None:
        return None if value is None else not value

    def truth(node: ast.expr) -> bool | None:
        if isinstance(node, ast.BoolOp):
            if isinstance(node.op, ast.And):
                return both(truth(value) for value in node.values)
            return negate(both(negate(truth(value)) for value in node.values))
        if isinstance(node, ast.UnaryOp):
            return negate(truth(node.operand))
        if isinstance(node, ast.Call):
            first = truth(node.args[0])
            if node.func.id == "implies":  # type: ignore[attr-defined]
                return True if first is False else negate(both(iter([first, negate(truth(node.args[1]))])))
            second = truth(node.args[1])
            return None if first is None or second is None else first == second
        if isinstance(node, ast.Compare):

            def chain() -> Any:
                left = node.left
                for op, right in zip(node.ops, node.comparators):
                    yield compare(op, operand(left), right)
                    left = right

            return both(chain())
        value = operand(node)
        return None if value is UNKNOWN else bool(value)

    return truth(constraint.tree)


# --- Model ------------------------------------------------------------------


@dataclass
class Parameter:
    name: str
    values: list[Any]
    negatives: list[Any] = field(default_factory=list)
    aliases: list[tuple[Any, list[Any]]] = field(default_factory=list)


@dataclass
class Model:
    name: str
    strength: int
    rng: int
    parameters: list[Parameter]
    groups: list[tuple[tuple[str, ...], int]]
    constraints: list[Constraint]
    seeds: list[dict[str, Any]]
    warnings: list[str]

    def values(self, name: str) -> list[Any]:
        return next(parameter.values for parameter in self.parameters if parameter.name == name)


def scalars(raw: Any, where: str) -> list[Any]:
    if not isinstance(raw, list):
        raise ModelError(f"{where}: must be a list")
    for value in raw:
        if not isinstance(value, (str, int, float, bool)) or (isinstance(value, float) and not math.isfinite(value)):
            raise ModelError(f"{where}: {value!r} is not a text, a finite number or a boolean")
    if len({key(value) for value in raw}) < len(raw):
        raise ModelError(f"{where}: has a value twice")
    return raw


def whole(value: Any, where: str, low: int, high: int) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or not low <= value <= high:
        raise ModelError(f"{where}: must be a whole number between {low} and {high}")
    return value


def load(raw: Any, seed: int | None = None) -> Model:
    if not isinstance(raw, dict):
        raise ModelError("the model must be a JSON object")
    known = {"name", "strength", "seed_rng", "parameters", "sub_models", "constraints", "seeds"}
    if set(raw) - known:
        raise ModelError(f"unknown fields: {', '.join(sorted(set(raw) - known))}")

    parameters = []
    for item in raw.get("parameters", []):
        name = item.get("name", "")
        if not isinstance(name, str) or not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", name) or keyword.iskeyword(name) or name in RESERVED:
            raise ModelError(f"parameter {name!r}: not a usable name")
        values = scalars(item.get("values"), f"parameter {name}")
        negatives = scalars(item.get("negative_values", []), f"negative values of {name}")
        if not values:
            raise ModelError(f"parameter {name}: needs at least one valid value")
        if {key(value) for value in values} & {key(value) for value in negatives}:
            raise ModelError(f"parameter {name}: a value is both valid and negative")
        aliases = []
        for primary, others in item.get("aliases", {}).items():
            match = next((value for value in values if show(value) == primary), None)
            if match is None:
                raise ModelError(f"parameter {name}: alias of {primary!r}, which is not one of its values")
            aliases.append((match, scalars(others, f"aliases of {name}")))
        parameters.append(Parameter(name, values, negatives, aliases))

    names = [parameter.name for parameter in parameters]
    if len(names) < 2:
        raise ModelError("needs at least two parameters")
    if len(set(names)) < len(names):
        raise ModelError("two parameters have the same name")
    strength = whole(raw.get("strength", 2), "strength", 1, min(3, len(names)))

    groups = [(tuple(names), strength)]
    for item in raw.get("sub_models", []):
        members = tuple(item.get("parameters", []))
        if not members or len(set(members)) < len(members) or not set(members) <= set(names):
            raise ModelError(f"sub-model {list(members)}: must name existing parameters, once each")
        groups.append((members, whole(item.get("strength"), f"strength of sub-model {list(members)}", 1, min(3, len(members)))))

    constraints = []
    for number, item in enumerate(raw.get("constraints", []), 1):
        id_ = item.get("id", f"C-{number:02}")
        constraints.append(parse_constraint(id_, item.get("expr", ""), item.get("rationale", ""), set(names)))
    if len({constraint.id for constraint in constraints}) < len(constraints):
        raise ModelError("two constraints have the same id")

    warnings = [f"{constraint.id} has no rationale: say where the rule comes from" for constraint in constraints if not constraint.rationale]
    if len(names) > 15:
        warnings.append(f"{len(names)} parameters: the array grows fast, split the model if you can")

    seeds = []
    for number, item in enumerate(raw.get("seeds", []), 1):
        if set(item) - set(names):
            raise ModelError(f"seed {number}: unknown parameters {sorted(set(item) - set(names))}")
        partial = {}
        for parameter in parameters:
            value = item.get(parameter.name)
            if value is None:  # free: the solver chooses
                continue
            if position(value, parameter.values) == UNSET:
                raise ModelError(f"seed {number}: {show(value)} is not a valid value of {parameter.name}")
            partial[parameter.name] = value
        seeds.append(partial)

    rng = whole(raw.get("seed_rng", 42) if seed is None else seed, "seed_rng", 0, 2**63)
    model = Model(str(raw.get("name", "dataset")), strength, rng, parameters, groups, constraints, seeds, warnings)
    solver = Feasibility(model)
    if not solver.possible({}):
        raise ModelError(f"no row can satisfy all the constraints: {', '.join(solver.blame({}))}")
    for number, partial in enumerate(seeds, 1):
        if not solver.possible(partial):
            raise ModelError(f"seed {number} breaks {', '.join(solver.blame(partial))}")
    return model


class Feasibility:
    """Can a partial row be completed? Backtracking over the constrained parameters only."""

    def __init__(self, model: Model, constraints: list[Constraint] | None = None) -> None:
        self.model = model
        self.constraints = model.constraints if constraints is None else constraints
        used = Counter(name for constraint in self.constraints for name in constraint.uses)
        self.names = sorted(used, key=lambda name: (-used[name], name))
        self.memory: dict[tuple[Any, ...], bool] = {}

    def possible(self, row: dict[str, Any]) -> bool:
        relevant = {name: row[name] for name in self.names if name in row}
        memo = tuple(key(relevant[name]) if name in relevant else None for name in self.names)
        if memo not in self.memory:
            self.memory[memo] = self._search(relevant)
        return self.memory[memo]

    def _search(self, row: dict[str, Any]) -> bool:
        verdicts = [evaluate(constraint, row) for constraint in self.constraints]
        if False in verdicts:
            return False
        if None not in verdicts:
            return True
        name = next(name for name in self.names if name not in row)
        return any(self.possible({**row, name: value}) for value in self.model.values(name))

    def blame(self, row: dict[str, Any]) -> list[str]:
        """The constraints that forbid a row: those it breaks, or else a smallest set."""
        direct = [constraint.id for constraint in self.constraints if evaluate(constraint, row) is False]
        if direct:
            return direct
        core = list(self.constraints)
        for constraint in self.constraints:
            fewer = [other for other in core if other is not constraint]
            if not Feasibility(self.model, fewer).possible(row):
                core = fewer
        return [constraint.id for constraint in core]


# --- Solver: IPOG with constraints ------------------------------------------

Target = tuple[tuple[int, ...], tuple[int, ...]]  # columns, then the index of the value in each


class Solver:
    def __init__(self, model: Model) -> None:
        self.model = model
        self.feasible = Feasibility(model)
        best = {parameter.name: 0 for parameter in model.parameters}
        for members, strength in model.groups[1:]:
            for name in members:
                best[name] = max(best[name], strength)
        self.order = sorted(model.parameters, key=lambda item: (-best[item.name], -len(item.values), item.name))
        column = {parameter.name: index for index, parameter in enumerate(self.order)}
        sets = {
            tuple(sorted(column[name] for name in chosen))
            for members, strength in model.groups
            for chosen in itertools.combinations(members, strength)
        }
        self.sets = sorted(sets)
        self.targets: set[Target] = set()
        self.infeasible: list[dict[str, Any]] = []
        for columns in self.sets:
            for values in itertools.product(*(range(len(self.order[index].values)) for index in columns)):
                named = self.named(dict(zip(columns, values)))
                if self.feasible.possible(named):
                    self.targets.add((columns, values))
                else:
                    self.infeasible.append({"tuple": named, "blocked_by": self.feasible.blame(named)})

    def named(self, cells: dict[int, int]) -> dict[str, Any]:
        return {self.order[index].name: self.order[index].values[value] for index, value in cells.items() if value != UNSET}

    def fits(self, row: list[int], cells: dict[int, int]) -> bool:
        if any(row[index] not in (UNSET, value) for index, value in cells.items()):
            return False
        return self.feasible.possible(self.named({**dict(enumerate(row)), **cells}))

    def covered(self, row: list[int], sets: list[tuple[int, ...]]) -> set[Target]:
        return {(columns, tuple(row[index] for index in columns)) for columns in sets if all(row[index] != UNSET for index in columns)}

    def complete(self, row: list[int], usage: list[Counter[int]]) -> None:
        for index, value in enumerate(row):
            if value == UNSET:
                choices = sorted(range(len(self.order[index].values)), key=lambda choice: (usage[index][choice], choice))
                row[index] = next(choice for choice in choices if self.fits(row, {index: choice}))
            usage[index][row[index]] += 1

    def attempt(self, rng: random.Random | None) -> list[list[int]]:
        usage: list[Counter[int]] = [Counter() for _ in self.order]
        rows: list[list[int]] = []
        for seed in self.model.seeds:
            row = [position(seed[item.name], item.values) if item.name in seed else UNSET for item in self.order]
            self.complete(row, usage)
            if row not in rows:
                rows.append(row)
        kept = len(rows)
        open_targets = set(self.targets)
        for row in rows:
            open_targets -= self.covered(row, self.sets)

        for index, parameter in enumerate(self.order):
            sets = [columns for columns in self.sets if columns[-1] == index]
            for row in rows[kept:]:  # horizontal growth
                best, gains = 0, []
                for value in range(len(parameter.values)):
                    if not self.fits(row, {index: value}):
                        continue
                    row[index] = value
                    gain = len(self.covered(row, sets) & open_targets)
                    row[index] = UNSET
                    if gain > best:
                        best, gains = gain, [value]
                    elif gain == best and gain:
                        gains.append(value)
                if gains:
                    row[index] = rng.choice(gains) if rng else gains[0]
                    open_targets -= self.covered(row, sets)
            for target in sorted(item for item in open_targets if item[0][-1] == index):  # vertical growth
                if target not in open_targets:
                    continue
                cells = dict(zip(*target))
                row = next((row for row in rows[kept:] if self.fits(row, cells)), None)
                if row is None:
                    row = [UNSET] * len(self.order)
                    rows.append(row)
                for column, value in cells.items():
                    row[column] = value
                open_targets -= self.covered(row, self.sets)

        for row in rows[kept:]:
            self.complete(row, usage)
        return self.prune(rows, kept)

    def prune(self, rows: list[list[int]], kept: int) -> list[list[int]]:
        """Drop the rows that the others make useless, never a seed."""
        times = Counter(target for row in rows for target in self.covered(row, self.sets))
        result = rows[:kept]
        for row in reversed(rows[kept:]):
            targets = self.covered(row, self.sets)
            if all(times[target] > 1 for target in targets):
                times.subtract(targets)
            else:
                result.insert(kept, row)
        return result

    def solve(self) -> list[dict[str, Any]]:
        best = self.attempt(None)
        floor = max(math.prod(len(self.order[index].values) for index in columns) for columns in self.sets)
        rng = random.Random(self.model.rng)  # noqa: S311 - tie-breaks, not security
        if len(self.targets) <= RESTART_TUPLE_CAP:
            for _ in range(RESTARTS):
                if len(best) <= floor and not self.infeasible:
                    break
                other = self.attempt(rng)
                if len(other) < len(best):
                    best = other
        names = [parameter.name for parameter in self.model.parameters]
        found = [self.named(dict(enumerate(row))) for row in best]
        return [{name: row[name] for name in names} for row in found]


def negative_rows(model: Model, positive: list[dict[str, Any]], strength: int) -> tuple[list[dict[str, Any]], list[str]]:
    """One invalid value per row, on a valid row where the field can be reached."""
    rows: list[dict[str, Any]] = []
    notes: list[str] = []
    turn = 0
    for parameter in model.parameters:
        linked = [constraint for constraint in model.constraints if parameter.name in constraint.uses]
        for value in parameter.negatives:
            backdrops = []
            for row in positive:
                changed = {**row, parameter.name: value}
                try:
                    reachable = all(evaluate(constraint, changed) is not False for constraint in linked)
                except ModelError:  # an invalid value that cannot be ordered says nothing
                    reachable = True
                if reachable:
                    backdrops.append(changed)
            if not backdrops:
                notes.append(f"{parameter.name}={show(value)}: every valid row contradicts a constraint on {parameter.name}, check that the field is reachable")
                backdrops = [{**row, parameter.name: value} for row in positive]
            chosen = [backdrops[turn % len(backdrops)]]
            turn += 1
            if strength == 2:
                chosen = []
                wanted = {(other.name, key(item)) for other in model.parameters if other is not parameter for item in other.values}
                while True:
                    best = max(backdrops, key=lambda row: len(wanted & {(name, key(item)) for name, item in row.items()}))
                    gain = wanted & {(name, key(item)) for name, item in best.items()}
                    if not gain:
                        break
                    chosen.append(best)
                    wanted -= gain
                if wanted:
                    missing = ", ".join(sorted(f"{name}={text}" for name, (_, text) in wanted))
                    notes.append(f"{parameter.name}={show(value)}: never paired with {missing}")
            rows += [{"negative_parameter": parameter.name, "negative_value": value, "canonical_row": row} for row in chosen]
    return rows, notes


# --- Proof ------------------------------------------------------------------


def valid_count(model: Model) -> int | None:
    names = sorted({name for constraint in model.constraints for name in constraint.uses})
    if math.prod(len(model.values(name)) for name in names) > EXACT_COUNT_CAP:
        return None
    free = math.prod(len(item.values) for item in model.parameters if item.name not in names)
    rows = (dict(zip(names, values)) for values in itertools.product(*(model.values(name) for name in names)))
    return free * sum(all(evaluate(constraint, row) for constraint in model.constraints) for row in rows)


def verify_covering_array(model: Model, positive: list[dict[str, Any]], negative: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    """Recount everything from the model and the rows. Shares no result with the solver."""
    checker = Feasibility(model)
    frozen = [{name: key(value) for name, value in row.items()} for row in positive]
    violations = []
    foreign = []
    for number, row in enumerate(positive, 1):
        violations += [f"row {number} breaks {item.id}" for item in model.constraints if evaluate(item, row) is not True]
        foreign += [
            f"row {number}: {item.name}={show(row[item.name])}"
            for item in model.parameters
            if position(row[item.name], item.values) == UNSET
        ]

    needed = covered = impossible = 0
    uncovered = []
    seen = set()
    for members, strength in model.groups:
        for names in itertools.combinations(sorted(members), strength):
            if names in seen:
                continue
            seen.add(names)
            present = {tuple(row[name] for name in names) for row in frozen}
            for values in itertools.product(*(model.values(name) for name in names)):
                wanted = dict(zip(names, values))
                if tuple(key(value) for value in values) in present:
                    needed += 1
                    covered += 1
                elif checker.possible(wanted):
                    needed += 1
                    uncovered.append(wanted)
                else:
                    impossible += 1

    seeds = all(any(all(row[name] == key(value) for name, value in seed.items()) for row in frozen) for seed in model.seeds)
    isolation = not foreign
    if negative is not None:
        found = set()
        for item in negative:
            row = item["canonical_row"]
            bad = [parameter.name for parameter in model.parameters if position(row[parameter.name], parameter.values) == UNSET]
            isolation = isolation and bad == [item["negative_parameter"]]
            found |= {(name, key(row[name])) for name in bad}
        isolation = isolation and found == {(item.name, key(value)) for item in model.parameters for value in item.negatives}

    raw = math.prod(len(item.values) for item in model.parameters)
    valid = valid_count(model)
    return {
        "ok": not violations and not uncovered and seeds and isolation,
        "all_constraints_satisfied": not violations,
        "constraint_violations": violations,
        "feasible_tuple_coverage": round(100 * covered / needed, 2) if needed else 100.0,
        "uncovered_feasible_tuples": uncovered,
        "seeds_preserved": seeds,
        "negative_isolation": isolation,
        "invalid_values": foreign,
        "reduction_metrics": {
            "raw_cartesian_size": raw,
            "valid_cartesian_size": valid,
            "positive_row_count": len(positive),
            "negative_row_count": len(negative or []),
            "infeasible_tuple_count": impossible,
            "reduction_pct": round(100 * (1 - len(positive) / valid), 1) if valid else None,
        },
    }


def generate(model: Model, negative_strength: int = 1) -> dict[str, Any]:
    solver = Solver(model)
    positive = solver.solve()
    negative, notes = negative_rows(model, positive, negative_strength)
    turns: Counter[tuple[str, tuple[str, str]]] = Counter()

    def display(row: dict[str, Any]) -> dict[str, Any]:
        shown = {}
        for item in model.parameters:
            value = row[item.name]
            labels = next(([value, *others] for primary, others in item.aliases if same(primary, value)), [value])
            shown[item.name] = labels[turns[item.name, key(value)] % len(labels)]
            turns[item.name, key(value)] += 1
        return shown

    return {
        "meta": {
            "name": model.name,
            "strength": model.strength,
            "sub_models": [{"parameters": list(names), "strength": strength} for names, strength in model.groups[1:]],
            "seed_rng": model.rng,
            "negative_strength": negative_strength,
            "constraints": [{"id": item.id, "expr": item.expr, "rationale": item.rationale} for item in model.constraints],
            "warnings": model.warnings + notes,
        },
        "verification": verify_covering_array(model, positive, negative),
        "infeasible_tuples": solver.infeasible,
        "positive_cases": [
            {"id": f"PW-{number:02}", "canonical_row": row, "display_row": display(row)} for number, row in enumerate(positive, 1)
        ],
        "negative_cases": [
            {"id": f"PW-NEG-{number:02}", **item, "display_row": display(item["canonical_row"])} for number, item in enumerate(negative, 1)
        ],
    }


# --- Output -----------------------------------------------------------------


def table(header: list[str], rows: list[list[str]]) -> list[str]:
    clean = [[cell.replace("|", "\\|").replace("\n", " ") for cell in row] for row in rows]
    return [f"| {' | '.join(row)} |" for row in [header, ["---"] * len(header), *clean]]


def to_markdown(model: Model, result: dict[str, Any]) -> str:
    proof, meta = result["verification"], result["meta"]
    size = proof["reduction_metrics"]
    names = [item.name for item in model.parameters]
    strengths = [f"t={model.strength}"] + [f"{{{', '.join(item['parameters'])}}} @ {item['strength']}" for item in meta["sub_models"]]
    valid = "not counted" if size["valid_cartesian_size"] is None else size["valid_cartesian_size"]
    lines = [
        f"# Combinatorial dataset: {model.name}",
        "",
        f"- **Proof: {'holds' if proof['ok'] else 'FAILS'}**. {proof['feasible_tuple_coverage']}% of the feasible tuples covered, "
        f"{len(proof['constraint_violations'])} constraint violations, seeds kept: {'yes' if proof['seeds_preserved'] else 'NO'}.",
        f"- **Size**: {size['positive_row_count']} valid rows out of {valid} valid combinations, and {size['negative_row_count']} negative rows.",
        f"- **Strength**: {'; '.join(strengths)}. Faults that need more values together than that are not guaranteed to be found.",
        *[f"- **Warning**: {text}" for text in meta["warnings"]],
        "",
        "## Valid rows",
        "",
        *table(
            ["Id", *names, "Expected outcome"],
            [[item["id"], *(show(item["display_row"][name]) for name in names), "TO FILL"] for item in result["positive_cases"]],
        ),
    ]
    if result["negative_cases"]:
        lines += ["", "## Negative rows, one invalid value each", ""]
        lines += table(
            ["Id", *names, "Expected outcome"],
            [
                [
                    item["id"],
                    *(f"**{show(item['display_row'][name])}**" if name == item["negative_parameter"] else show(item["display_row"][name]) for name in names),
                    "TO FILL",
                ]
                for item in result["negative_cases"]
            ],
        )
    if result["infeasible_tuples"]:
        lines += ["", "## Impossible combinations: confirm that they really are", ""]
        lines += table(
            ["Combination", "Blocked by"],
            [
                [", ".join(f"{name}={show(value)}" for name, value in item["tuple"].items()), ", ".join(item["blocked_by"])]
                for item in result["infeasible_tuples"]
            ],
        )
    return "\n".join(lines) + "\n"


def to_python(model: Model, result: dict[str, Any]) -> str:
    words = re.findall(r"[A-Za-z0-9]+", model.name) or ["dataset"]
    camel = "".join(word[0].upper() + word[1:] for word in words)
    camel = camel if camel[0].isalpha() else f"Data{camel}"
    upper = "_".join(words).upper()
    upper = upper if upper[0].isalpha() else f"DATA_{upper}"

    def annotation(item: Parameter) -> str:
        labels = [label for _, others in item.aliases for label in others]
        return " | ".join(sorted({type(value).__name__ for value in [*item.values, *item.negatives, *labels]}))

    def rows(cases: list[dict[str, Any]]) -> list[str]:
        out = []
        for item in cases:
            out += [f"    {camel}Case(", f"        case_id={json.dumps(item['id'])},"]
            for name, value in item["display_row"].items():
                text = json.dumps(value, ensure_ascii=False) if isinstance(value, str) else repr(value)
                mark = "  # invalid" if name == item.get("negative_parameter") else ""
                out.append(f"        {name}={text},{mark}")
            out.append("    ),")
        return out

    size = result["verification"]["reduction_metrics"]
    summary = ", ".join(f"{item.name}={{case.{item.name}}}" for item in model.parameters)
    return "\n".join(
        [
            f'"""Generated from the input model {json.dumps(model.name)[1:-1]}: strength {model.strength}, {size["positive_row_count"]} valid rows.',
            "",
            "Before use: replace the texts by the constants of src/constants/, and add the",
            "expected outcome of each row, approved by a human.",
            '"""',
            "",
            "from __future__ import annotations",
            "",
            "from dataclasses import dataclass",
            "from typing import TYPE_CHECKING",
            "",
            "if TYPE_CHECKING:",
            "    from collections.abc import Sequence",
            "",
            "",
            "@dataclass(frozen=True)",
            f"class {camel}Case:",
            f'    """One row of the {json.dumps(model.name)[1:-1]} dataset."""',
            "",
            "    case_id: str",
            *[f"    {item.name}: {annotation(item)}" for item in model.parameters],
            "",
            "",
            f"def _test_name(case: {camel}Case) -> str:",
            '    """Build a stable name, without the slashes that Ocarina refuses."""',
            f'    name = f"{{case.case_id}} - {summary}"',
            '    return name.replace("/", "-").replace("\\\\", "-")',
            "",
            "",
            f"POSITIVE_{upper}_CASES: Sequence[{camel}Case] = (",
            *rows(result["positive_cases"]),
            ")",
            "",
            f"NEGATIVE_{upper}_CASES: Sequence[{camel}Case] = (",
            *rows(result["negative_cases"]),
            ")",
            "",
        ]
    )


def to_pict(model: Model) -> str:
    def cell(value: Any) -> str:
        text = show(value)
        if re.search(r'[,|~"\n]', text):
            raise ModelError(f"PICT cannot hold the value {text!r}")
        return text

    def literal(value: Any) -> str:
        return show(value) if key(value)[0] == "number" else f'"{cell(value)}"'

    def constant(node: ast.expr) -> Any:
        if isinstance(node, ast.Name):
            return LITERALS[node.id]
        return -node.operand.value if isinstance(node, ast.UnaryOp) else node.value  # type: ignore[attr-defined]

    def is_parameter(node: ast.expr) -> bool:
        return isinstance(node, ast.Name) and node.id not in LITERALS

    signs = {ast.Eq: "=", ast.NotEq: "<>", ast.Lt: "<", ast.LtE: "<=", ast.Gt: ">", ast.GtE: ">="}
    mirror = {"<": ">", "<=": ">=", ">": "<", ">=": "<="}

    def write(node: ast.expr) -> str:
        if isinstance(node, ast.BoolOp):
            return "(" + (" AND " if isinstance(node.op, ast.And) else " OR ").join(write(value) for value in node.values) + ")"
        if isinstance(node, ast.UnaryOp):
            return f"(NOT {write(node.operand)})"
        if isinstance(node, ast.Call):
            first, second = write(node.args[0]), write(node.args[1])
            if node.func.id == "implies":  # type: ignore[attr-defined]
                return f"((NOT {first}) OR {second})"
            return f"(({first} AND {second}) OR ((NOT {first}) AND (NOT {second})))"
        if isinstance(node, ast.Name):
            return f'([{node.id}] = "true")'
        parts = []
        left = node.left  # type: ignore[attr-defined]
        for op, right in zip(node.ops, node.comparators):  # type: ignore[attr-defined]
            if isinstance(op, (ast.In, ast.NotIn)):
                if not is_parameter(left):
                    raise ModelError("PICT needs a parameter before IN")
                listed = ", ".join(literal(constant(item)) for item in right.elts)
                text = f"[{left.id}] IN {{{listed}}}"
                parts.append(text if isinstance(op, ast.In) else f"(NOT {text})")
            else:
                sign, one, two = signs[type(op)], left, right
                if not is_parameter(one):
                    sign, one, two = mirror.get(sign, sign), right, left
                if not is_parameter(one):
                    raise ModelError("PICT needs a parameter in each comparison")
                parts.append(f"[{one.id}] {sign} " + (f"[{two.id}]" if is_parameter(two) else literal(constant(two))))
            left = right
        return "(" + " AND ".join(parts) + ")"

    lines = []
    for item in model.parameters:
        cells = []
        for value in item.values:
            others = next((others for primary, others in item.aliases if same(primary, value)), [])
            cells.append(" | ".join(cell(label) for label in [value, *others]))
        lines.append(f"{item.name}: {', '.join(cells + [f'~{cell(value)}' for value in item.negatives])}")
    lines += ["", *[f"{{ {', '.join(names)} }} @ {strength}" for names, strength in model.groups[1:]], ""]
    for constraint in model.constraints:
        tree = constraint.tree
        if isinstance(tree, ast.Call) and tree.func.id == "implies":  # type: ignore[attr-defined]
            lines.append(f"IF {write(tree.args[0])} THEN {write(tree.args[1])};")
        else:
            lines.append(f"{write(tree)};")
    return f"# Run with: pict {model.name}.txt /o:{model.strength}\n" + "\n".join(lines) + "\n"


def read_rows(model: Model, raw: Any) -> tuple[list[dict[str, Any]], list[dict[str, Any]] | None]:
    def plain(item: Any) -> dict[str, Any]:
        row = item.get("canonical_row", item) if isinstance(item, dict) else None
        if not isinstance(row, dict) or set(row) != {parameter.name for parameter in model.parameters}:
            raise ModelError(f"this row does not have exactly the parameters of the model: {item!r}")
        return row

    if isinstance(raw, list):
        return [plain(item) for item in raw], None
    if not isinstance(raw, dict) or "positive_cases" not in raw:
        raise ModelError("the rows must be a list, or an object with positive_cases")
    negative = raw.get("negative_cases")
    for item in negative or []:
        if "negative_parameter" not in item:
            raise ModelError("a negative row must have negative_parameter and canonical_row")
    return (
        [plain(item) for item in raw["positive_cases"]],
        None if negative is None else [{**item, "canonical_row": plain(item)} for item in negative],
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Compute a t-way covering array and prove it.")
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--format", choices=["markdown", "json", "python", "pict"], default="markdown")
    parser.add_argument("--seed", type=int)
    parser.add_argument("--negative-strength", type=int, choices=[1, 2], default=1)
    parser.add_argument("--verify-only", type=Path, metavar="ROWS")
    args = parser.parse_args(argv)
    try:
        model = load(json.loads(args.input.read_text(encoding="utf-8")), args.seed)
        if args.verify_only:
            proof = verify_covering_array(model, *read_rows(model, json.loads(args.verify_only.read_text(encoding="utf-8"))))
            print(json.dumps(proof, indent=2, ensure_ascii=False))
            return 0 if proof["ok"] else 1
        if args.format == "pict":
            print(to_pict(model), end="")
            return 0
        result = generate(model, args.negative_strength)
        if args.format == "json":
            print(json.dumps(result, indent=2, ensure_ascii=False))
        else:
            print(to_markdown(model, result) if args.format == "markdown" else to_python(model, result), end="")
    except (ModelError, OSError, json.JSONDecodeError) as error:
        print(f"{type(error).__name__}: {error}", file=sys.stderr)
        return 2
    if not result["verification"]["ok"]:
        print("the proof fails: do not use these rows", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
