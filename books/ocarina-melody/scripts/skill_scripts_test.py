"""Tests for the small read-only scripts of the pick-* and review-* skills."""

import contextlib
import importlib.util
import io
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load(skill, name):
    spec = importlib.util.spec_from_file_location(name, ROOT / f"ai/skills/{skill}/scripts/{name}.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


latest_run = load("pick-logs", "latest_run")
type_ignores = load("review-type-ignore", "type_ignores")
match_candidates = load("review-match-candidates", "match_candidates")
leaks = load("review-compartmentalisation-leaks", "leaks")
hierarchy = load("review-hierarchy-naming", "hierarchy")


def write(folder, files):
    for name, text in files.items():
        path = Path(folder, name)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")


def output(module, *args):
    with contextlib.redirect_stdout(io.StringIO()) as out, contextlib.redirect_stderr(io.StringIO()):
        code = module.main(list(args))
    return code, out.getvalue()


class LatestRunTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = folder.name
        line = "[UTC_DATE::2026-08-{}T10:00:00+00:00] {}\n"
        write(self.root, {
            # The latest run has the name without a suffix, and was written to the disk first.
            ".ocarina_logs/App/Login/Happy/Valid.log": line.format("20", "🛑 first try") + line.format("20", "ℹ️  Screenshot: /elsewhere/.screenshots/PASS_aaaaaaaa.png"),
            ".ocarina_logs/App/Login/Happy/Refused.log": line.format("20", "🛑 refused"),
            ".ocarina_logs/JSON report.log": line.format("20", "Output: .reports/json/1.json"),
            ".reports/json/1.json": '{"Login": {"Happy": {"Valid": [{"status": "success"}, 1, "Valid"], "Refused": [{"status": "fail"}, 1, "Refused"]}}}',
            ".ocarina_logs_00000000/App/Login/Happy/Valid.log": line.format("19", "✅ ok"),
            ".screenshots/PASS_aaaaaaaa.png": "", ".screenshots/PASS_bbbbbbbb.png": "",
        })

    def test_the_dates_in_the_logs_order_the_runs(self):
        lines = output(latest_run, "--root", self.root, "--runs")[1].splitlines()
        self.assertTrue(lines[0].endswith(".ocarina_logs"))
        self.assertTrue(lines[1].endswith("_00000000"))

    def test_the_json_result_wins_over_a_retried_attempt(self):
        text = output(latest_run, "--root", self.root)[1]
        self.assertIn("PASS  App/Login/Happy / Valid", text)
        self.assertIn("FAIL  App/Login/Happy / Refused", text)
        self.assertIn("1 other screenshots", text)
        self.assertNotIn("/ Valid", output(latest_run, "--root", self.root, "--failed")[1])

    def test_without_a_json_result_the_status_is_a_guess(self):
        self.assertIn("PASS?  App/Login/Happy / Valid", output(latest_run, "--root", self.root, "--run", "1")[1])

    def test_a_screenshot_leads_to_its_test(self):
        code, text = output(latest_run, "--root", self.root, "--shot", "PASS_aaaaaaaa.png")
        self.assertEqual((code, "/ Valid" in text), (0, True))
        self.assertEqual(output(latest_run, "--root", self.root, "--shot", "PASS_bbbbbbbb.png")[0], 1)

    def test_a_broken_json_result_leaves_a_guess(self):
        write(self.root, {".reports/json/1.json": "{bad"})
        code, text = output(latest_run, "--root", self.root)
        self.assertEqual((code, "FAIL?  App/Login/Happy / Refused" in text), (0, True))

    def test_no_run(self):
        with tempfile.TemporaryDirectory() as empty:
            self.assertEqual(output(latest_run, "--root", empty)[0], 2)


class ReviewScriptsTest(unittest.TestCase):
    def test_type_ignores(self):
        text = '''from ocarina.dsl import drive_page as go
a = 1  # type: ignore
b = 2  # type: ignore[assignment]
go(
    1,  # type: ignore[arg-type]
)
c = "# type: ignore"
'''
        self.assertEqual([(tier, line) for tier, line, _ in type_ignores.scan(text)], [("Moderate", 2), ("Low", 3), ("High", 5)])

    def test_match_candidates(self):
        chain = "if {}:\n    pass\nelif {}:\n    pass\nelif {}:\n    pass\n"
        for tests, expected in (
            (("x == 1", "x == 2", "x in (3, 4)"), ["High"]),
            (("isinstance(x, A)", "isinstance(x, B)", "isinstance(x, C)"), ["High"]),
            (("x == Color.RED", "x is None", "x == 1 or x == 2"), ["High"]),
            (("x == 1", "x == LIMIT", "x == 3"), ["Maybe"]),
            (("x == 1", "x == 2 and y", "x == 3"), ["Maybe"]),
            (("x == 1", "y == 2", "x == 3"), []),
            (("x > 1", "x > 2", "x > 3"), []),
        ):
            with self.subTest(tests):
                self.assertEqual([tier for tier, _, _ in match_candidates.scan(chain.format(*tests))], expected)
        self.assertEqual(match_candidates.scan("if x == 1:\n    pass\nelif x == 2:\n    pass\n"), [])

    def test_leaks(self):
        scenario = "tests/scenarios/a.py"
        for name, text, expected in (
            (scenario, 'page.open("https://sut.example/x")', ["URL"]),
            ("constants/urls.py", 'HOME = "https://sut.example"', []),
            (scenario, '"""See https://sut.example."""', []),
            (scenario, 'login(password="hunter2")', ["Credential"]),
            (scenario, "login(password=DEMO_PASSWORD)", []),
            ("lib/connectors/a.py", 'driver.find_element(By.ID, "x")', ["Selector", "Selector"]),
            ("pages/a.py", 'self._driver.find_element(By.ID, "x")', []),
            ("pages/a.py", "time.sleep(2.5)", ["Magic number"]),
            ("pages/a.py", "wait(timeout=20)", ["Magic number"]),
            ("pages/a.py", "_SLOW_TIMEOUT = 20", []),
            (scenario, 'os.environ["X"]', ["Configuration"]),
            (scenario, "page._driver", ["Cross-layer"]),
        ):
            with self.subTest(name=name, text=text):
                self.assertEqual([kind for kind, _, _ in leaks.scan(name, text + "\n")], expected)

    def test_a_broken_file_does_not_stop_a_scan(self):
        with tempfile.TemporaryDirectory() as root:
            write(root, {"src/a_broken.py": "x = (\n", "src/b.py": "a = 1  # type: ignore\nwait(timeout=20)\ndef c(): return TestCycle(name='E2E')\n"})
            Path(root, "src/a_latin.py").write_bytes(b"\xe9\n")
            source = f"{root}/src"
            for module, args, expected in ((type_ignores, [source], "Moderate"), (match_candidates, [source], "0 candidates"), (leaks, ["--root", root], "timeout=20"), (hierarchy, ["--root", root], "cycle: E2E")):
                with self.subTest(module.__name__):
                    code, text = output(module, *args)
                    self.assertEqual((code, expected in text), (0, True), text)

    def test_leaks_never_prints_a_credential(self):
        self.assertNotIn("hunter2", str(leaks.scan("tests/a.py", 'password = "hunter2"\n')))

    def test_hierarchy(self):
        with tempfile.TemporaryDirectory() as root:
            write(root, {
                "src/cycle.py": 'NAME = "E2E"\ndef cycle(): return TestCycle(name=NAME, campaigns=[login_campaign(), elsewhere()])\n',
                "src/campaign.py": 'def login_campaign(): return TestCampaign(name="Login", suites=[login_suite(), other_suite()])\n',
                "src/suites.py": 'def login_suite(): return TestSuite(name="Login", tests=[valid, *family])\ndef other_suite(): return TestSuite(name="Login tests", tests=[])\n',
                "src/tests.py": 'valid = create_selenium_test(name="Valid login")\nfamily = [create_selenium_test(name=f"Case {c}") for c in cases]\n',
            })
            code, text = output(hierarchy, "--root", root)
        self.assertEqual(code, 0)
        for expected in ("cycle: E2E", "      test: Valid login", "test: <f'Case {c}'>", "? not followed: elsewhere()", "Exact  campaign 'Login' > suite 'Login'", "Near  campaign 'Login' > suite 'Login tests'", "2 repeated names"):
            self.assertIn(expected, text)


if __name__ == "__main__":
    unittest.main()
