#!/usr/bin/env python3
"""Refuse some actions of a coding agent, before they run. A PreToolUse hook. Standard library only.

    python3 agent_guard.py --block verify push ci

It reads the tool call as JSON on its input. Exit code 2 refuses it, 0 lets the usual permissions decide.
It stops habits and accidents, not somebody who wants to get round it: see references/guardrail-hooks.md.

To open a group for one session, a person starts the agent with it:  OCARINA_GUARD_ALLOW=push claude
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys

GROUPS = {
    "verify": "git options that skip the hooks or the signature. Correct what the hook reports",
    "reviews": "comments, reviews, merges and edits on GitHub. Prepare the text, a person sends it",
    "create": "new pull requests, issues and releases. Prepare the text, a person sends it",
    "api": "`gh api` calls that write. Reading is allowed",
    "push": "pushes to a protected branch, forced pushes and deletions. Push a branch of yours",
    "ci": "changes of the CI and governance files. Show the change, a person applies it",
    "run": "runs of the suite against the SUT. Present the dataset first, a person starts the run",
}
CI_FILES = re.compile(r"(^|/)(\.github/(workflows|actions)/|\.github/CODEOWNERS$|CODEOWNERS$|\.gitlab-ci\.yml$|\.circleci/|azure-pipelines\.yml$|Jenkinsfile$)")
OWN_FILES = re.compile(r"(^|/)(\.claude/(settings[^/]*\.json$|hooks/)|agent_guard\.py$)")
PROTECTED = re.compile(r"(main|master|production|release(/.*|[-_]?v?\d.*)?)")
SEPARATORS = {";", "&", "|", "(", ")", "\n"}
KEYWORDS = {"then", "do", "else", "elif", "if", "while", "until", "!", "{"}
WRAPPERS = {"sudo", "env", "command", "exec", "time", "timeout", "nohup", "nice", "xargs", "stdbuf", "caffeinate"}
WRAPPER_VALUES = {"-u", "-g", "-n", "-I", "-L", "-P", "-s", "-k", "-C", "--user", "--group", "--signal", "--unset", "--adjustment"}
SHELLS = {"sh", "bash", "zsh", "dash"}
ASSIGNMENT = re.compile(r"\w+=.*", re.DOTALL)


def split(text: str) -> tuple[list[list[str]], list[str]]:
    """The simple commands of a shell text, and the texts of its $(...) and `...`. A quoted text stays one word."""
    commands: list[list[str]] = [[]]
    inner: list[str] = []
    word: str | None = None
    ends: list[str] = []  # heredocs whose text starts on the next line
    index = 0

    def close() -> None:
        nonlocal word
        if word is not None:
            commands[-1].append(word)
            word = None

    def substitution(start: int) -> int:
        """Keep the text of $( from `start`, and return the place after its closing parenthesis."""
        depth, place = 1, start
        while place < len(text) and depth:
            depth += {"(": 1, ")": -1}.get(text[place], 0)
            place += 1
        inner.append(text[start : place - 1])
        return place

    while index < len(text):
        char = text[index]
        if char == "\\":
            if text[index + 1 : index + 2] != "\n":
                word = (word or "") + text[index + 1 : index + 2]
            index += 2
        elif char == "'":
            end = text.find("'", index + 1)
            end = len(text) if end < 0 else end
            word = (word or "") + text[index + 1 : end]
            index = end + 1
        elif char == '"':
            word, index = word or "", index + 1
            while index < len(text) and text[index] != '"':
                if text.startswith("$(", index):
                    index = substitution(index + 2)
                    word += "$()"
                    continue
                if text[index] == "`":
                    end = text.find("`", index + 1)
                    end = len(text) if end < 0 else end
                    inner.append(text[index + 1 : end])
                    index = end + 1
                    continue
                if text[index] == "\\":
                    index += 1
                word += text[index : index + 1]
                index += 1
            index += 1
        elif text.startswith("$(", index):
            index = substitution(index + 2)
            word = (word or "") + "$()"
        elif char == "`":
            end = text.find("`", index + 1)
            end = len(text) if end < 0 else end
            inner.append(text[index + 1 : end])
            index = end + 1
        elif char == "#" and word is None:
            end = text.find("\n", index)
            index = len(text) if end < 0 else end
        elif match := re.match(r"<<-?\s*(['\"]?)([\w.-]+)\1", text[index:]):
            close()
            ends.append(match[2])
            index += match.end()
        elif char == ">":
            if word is not None and not word.isdigit():
                close()
            word = None
            index += re.match(r">+[|&]?", text[index:]).end()
            commands[-1].append(">")
        elif char in SEPARATORS:
            close()
            commands.append([])
            index += 1
            while char == "\n" and ends:  # the text of a heredoc is not a command
                end = re.search(rf"^\s*{re.escape(ends.pop(0))}\s*$", text[index:], re.MULTILINE)
                index = index + end.end() if end else len(text)
        elif char.isspace():
            close()
            index += 1
        else:
            word = (word or "") + char
            index += 1
    close()
    return [command for command in commands if command], inner


def options(words: list[str], valued: str = "", long_valued: tuple[str, ...] = ()) -> tuple[list[str], list[str]]:
    """Options (short ones one by one, as -a) and the other words. The value of an option is dropped."""
    found, rest, index = [], [], 0
    while index < len(words):
        word = words[index]
        if word == "--":
            rest += words[index + 1 :]
            break
        if word.startswith("--"):
            found.append(word)
            index += word in long_valued
        elif word.startswith("-") and len(word) > 1:
            for place, letter in enumerate(word[1:], 1):
                found.append(f"-{letter}")
                if letter in valued:
                    index += place == len(word) - 1  # the value is the next word
                    break
        else:
            rest.append(word)
        index += 1
    return found, rest


def git(words: list[str], cwd: str) -> set[str]:
    refused, index = set(), 0
    while index < len(words) and words[index].startswith("-"):
        if words[index] in ("-c", "--config-env") and "hookspath" in " ".join(words[index + 1 : index + 2]).lower():
            refused.add("verify")
        if words[index] == "-C":
            cwd = os.path.join(cwd, *words[index + 1 : index + 2])
        index += 2 if words[index] in ("-c", "-C", "--git-dir", "--work-tree", "--namespace", "--config-env") else 1
    action, words = (words[index], words[index + 1 :]) if index < len(words) else ("", [])
    if action == "commit":
        found, _ = options(words, "mFCctSu", ("--message", "--file", "--author", "--date", "--template", "--fixup", "--squash", "--trailer", "--cleanup"))
        if "-n" in found:
            refused.add("verify")
    elif action == "push":
        found, rest = options(words, "o", ("--push-option", "--repo", "--receive-pack", "--exec"))
        targets = rest[1:] or ["HEAD"]
        for target in targets:
            name = target.split(":")[-1].removeprefix("+").removeprefix("refs/heads/")
            if name in ("HEAD", "@"):
                shown = subprocess.run(["git", "-C", cwd, "branch", "--show-current"], capture_output=True, text=True, check=False)
                name = shown.stdout.strip()
            if PROTECTED.fullmatch(name) or target.startswith(("+", ":")):
                refused.add("push")
        if {"-f", "-d"} & set(found) or any(option.startswith(("--force", "--mirror", "--delete", "--all", "--branches", "--prune")) for option in found):
            refused.add("push")
    else:
        found, _ = options(words)
    # git accepts the start of a long option: --no-veri
    if any(re.match(r"--no-(v(e(r(i(f(y)?)?)?)?)?|g(p(g(-s(i(g(n)?)?)?)?)?)?)$", option) for option in found):
        refused.add("verify")
    return refused


def gh(words: list[str]) -> set[str]:
    found, rest = options(words, "RXfFHqtp", ("--repo", "--method", "--field", "--raw-field", "--header", "--input", "--jq", "--template", "--hostname", "--preview", "--cache"))
    if rest[:1] == ["api"]:
        method = re.search(r"(?:^|\s)(?:-X\s*=?|--method[=\s])\s*(\w+)", " ".join(words))
        fields = {"-f", "-F"} & set(found) or any(option.startswith(("--field", "--raw-field", "--input")) for option in found)
        writes = method[1].upper() not in ("GET", "HEAD") if method else bool(fields)
        return {"api"} if writes or any("graphql" in word for word in rest[1:2]) else set()
    action = tuple(rest[:2])
    if action in {("pr", "create"), ("issue", "create"), ("release", "create")}:
        return {"create"}
    writes = {
        "pr": {"review", "comment", "merge", "close", "edit", "ready", "reopen", "lock", "unlock", "update-branch"},
        "issue": {"comment", "close", "edit", "reopen", "delete", "lock", "unlock", "transfer", "pin", "unpin"},
        "release": {"edit", "delete", "delete-asset", "upload"},
    }
    return {"reviews"} if len(action) == 2 and action[1] in writes.get(action[0], ()) else set()


def written(words: list[str]) -> list[str]:
    """The files that a simple command writes, as far as its words tell."""
    files = [after for word, after in zip(words, words[1:]) if word == ">"]
    name, rest = os.path.basename(words[0]), [word for word in words[1:] if not word.startswith("-")]
    in_place = any(re.match(r"-[a-zA-Z]*i|--in-place", word) for word in words[1:])
    if name in ("tee", "rm", "mv", "touch", "truncate") or (name in ("sed", "perl") and in_place):
        files += rest
    elif name in ("cp", "install", "ln"):
        files += rest[-1:]
    elif name == "git" and rest[:1] in (["rm"], ["mv"], ["checkout"], ["restore"]):
        files += rest[1:]
    return files


def unwrap(words: list[str]) -> tuple[list[str], bool]:
    """A command without what comes before it: X=1 sudo -u me timeout 60 git push. True when it skips the hooks."""
    skips, wrapped = False, False
    while words:
        word = words[0]
        if ASSIGNMENT.fullmatch(word):
            skips = skips or bool(re.match(r"(SKIP|HUSKY)=.", word))
        elif os.path.basename(word) in WRAPPERS:
            wrapped = True
        elif wrapped and word in WRAPPER_VALUES:
            words = words[1:]
        elif not (word in KEYWORDS or (wrapped and re.fullmatch(r"-.*|[\d.]+[smhd]?", word))):
            break
        words = words[1:]
    return words, skips


def starts_the_suite(words: list[str], cwd: str) -> bool:
    """python src/main.py, but not python -m mypy src/main.py."""
    if os.path.basename(words[0]) in ("uv", "poetry"):
        if words[1:2] != ["run"]:
            return False
        words = words[2:]
        while words and words[0].startswith("-"):
            words = words[1:]
        if words and words[0].endswith(".py"):
            words = ["python", *words]
    if not words or not re.match(r"python|pypy|py$", os.path.basename(words[0])) or {"-h", "--help"} & set(words):
        return False
    index = 1
    while index < len(words) and words[index].startswith("-"):
        if re.match(r"-[a-zA-Z]*[mc]", words[index]):
            return False
        index += 2 if words[index] in ("-X", "-W") else 1
    script = os.path.normpath(os.path.join(cwd, *words[index : index + 1])).replace("\\", "/")
    return script.endswith("src/main.py")


def shell(text: str, cwd: str, depth: int = 0) -> tuple[set[str], list[str]]:
    """The groups that a shell text touches, and the files that it writes."""
    refused: set[str] = set()
    files: list[str] = []
    commands, inner = split(text)
    for words in commands:
        words, skips = unwrap(words)
        if not words:
            continue
        name = os.path.basename(words[0])
        files += written(words)
        if name == "cd" and len(words) > 1:
            cwd = os.path.join(cwd, os.path.expanduser(words[-1]))
        elif name == "git":
            refused |= git(words[1:], cwd) | ({"verify"} if skips else set())
        elif name == "gh":
            refused |= gh(words[1:])
        elif name in SHELLS or name == "eval":
            script = words[1:] if name == "eval" else words[2:3] if re.match(r"-\w*c", " ".join(words[1:2])) else []
            inner.append(" ".join(script))
        elif starts_the_suite(words, cwd):
            refused.add("run")
    for part in inner if depth < 5 else []:
        more, others = shell(part, cwd, depth + 1)
        refused |= more
        files += others
    return refused, files


def judge(call: dict) -> set[str]:
    given = call.get("tool_input") or call
    refused: set[str] = set()
    files = [str(given[key]) for key in ("file_path", "notebook_path") if given.get(key)]
    if isinstance(given.get("command"), str):
        refused, more = shell(given["command"], call.get("cwd") or ".")
        files += more
    elif not files:
        return set()
    paths = [path.replace("\\", "/") for path in files] if call.get("tool_name") != "Read" else []
    if any(CI_FILES.search(path) for path in paths):
        refused.add("ci")
    if any(OWN_FILES.search(path) for path in paths):
        refused.add("own")
    return refused


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Refuse some actions of a coding agent, before they run.")
    parser.add_argument("--block", nargs="+", choices=sorted(GROUPS), required=True)
    blocked = set(parser.parse_args(argv).block)
    try:
        call = json.load(sys.stdin)
        refused = judge(call)
    except Exception as error:  # a guard that crashes must not let everything through
        print(f"BLOCKED: the guard could not read this action ({type(error).__name__}).", file=sys.stderr)
        return 2
    allowed = set(re.split(r"[\s,]+", os.environ.get("OCARINA_GUARD_ALLOW", "")))
    reasons = [GROUPS[group] for group in sorted(refused & blocked - allowed)]
    if "own" in refused:  # never open: the guard would remove itself
        reasons.append("changes of the guard and of the agent's settings. A person edits them")
    if not reasons:
        return 0
    print("BLOCKED by the project's guard: " + "; ".join(reasons) + ". Do not look for another way: tell the user.", file=sys.stderr)
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
