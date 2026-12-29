#!/usr/bin/env python3
"""Place product risks in the PRISMA matrix, and list what the stakeholders must discuss.

    python prisma.py --input risks.json --format markdown
    python prisma.py --input risks.json --scores scores.csv     # full mode, scores in a sheet

Standard library only. Exit code 2: the input is wrong, nothing was computed.
Impact and likelihood are never multiplied: 5 x 2 and 2 x 5 are not the same risk.
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

DISCLAIMER = "The weighted sums are a rough guideline to separate the quadrants, not exact mathematics."
QUADRANTS = {
    "Q1": "High impact, high likelihood",
    "Q2": "High impact, low likelihood",
    "Q3": "Low impact, high likelihood",
    "Q4": "Low impact, low likelihood",
}
CENTRES = {"Q1": (0.75, 0.75), "Q2": (0.75, 0.25), "Q3": (0.25, 0.75), "Q4": (0.25, 0.25)}
ESCALATIONS = {"missing-risk", "disputed-weight", "disputed-factor"}
MEETING_CAP = 10


class InputError(ValueError):
    """The input cannot be used."""


def quadrant(impact: float, likelihood: float) -> str:
    if impact >= 0.5:
        return "Q1" if likelihood >= 0.5 else "Q2"
    return "Q3" if likelihood >= 0.5 else "Q4"


def issue(kind: str, message: str, item: str | None = None) -> dict[str, Any]:
    return {"kind": kind, "item": item, "message": message}


def number(value: Any, where: str) -> float:
    try:
        result = float(value)
    except (TypeError, ValueError):
        raise InputError(f"{where}: {value!r} is not a number") from None
    if isinstance(value, bool) or not math.isfinite(result):
        raise InputError(f"{where}: {value!r} is not a number")
    return result


def unique(values: list[str], what: str) -> list[str]:
    twice = [value for value, count in Counter(values).items() if count > 1]
    if twice:
        raise InputError(f"{what} given twice: {', '.join(twice)}")
    return values


def full(data: dict[str, Any], items: list[str]) -> tuple[dict[str, dict[str, Any]], list[dict[str, Any]]]:
    scale = sorted(number(value, "scale") for value in data.get("scale", [1, 2, 3, 4, 5]))
    if len(set(scale)) < 2:
        raise InputError("scale: needs at least two values")
    low, high = scale[0], scale[-1]
    # Two thirds of the range, whole: 3 on 1..5, 6 on 0-1-3-5-9, 2 on 1..3.
    threshold = number(data.get("consensus_threshold", math.ceil((high - low) * 2 / 3)), "consensus_threshold")
    share = number(data.get("cluster_share", 0.75), "cluster_share")

    factors = {factor["id"]: factor for factor in data.get("factors", [])}
    unique([factor["id"] for factor in data.get("factors", [])], "factor")
    for name, factor in factors.items():
        if factor.get("axis") not in {"impact", "likelihood"}:
            raise InputError(f"factor {name}: axis must be impact or likelihood")
        if number(factor.get("weight", 1), f"weight of {name}") not in {1, 2, 3}:
            raise InputError(f"factor {name}: weight must be 1, 2 or 3")
    if {factor["axis"] for factor in factors.values()} != {"impact", "likelihood"}:
        raise InputError("needs at least one impact factor and one likelihood factor")

    given: dict[tuple[str, str], dict[str, float]] = defaultdict(dict)  # (item, factor) -> stakeholder -> score
    sheet: dict[tuple[str, str], dict[str, float]] = defaultdict(dict)  # (stakeholder, factor) -> item -> score
    issues = []
    for entry in data.get("scores", []):
        who, item, factor = entry.get("stakeholder"), entry.get("item"), entry.get("factor")
        where = f"score of {who} for {item} / {factor}"
        if not who or item not in items or factor not in factors:
            raise InputError(f"{where}: unknown item or factor, or no stakeholder")
        sheet[who, factor]
        if entry.get("score") in (None, ""):
            continue
        score = number(entry["score"], where)
        if score not in scale:
            raise InputError(f"{where}: {score:g} is not on the scale")
        if who in given[item, factor]:
            raise InputError(f"{where}: given twice")
        given[item, factor][who] = score
        sheet[who, factor][item] = score
        if score in (low, high) and not str(entry.get("assumption") or "").strip():
            issues.append(issue("MISSING_ASSUMPTION", f"{who} gave {factor} the extreme score {score:g} without a reason", item))

    for who, assigned in data.get("assignments", {}).items():
        for factor in assigned:
            if factor not in factors:
                raise InputError(f"assignment of {who}: unknown factor {factor}")
            sheet[who, factor]

    for (who, factor), column in sheet.items():
        issues += [issue("BLANK_SCORE", f"{who} left {factor} blank", item) for item in items if item not in column]
        if len(column) >= 4:
            value, count = Counter(column.values()).most_common(1)[0]
            if count / len(column) >= share:
                issues.append(issue("CLUSTERED", f"{who} gave {value:g} to {count} of {len(column)} items for {factor}: compare the items again"))
            elif max(column.values()) - min(column.values()) < (high - low) / 2:
                issues.append(issue("CLUSTERED", f"{who} used a narrow part of the scale for {factor}: which item is the highest, which is the lowest?"))
    people = {who for who, _ in sheet}
    for factor in factors:
        count = sum(1 for _, name in sheet if name == factor)
        if len(people) > 1 and count < 2:
            issues.append(issue("SINGLE_VOICE", f"{factor} is scored by {count} stakeholder: at least two are needed"))

    placed = {}
    weights = {axis: sum(float(f.get("weight", 1)) for f in factors.values() if f["axis"] == axis) for axis in ("impact", "likelihood")}
    for item in items:
        averages = {factor: sum(given[item, factor].values()) / len(given[item, factor]) for factor in factors if given[item, factor]}
        missing = [factor for factor in factors if factor not in averages]
        if missing:
            issues.append(issue("NOT_PLACED", f"nobody scored {', '.join(missing)}", item))
            continue
        for factor in factors:
            scores = given[item, factor]
            if max(scores.values()) - min(scores.values()) >= threshold:
                views = ", ".join(f"{who} {score:g}" for who, score in sorted(scores.items()))
                issues.append(issue("UNRESOLVED", f"{factor}: {views}", item))
        totals = {
            axis: sum(averages[name] * float(factor.get("weight", 1)) for name, factor in factors.items() if factor["axis"] == axis)
            for axis in ("impact", "likelihood")
        }
        x, y = ((totals[axis] / weights[axis] - low) / (high - low) for axis in ("impact", "likelihood"))
        placed[item] = {"averages": averages, "impact_total": totals["impact"], "likelihood_total": totals["likelihood"], "x": x, "y": y}

    radius = number(data.get("circle_radius", 0.18), "circle_radius")
    for item, place in placed.items():
        place["quadrant"] = quadrant(place["x"], place["y"])
        if math.hypot(place["x"] - 0.5, place["y"] - 0.5) <= radius:
            issues.append(issue("CENTER_ZONE", "close to the centre: a small change moves it to another quadrant", item))
    return placed, issues


def ranking(data: dict[str, Any], items: list[str]) -> tuple[dict[str, dict[str, Any]], list[dict[str, Any]]]:
    cutoff = number(data.get("cutoff", 0.5), "cutoff")
    if not 0 < cutoff < 1:
        raise InputError("cutoff: must be between 0 and 1")
    places: dict[str, dict[str, Any]] = {item: {} for item in items}
    top = min(len(items) - 1, max(1, math.floor(len(items) * cutoff + 0.5))) if len(items) > 1 else 1
    for field, axis in (("impact_rank", "x"), ("likelihood_rank", "y")):
        order = unique(data.get(field, []), f"{field}: item")
        if set(order) != set(items):
            raise InputError(f"{field}: must rank every item once; differs on {', '.join(sorted(set(order) ^ set(items)))}")
        for index, item in enumerate(order):
            if index < top:
                places[item][axis] = 1 - 0.5 * (index + 0.5) / top
            else:
                places[item][axis] = 0.5 * (1 - (index - top + 0.5) / (len(items) - top))
            places[item][field] = index + 1
    for place in places.values():
        place["quadrant"] = quadrant(place["x"], place["y"])
    return places, []


def placement(data: dict[str, Any], items: list[str]) -> tuple[dict[str, dict[str, Any]], list[dict[str, Any]]]:
    votes: dict[str, dict[str, str]] = {item: {} for item in items}
    issues = []
    for entry in data.get("placements", []):
        who, item, where = entry.get("stakeholder"), entry.get("item"), entry.get("quadrant")
        if not who or item not in votes or where not in QUADRANTS:
            raise InputError(f"placement {entry!r}: unknown item or quadrant, or no stakeholder")
        if who in votes[item]:
            raise InputError(f"{who} placed {item} twice")
        votes[item][who] = where
        if not str(entry.get("rationale") or "").strip():
            issues.append(issue("MISSING_ASSUMPTION", f"{who} chose {where} without a reason", item))

    people = {who for given in votes.values() for who in given}
    placed: dict[str, dict[str, Any]] = {}
    for item, given in votes.items():
        issues += [issue("BLANK_SCORE", f"{who} did not place it", item) for who in sorted(people - given.keys())]
        ranked = Counter(given.values()).most_common()
        if len(ranked) > 1:
            issues.append(issue("UNRESOLVED", ", ".join(f"{who} {where}" for who, where in sorted(given.items())), item))
        if not ranked or ranked[0][1] * 2 <= len(given):
            issues.append(issue("NOT_PLACED", "no majority: decide together", item))
            continue
        x, y = CENTRES[ranked[0][0]]
        placed[item] = {"x": x, "y": y, "quadrant": ranked[0][0], "votes": given}
    for where in QUADRANTS:  # spread the points that would hide each other
        together = [place for place in placed.values() if place["quadrant"] == where]
        for index, place in enumerate(together):
            place["y"] += 0.36 * ((index + 0.5) / len(together) - 0.5)
    return placed, issues


MODES = {"full": full, "ultra-light-rank": ranking, "ultra-light-quadrant": placement}


def analyse(data: Any) -> dict[str, Any]:
    if not isinstance(data, dict) or data.get("mode") not in MODES:
        raise InputError(f"mode: must be one of {', '.join(MODES)}")
    names = {}
    for entry in data.get("items", []):
        id_, name = entry.get("id"), entry.get("name")
        if not id_ or not name:
            raise InputError(f"item {entry!r}: needs an id and a name that says the failure and its business impact")
        names[id_] = name
    unique([entry["id"] for entry in data["items"]] if data.get("items") else [], "item")
    if not names:
        raise InputError("items: the list is empty")

    placed, issues = MODES[data["mode"]](data, list(names))
    for entry in data.get("escalations", []):
        if entry.get("kind") not in ESCALATIONS or not entry.get("text"):
            raise InputError(f"escalation {entry!r}: kind must be one of {', '.join(sorted(ESCALATIONS))}, with a text")
        issues.append(issue(entry["kind"].upper().replace("-", "_"), entry["text"], entry.get("item")))

    def rank(item: str) -> tuple[Any, ...]:
        place = placed[item]
        return (place["quadrant"], -round(math.hypot(place["x"], place["y"]), 9), -place["x"], item)

    order = {item: index for index, item in enumerate(sorted(placed, key=rank))}
    # First what cannot be placed, then the most critical items, then what concerns no item.
    issues.sort(key=lambda entry: (len(order) + 1 if entry["item"] is None else order.get(entry["item"], -1), entry["kind"]))
    warnings = [DISCLAIMER] if data["mode"] == "full" else []
    if len(names) > 35:
        warnings.append(f"{len(names)} risk items: group them, 30 to 35 is the most that people compare well")
    if len(issues) > MEETING_CAP:
        warnings.append(f"{len(issues)} points to discuss, too many for one meeting: settle the last ones beforehand")
    return {
        "mode": data["mode"],
        "risks": [{"id": item, "name": names[item], "priority": index + 1, **placed[item]} for item, index in order.items()],
        "issues": issues,
        "warnings": warnings,
    }


def to_markdown(result: dict[str, Any]) -> str:
    def cell(text: str) -> str:
        return str(text).replace("|", "\\|").replace("\n", " ")

    # Mermaid numbers its quadrants from the top right, anticlockwise: its 2 is our Q3.
    lines = [
        "# Product risk matrix",
        "",
        "```mermaid",
        "quadrantChart",
        "    title Product risks",
        "    x-axis Low impact --> High impact",
        "    y-axis Low likelihood --> High likelihood",
        "    quadrant-1 Q1",
        "    quadrant-2 Q3",
        "    quadrant-3 Q4",
        "    quadrant-4 Q2",
    ]
    for risk in result["risks"]:
        x, y = (min(0.98, max(0.02, risk[axis])) for axis in ("x", "y"))
        label = risk["id"].replace('"', "'")
        lines.append(f'    "{label}": [{x:.2f}, {y:.2f}]')
    lines += ["```", "", "## Risks, first priority first", ""]
    totals = result["mode"] == "full"
    lines += ["| Priority | Risk | Quadrant |" + (" Impact | Likelihood |" if totals else ""), "| --- | --- | --- |" + (" --- | --- |" if totals else "")]
    for risk in result["risks"]:
        row = f"| {risk['priority']} | `{cell(risk['id'])}` {cell(risk['name'])} | {risk['quadrant']}: {QUADRANTS[risk['quadrant']]} |"
        lines.append(row + (f" {risk['impact_total']:g} | {risk['likelihood_total']:g} |" if totals else ""))
    lines += ["", "## To discuss", ""]
    lines += [f"- **{entry['kind']}** {'`' + entry['item'] + '`: ' if entry['item'] else ''}{entry['message']}" for entry in result["issues"]] or ["Nothing."]
    lines += ["", *[f"> {text}" for text in result["warnings"]]]
    return "\n".join(lines).rstrip() + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Place product risks in the PRISMA matrix.")
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--scores", type=Path, help="CSV with stakeholder, item, factor, score, assumption")
    parser.add_argument("--format", choices=["markdown", "json"], default="markdown")
    args = parser.parse_args(argv)
    try:
        data = json.loads(args.input.read_text(encoding="utf-8"))
        if args.scores:
            with args.scores.open(encoding="utf-8-sig", newline="") as file:
                data["scores"] = list(csv.DictReader(file))
        result = analyse(data)
    except (InputError, OSError, json.JSONDecodeError) as error:
        print(f"{type(error).__name__}: {error}", file=sys.stderr)
        return 2
    print(json.dumps(result, indent=2, ensure_ascii=False) if args.format == "json" else to_markdown(result), end="\n" if args.format == "json" else "")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
