import contextlib
import importlib.util
import io
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "ai/skills/setup-environment/scripts/assemble_context.py"
spec = importlib.util.spec_from_file_location("assemble_context", SCRIPT)
script = importlib.util.module_from_spec(spec)
spec.loader.exec_module(script)


class AssembleContextTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.dir = Path(folder.name)
        self.file = self.dir / "CLAUDE.md"

    def run_it(self, *args, adapter="selenium"):
        said = io.StringIO()
        with contextlib.redirect_stdout(said), contextlib.redirect_stderr(said):
            code = script.main(["--holy-book", str(ROOT), "--adapter", adapter, "--suite", str(self.dir), *args])
        return code, said.getvalue()

    def text(self):
        return self.file.read_text(encoding="utf-8")

    def test_slim_fits_with_either_adapter(self):
        for adapter in ("selenium", "playwright"):
            code, said = self.run_it(adapter=adapter)
            self.assertEqual(code, 0)
            self.assertNotIn("warning", said)
            self.assertIn((ROOT / f"ai/CLAUDE.{adapter}.md").read_text(encoding="utf-8").strip(), self.text())
        self.assertTrue((self.dir / script.FULL_COPY).exists())

    def test_full_warns(self):
        self.assertIn("warning", self.run_it("--full")[1])

    def test_profile_comes_last(self):
        (self.dir / "CLAUDE.profile.md").write_text("PROFILE RULE", encoding="utf-8")
        self.run_it()
        self.assertTrue(self.text().split(script.END)[0].strip().endswith("PROFILE RULE"))

    def test_second_run_changes_nothing(self):
        self.run_it()
        with self.file.open("a", encoding="utf-8") as file:
            file.write("\n## Ours\n\nKeep me.\n")
        before = self.text()
        self.run_it()
        self.assertEqual(self.text(), before)

    def test_switching_adapter_keeps_own_rules(self):
        self.run_it()
        self.file.write_text("Top.\n" + self.text() + "Bottom.\n", encoding="utf-8")
        self.run_it(adapter="playwright")
        self.assertTrue(self.text().startswith("Top.\n") and self.text().endswith("Bottom.\n"))
        self.assertEqual(self.text().count(script.BEGIN), 1)

    def test_foreign_file_is_refused_then_adopted(self):
        self.file.write_text("Handwritten.\n", encoding="utf-8")
        self.assertEqual(self.run_it()[0], 2)
        self.assertEqual(self.text(), "Handwritten.\n")
        self.assertFalse((self.dir / script.FULL_COPY).exists())
        self.assertEqual(self.run_it("--adopt")[0], 0)
        self.assertTrue(self.text().endswith("Handwritten.\n"))

    def test_damaged_markers_are_refused(self):
        self.file.write_text(script.BEGIN + "\nno end\n", encoding="utf-8")
        self.assertEqual(self.run_it("--adopt")[0], 2)

    def test_agents_file_and_dry_run(self):
        self.run_it("--output", "AGENTS.md", "--dry-run")
        self.assertEqual(list(self.dir.iterdir()), [])
        self.run_it("--output", "AGENTS.md")
        self.assertTrue((self.dir / "AGENTS.md").exists())
        self.assertFalse(self.file.exists())


if __name__ == "__main__":
    unittest.main()
