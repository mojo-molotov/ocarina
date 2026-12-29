import contextlib
import importlib.util
import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

SCRIPT = Path(__file__).resolve().parent.parent / "ai/skills/profile-environment/scripts/agent_guard.py"
spec = importlib.util.spec_from_file_location("agent_guard", SCRIPT)
guard = importlib.util.module_from_spec(spec)
sys.modules["agent_guard"] = guard
spec.loader.exec_module(guard)

REFUSED = {
    "verify": [
        "git commit --no-verify -m x", "git commit --no-veri -m x", "git commit -n -m x", "git commit -nm x", "git commit -anm x",
        "git commit -m x --no-gpg-sign", "git -C repo commit -n", "git add . && git commit -n -m 'a b'", "git push --no-verify origin topic",
        "git -c core.hooksPath=/dev/null commit -m x", "SKIP=mypy git commit -m x", "HUSKY=0 git commit -m x",
        "bash -c 'git commit --no-verify -m x'", "echo $(git commit -n -m x)", 'echo "$(git commit -n -m x)"', "git \\\n  commit \\\n  -n -m x",
        "(git commit -n)", "if true; then git commit -n; fi", "/usr/bin/git commit -n",
    ],
    "reviews": ["gh pr merge 3 --squash", "gh pr comment 3 -b hi", "gh -R o/r pr review 3 --approve", "gh issue close 3", "gh issue comment 3 --body-file x", "gh release edit v1"],
    "create": ["gh pr create --fill", "gh issue create -t x", "gh release create v1"],
    "api": [
        "gh api graphql -f query='{x}'", "gh api -X POST repos/o/r/issues", "gh api -XDELETE repos/o/r", "gh api --method=PATCH repos/o/r",
        "gh api repos/o/r/issues -f title=x", "gh api repos/o/r/issues --input x.json", "gh api repos/o/r/issues --field a=b",
    ],
    "push": [
        "git push origin main", "git push origin HEAD:main", "git push origin topic:refs/heads/master", "git push origin release/2.0", "git push -f origin topic",
        "git push --force-with-lease origin topic", "git push origin +topic", "git push origin :topic", "git push --delete origin topic",
        "git push -d origin topic", "git push --mirror", "git push --all", "git push -u origin main",
        "sudo -u me git push origin main", "env -u X git push origin main", "timeout 60 git push origin main", "xargs -n1 git push origin main",
        "sudo -u me timeout -k 5 60s git push origin main", "git push origin release-2.0", "cd repo && git push origin main",
    ],
    "ci": [
        "echo x > .github/workflows/ci.yml", "echo x >> .github/workflows/ci.yml", "sed -i '' s/a/b/ .github/workflows/ci.yml", "tee .gitlab-ci.yml < x",
        "rm .github/CODEOWNERS", "cp x.yml .github/workflows/ci.yml", "git rm .circleci/config.yml", "git checkout main -- .github/workflows/ci.yml", "git restore .github/workflows/ci.yml",
    ],
    "run": ["python -u src/main.py --workers 3", ".venv/bin/python src/main.py", "uv run python ./src/main.py", "cd src && python main.py", "timeout 900 python -u src/main.py", "uv run src/main.py"],
}
ALLOWED = [
    "git commit -m 'never use --no-verify'", "git commit -mn", "git commit -m n", "git commit -am 'x -n y'", "git commit --amend --no-edit",
    "git commit -F - <<'EOF'\nfix: x\n\ngit push origin main\ngit commit -n\nEOF", "git log -n 5", "git log --oneline -n 3", "git push -n origin topic",
    "git commit --message --no-verify-is-forbidden", "git merge --no-ff topic", "git commit -m \"$(cat <<'EOF'\nit's a text about --no-verify\nEOF\n)\"",
    "gh pr view 3 --comments", "gh pr list", "gh pr checks 3", "gh issue view 3", "gh release list", "gh api repos/o/r/contents/x --jq .content",
    "gh api -X GET search/issues -f q=x", "gh api repos/o/r/issues --paginate",
    "git push origin topic", "git push -u origin feat/main-menu", "git push origin maintenance", "git push --tags origin topic", "git fetch origin main", "git rebase main",
    "cat .github/workflows/ci.yml", "grep -n x .github/workflows/ci.yml > out.txt", "cp .github/workflows/ci.yml /tmp/x.yml", "sed -n 1,5p .github/workflows/ci.yml",
    "git add .github/workflows/ci.yml", "python src/main.py --help", "python -m mypy src/main.py", "python main.py", "git push origin release-notes", "git checkout main", "sudo -u me ls", "cat src/main.py", "ruff check src/ 2>&1 | tail", "echo 'git push origin main'",
    "grep -rn 'gh pr merge' docs  # git push origin main", "",
]


def run(call, *groups, env=None):
    text = call if isinstance(call, str) else json.dumps(call)
    with mock.patch.object(sys, "stdin", io.StringIO(text)), mock.patch.dict(os.environ, env or {}), contextlib.redirect_stderr(io.StringIO()) as err:
        return guard.main(["--block", *(groups or guard.GROUPS)]), err.getvalue()


def bash(command, cwd="."):
    return {"tool_name": "Bash", "tool_input": {"command": command}, "cwd": cwd}


class AgentGuardTest(unittest.TestCase):
    def test_refused_commands(self):
        for group, commands in REFUSED.items():
            for command in commands:
                with self.subTest(command):
                    self.assertEqual(guard.judge(bash(command)), {group})
                    self.assertEqual(run(bash(command), group)[0], 2)

    def test_allowed_commands(self):
        for command in ALLOWED:
            with self.subTest(command):
                self.assertEqual(run(bash(command)), (0, ""))

    def test_only_the_chosen_groups_refuse(self):
        self.assertEqual(run(bash("git push origin main"), "verify")[0], 0)

    def test_a_push_without_a_branch_looks_at_the_current_one(self):
        with tempfile.TemporaryDirectory() as folder:
            subprocess.run(["git", "init", "-q", "-b", "main", folder], check=True)
            for command in ("git push", "git push origin HEAD", "git push origin"):
                self.assertEqual(run(bash(command, folder))[0], 2, command)
            subprocess.run(["git", "-C", folder, "symbolic-ref", "HEAD", "refs/heads/topic"], check=True)
            self.assertEqual(run(bash("git push", folder))[0], 0)

    def test_file_tools(self):
        for path, code in ((".github/workflows/ci.yml", 2), ("C:\\p\\.github\\workflows\\ci.yml", 2), (".github/dependabot.yml", 0), ("src/x.py", 0)):
            path = path if path.startswith("C:") else f"/p/{path}"
            self.assertEqual(run({"tool_name": "Write", "tool_input": {"file_path": path}})[0], code, path)
        self.assertEqual(run({"tool_name": "Read", "tool_input": {"file_path": "/p/.github/workflows/ci.yml"}})[0], 0)

    def test_a_person_opens_a_group_for_a_session(self):
        call = bash("git push origin main")
        self.assertEqual(run(call, env={"OCARINA_GUARD_ALLOW": "push,ci"})[0], 0)
        self.assertEqual(run(call, env={"OCARINA_GUARD_ALLOW": "ci"})[0], 2)
        self.assertEqual(run(bash("OCARINA_GUARD_ALLOW=push git push origin main"))[0], 2)

    def test_the_guard_protects_itself(self):
        everything = {"OCARINA_GUARD_ALLOW": " ".join(guard.GROUPS)}
        for path in ("/p/.claude/settings.json", "/p/.claude/settings.local.json", "/p/.claude/hooks/agent_guard.py"):
            self.assertEqual(run({"tool_name": "Edit", "tool_input": {"file_path": path}}, "verify", env=everything)[0], 2, path)
        self.assertEqual(run(bash("rm .claude/hooks/agent_guard.py"), "verify")[0], 2)

    def test_an_unreadable_call_is_refused(self):
        self.assertEqual(run("not json")[0], 2)

    def test_as_a_real_process(self):
        done = subprocess.run([sys.executable, str(SCRIPT), "--block", "verify"], input=json.dumps(bash("git commit -n")), capture_output=True, text=True, check=False)
        self.assertEqual((done.returncode, "BLOCKED" in done.stderr), (2, True))


if __name__ == "__main__":
    unittest.main()
