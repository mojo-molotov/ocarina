"""Tests of install_skills.py, on a small copy of the skills: python3 -m unittest scripts.install_skills_test"""

import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).parents[1] / "ai/skills/setup-environment/scripts/install_skills.py"


class InstallSkillsTest(unittest.TestCase):
    def setUp(self) -> None:
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.source = self.root / "book" / "skills"
        self.target = self.root / "suite" / "skills"
        self.script = self.source / "setup-environment" / "scripts" / SCRIPT.name
        self.script.parent.mkdir(parents=True)
        shutil.copy(SCRIPT, self.script)
        for name in ("setup-environment", "pick-logs", "pr-report"):
            self.skill(name, "one")

    def skill(self, name: str, text: str) -> None:
        (self.source / name).mkdir(exist_ok=True)
        (self.source / name / "SKILL.md").write_text(text, encoding="utf-8")

    def run_it(self, *more: str) -> subprocess.CompletedProcess:
        command = [sys.executable, "-B", str(self.script), "--dest", str(self.target), *more]
        return subprocess.run(command, capture_output=True, text=True, check=False)

    def read(self, name: str) -> str:
        return (self.target / name / "SKILL.md").read_text(encoding="utf-8")

    def test_copies_then_changes_nothing(self) -> None:
        self.assertEqual(self.run_it().returncode, 0)
        self.assertEqual(self.read("pick-logs"), "one")
        self.assertTrue((self.target / "setup-environment/scripts" / SCRIPT.name).is_file())
        self.assertIn("3 already up to date", self.run_it().stdout)

    def test_updates_and_removes_only_its_own(self) -> None:
        self.run_it()
        (self.target / "mine").mkdir()
        (self.target / "mine" / "SKILL.md").write_text("mine", encoding="utf-8")
        self.skill("pick-logs", "two")
        shutil.rmtree(self.source / "pr-report")
        self.assertEqual(self.run_it().returncode, 0)
        self.assertEqual(self.read("pick-logs"), "two")
        self.assertEqual(self.read("mine"), "mine")
        self.assertFalse((self.target / "pr-report").exists())

    def test_refuses_what_it_did_not_write(self) -> None:
        (self.target / "pick-logs").mkdir(parents=True)
        (self.target / "pick-logs" / "SKILL.md").write_text("mine", encoding="utf-8")
        result = self.run_it()
        self.assertEqual(result.returncode, 2)
        self.assertIn("pick-logs", result.stderr)
        self.assertEqual([q.name for q in self.target.iterdir()], ["pick-logs"])

    def test_refuses_a_copy_changed_by_hand(self) -> None:
        self.run_it()
        (self.target / "pick-logs" / "SKILL.md").write_text("changed", encoding="utf-8")
        self.skill("pick-logs", "two")
        self.assertEqual(self.run_it().returncode, 2)
        self.assertEqual(self.read("pick-logs"), "changed")

    def test_refuses_a_list_that_leaves_the_folder(self) -> None:
        self.run_it()
        (self.target / ".ocarina-skills.json").write_text('{"../precious": "x"}', encoding="utf-8")
        self.assertEqual(self.run_it().returncode, 2)

    def test_dry_run_writes_nothing(self) -> None:
        self.assertIn("would change", self.run_it("--dry-run").stdout)
        self.assertFalse(self.target.exists())


if __name__ == "__main__":
    unittest.main()
