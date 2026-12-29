#!/usr/bin/env python3
"""List the runs of an Ocarina suite, and tie logs, screenshots and reports together. Reads only.

    python latest_run.py --root <suite>              the latest run, test by test
    python latest_run.py --root <suite> --failed     only what failed
    python latest_run.py --root <suite> --runs       every run, newest first
    python latest_run.py --root <suite> --run 1      the run before the latest
    python latest_run.py --root <suite> --shot FAIL_925591cf_1.png   the run and the test of one screenshot
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

DATE = re.compile(r"\[UTC_DATE::([^\]]+)\]")
SHOT = re.compile(r"Screenshot: (.+?)\s*$", re.MULTILINE)
OUTPUT = re.compile(r"Output: (.+?)\s*$", re.MULTILINE)


class Run:
    """One log folder. The first is .ocarina_logs, the next ones are .ocarina_logs_<random>."""

    def __init__(self, folder: Path, project: Path) -> None:
        self.folder, self.project = folder, project
        self.tests: list[dict] = []
        self.reports: list[Path] = []
        dates: list[datetime] = []
        for path in sorted(folder.rglob("*.log")):
            text = path.read_text(encoding="utf-8", errors="replace")
            found = [datetime.fromisoformat(date) for date in DATE.findall(text)]
            dates += found
            if path.parent == folder:  # the log of a report plugin
                self.reports += [self.here(output) for output in OUTPUT.findall(text)]
                continue
            self.tests.append({
                "test": path.stem,
                "where": path.parent.relative_to(folder).as_posix(),
                "status": "fail?" if "🛑" in text or "\nTraceback " in text else "pass?",
                "ended": max(found, default=None),
                "log": path,
                "shots": [Path(shot).name for shot in SHOT.findall(text)],
            })
        # The dates inside the logs survive a copy or a download, the dates of the files do not.
        self.dated = bool(dates)
        self.ended = max(dates) if dates else datetime.fromtimestamp(max(p.stat().st_mtime for p in [folder, *folder.rglob("*")]), timezone.utc)
        self.read_results()

    def here(self, output: str) -> Path:
        path = Path(output)
        return path if path.is_absolute() else self.project / path

    def read_results(self) -> None:
        """The JSON result knows the final status. A log alone also shows the attempts that a retry saved."""
        results = {}
        for path in self.reports:
            if path.suffix == ".json" and path.is_file():
                try:
                    content = json.loads(path.read_text(encoding="utf-8"))
                except ValueError:
                    print(f"NOT READ  {path}: not a JSON result", file=sys.stderr)
                    continue
                for campaign, suites in content.items():
                    for suite, tests in suites.items():
                        for name, result in tests.items():
                            results[campaign, suite, name] = result[0]["status"]
        for test in self.tests:
            status = results.get((*test["where"].split("/")[-2:], test["test"]))
            if status:
                test["status"] = {"success": "pass"}.get(status, status)


def runs(project: Path) -> list[Run]:
    folders = [path for path in project.glob(".ocarina_logs*") if path.is_dir()]
    return sorted((Run(folder, project) for folder in folders), key=lambda run: run.ended, reverse=True)


def show(run: Run, project: Path, failed: bool) -> None:
    print(f"Run: {run.folder}, ended {run.ended:%Y-%m-%d %H:%M:%S} UTC{'' if run.dated else ' (from the file dates)'}")
    for path in run.reports:
        print(f"Report: {path}{'' if path.exists() else ' (missing)'}")
    if not run.reports:
        print("Report: none is named in the logs")
    tests = sorted(run.tests, key=lambda test: (test["status"].startswith("pass"), test["where"], test["test"]))
    for test in tests:
        if failed and test["status"].startswith("pass"):
            continue
        print(f"\n{test['status'].upper()}  {test['where']} / {test['test']}\n  log: {test['log']}")
        for shot in test["shots"]:
            path = project / ".screenshots" / shot
            print(f"  shot: {path}{'' if path.exists() else ' (not in .screenshots)'}")
    if any(test["status"].endswith("?") for test in tests):
        print("\n? = from the log only: no JSON result. A FAIL? may be an attempt that a retry saved.")
    named = {shot for test in run.tests for shot in test["shots"]}
    heap = sum(path.name not in named for path in (project / ".screenshots").glob("*.png"))
    if heap:
        print(f"\n{heap} other screenshots in .screenshots do not belong to this run.")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Tie the logs, screenshots and reports of a run together.")
    parser.add_argument("--root", type=Path, default=Path(), help="the folder where the suite was started")
    parser.add_argument("--run", type=int, default=0, help="0 is the latest run, 1 the one before")
    parser.add_argument("--runs", action="store_true", help="list the runs")
    parser.add_argument("--failed", action="store_true", help="only the tests that failed")
    parser.add_argument("--shot", help="find the test of this screenshot")
    args = parser.parse_args(argv)
    project = args.root.resolve()
    found = runs(project)
    if not found or not 0 <= args.run < len(found):
        print(f"no such run in {project}: {len(found)} log folders", file=sys.stderr)
        return 2
    if args.shot:
        for number, run in enumerate(found):
            for test in run.tests:
                if Path(args.shot).name in test["shots"]:
                    print(f"run {number} ({run.folder.name}): {test['status'].upper()}  {test['where']} / {test['test']}\n  log: {test['log']}")
                    return 0
        print("no log names this screenshot", file=sys.stderr)
        return 1
    if args.runs:
        for number, run in enumerate(found):
            print(f"{number}  {run.ended:%Y-%m-%d %H:%M:%S} UTC  {len(run.tests)} tests  {run.folder}")
        return 0
    show(found[args.run], project, args.failed)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
