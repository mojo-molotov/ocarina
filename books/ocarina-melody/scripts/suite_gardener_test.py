import contextlib
import importlib.util
import io
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("suite_gardener", ROOT / "ai/skills/audit-ai-setup/scripts/suite_gardener.py")
sg = importlib.util.module_from_spec(spec)
sys.modules["suite_gardener"] = sg
spec.loader.exec_module(sg)

CLEAN = {
    "src/main.py": "from tests.cycles.e2e import cycle\ncycle()\n",
    "src/constants/urls.py": 'HOME_URL = "https://sut.example/home"\n',
    "src/constants/sys/transient_errors.py": "transient_errors = (PageVerificationError, TimeoutException)\n",
    "src/lib/custom_errors/known_gaps.py": "class KnownGapError(Exception): ...\nclass NoDateCheckError(KnownGapError): ...\n",
    "src/lib/connectors/home.py": "from pages.home import HomePage\ndef open_home(page: HomePage): return page.open()\ndef verify_rejected(page: HomePage): return page.verify_rejected()\n",
    "src/lib/ext/selenium/waits.py": "def wait_for_title(driver): ...\n",
    "src/lib/ext/ocarina/adapters/selenium/test_suite.py": 'def shot(driver, logger, prefix):\n    shots = 4 if prefix == "FAIL" else 1\n    shooter(driver).take_screenshot(prefix=prefix, shots=shots)\n',
    "src/lib/ext/ocarina/adapters/selenium/create_drivers_pool.py": "def build():\n    built = create_selenium_driver()\n    built.driver.implicitly_wait(0)\n",
    "src/pages/home.py": """
from selenium.webdriver.support.ui import WebDriverWait
from lib.ext.selenium.waits import wait_for_title
class HomePage(POMBase):
    def open(self):
        wait_for_title(self._driver)
        return self
    def verify_rejected(self):
        self._check()
        return self
    def _check(self):
        raise NoDateCheckError("accepted")
""",
    "src/tests/cycles/e2e.py": "from tests.scenarios.known_gaps.past_date import past_date\ndef cycle(): return past_date\n",
    "src/tests/scenarios/_fragments/auth.py": "def login(driver): ...\n",
    "src/tests/scenarios/known_gaps/past_date.py": '''"""Intentional fail, see G-DATA-1."""
from pages.home import HomePage
from lib.connectors.home import open_home, verify_rejected
from tests.scenarios._fragments.auth import login
def _scenario(driver, logger):
    page = HomePage(driver=driver)
    chain = (drive_page(act(page, open_home), act(page, verify_rejected)),)
    return chain
past_date = create_selenium_test(name="Booking - Past date", test_scenario=_scenario, pre=[login])
''',
    "TEST_STRATEGY.md": "## 1. Scope\n\n## 2. Known gaps\n\n| Gap | Affected test |\n| --- | --- |\n| G-DATA-1 | `Booking - Past date` |\n",
    "IDENTIFIED_GAPS.md": "### G-DATA-1 — no date check\n\n### ~~G-DATA-2~~ **RETRACTED**\n",
    "APP_FRD.md": "Past dates are accepted (G-DATA-1).\n",
    ".pre-commit-config.yaml": "repos: []\n",
    ".github/workflows/ci.yml": "steps:\n  - run: pre-commit run --all-files\n",
    ".github/workflows/e2e.yml": "steps:\n  - name: Upload logs\n    uses: actions/upload-artifact@v4\n    with:\n      path: .ocarina_logs*/\n      include-hidden-files: true\n      if-no-files-found: error\n",
}


class SuiteGardenerTest(unittest.TestCase):
    def inspect(self, **changes):
        with tempfile.TemporaryDirectory() as folder:
            files = {**CLEAN, **changes.get("files", {})}
            for name, text in files.items():
                path = Path(folder, name)
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text, encoding="utf-8")
            subprocess.run(["git", "-C", folder, "init", "-q"], check=True)
            subprocess.run(["git", "-C", folder, "add", "-A"], check=True)
            return sg.Suite(Path(folder).resolve()).inspect()

    def rules(self, files):
        return [finding.rule for finding in self.inspect(files=files)]

    def add(self, name, text):
        return {name: CLEAN[name] + text}

    def test_a_clean_suite_has_no_finding(self):
        self.assertEqual(self.inspect(), [])

    def test_dead_code(self):
        for name, text, rule in (
            ("src/pages/home.py", "\nclass OldPage(HomePage): ...\n", "DEAD_POM"),
            ("src/lib/connectors/home.py", "\ndef old(page): ...\n", "DEAD_CONNECTOR"),
            ("src/tests/scenarios/_fragments/auth.py", "\ndef logout(driver): ...\n", "DEAD_FRAGMENT"),
            ("src/lib/ext/selenium/waits.py", "\ndef wait_old(driver): ...\n", "DEAD_HELPER"),
        ):
            with self.subTest(rule):
                self.assertEqual(self.rules(self.add(name, text)), [rule])

    def test_an_import_alone_does_not_keep_code_alive(self):
        files = self.add("src/lib/connectors/home.py", "\ndef old(page): ...\n")
        files |= self.add("src/tests/cycles/e2e.py", "from lib.connectors.home import old\n")
        self.assertEqual(self.rules(files), ["DEAD_CONNECTOR"])

    def test_a_scenario_with_the_same_name_does_not_keep_a_connector_alive(self):
        scenario = "src/tests/scenarios/known_gaps/past_date.py"
        dead = self.add("src/lib/connectors/home.py", "\ndef past_date(page): ...\n")
        self.assertEqual(self.rules(dead), ["DEAD_CONNECTOR"])
        used = CLEAN[scenario].replace("import open_home,", "import past_date as _past_date, open_home,").replace("act(page, open_home)", "act(page, open_home), act(page, _past_date)")
        self.assertEqual(self.rules({**dead, scenario: used}), [])

    def test_a_secret_typed_in_a_page_must_be_hidden_on_the_screenshots(self):
        page = self.add("src/pages/home.py", "\ndef _f(page): page.fill('#key', env.get_value('api_key'))\n")
        shooter = "src/lib/ext/ocarina/adapters/playwright/screenshotter.py"
        for text in ("create_playwright_screenshotter(driver, logger)\n", "create_selenium_screenshotter(driver, logger)\n", "page.screenshot(path=path)\n"):
            with self.subTest(text):
                self.assertEqual(self.rules({shooter: text}), [])
                self.assertEqual(self.rules({**page, shooter: text}), ["SECRET_ON_SCREENSHOT"])
        self.assertEqual(self.rules({**page, shooter: "page.screenshot(path=path, mask=[field])\n"}), [])

    def test_the_incubator_is_left_alone(self):
        self.assertEqual(self.rules({"src/incubator/pages/x.py": "class X(POMBase):\n    def f(self): raise AssertionError\n"}), [])

    def test_python_patterns(self):
        for name, text, rule in (
            ("src/pages/home.py", "\nJS = \"arguments[0].removeAttribute('required')\"\ndef _f(d): d.execute_script(JS)\n", "DOM_TAMPERING"),
            ("src/pages/home.py", "\ndef _f(page): page.evaluate('el => el.disabled = false')\n", "DOM_TAMPERING"),
            ("src/pages/home.py", "\ndef _f(): raise AssertionError('x')\n", "BARE_ASSERTION_ERROR"),
            ("src/pages/home.py", "\ndef _f(p): return f'file://{p}'\n", "PW_UNSAFE_FILE_URI"),
            ("src/pages/home.py", "\ndef _f(p): return 'file://' + p\n", "PW_UNSAFE_FILE_URI"),
            ("src/pages/home.py", "\ndef _f(): return tempfile.mkdtemp()\n", "PW_MKDTEMP_LEAK"),
            ("src/pages/home.py", "\ndef _f():\n    with contextlib.suppress(TimeoutException):\n        WebDriverWait(d, get_timeout()).until(x)\n", "SEL_SUPPRESSED_FULL_TIMEOUT"),
            ("src/pages/home.py", "\ndef _f(d): d.implicitly_wait(get_timeout())\n", "SEL_IMPLICIT_WAIT_MIX"),
            ("src/lib/ext/ocarina/adapters/selenium/create_drivers_pool.py", None, "SEL_IMPLICIT_WAIT_MIX"),
            ("src/lib/ext/ocarina/adapters/selenium/test_suite.py", "\ndef g(s): s.take_screenshot(shots=4)\n", "WATCHER_BURST_4"),
            ("src/tests/cycles/e2e.py", '\nURL = "https://sut.example/home"\n', "HARDCODED_CONSTANT_DRIFT"),
        ):
            with self.subTest(rule=rule, text=text):
                files = self.add(name, text) if text else {name: "def build(): return create_selenium_driver()\n"}
                self.assertEqual(self.rules(files), [rule])

    def test_allowed_patterns(self):
        for text in (
            "\ndef _f(d): d.execute_script(\"$(arguments[0]).datepicker('update')\")\n",
            "\ndef _f():\n    folder = tempfile.mkdtemp()\n    shutil.rmtree(folder)\n",
            "\ndef _f():\n    with contextlib.suppress(TimeoutException):\n        WebDriverWait(d, 2).until(x)\n",
        ):
            with self.subTest(text):
                self.assertEqual(self.rules(self.add("src/pages/home.py", text)), [])

    def test_wrong_value_retried(self):
        compare = "\ndef _f(a):\n    if a != 'x':\n        raise {}('wrong')\n"
        verify = "\nclass _P:\n    def verify(self):\n        if self.title != 'x':\n            raise PageVerificationError\n"
        arrival = "\ndef _f():\n    try:\n        wait()\n    except TimeoutException as exc:\n        raise PageVerificationError from exc\n"
        for text, expected in (
            (compare.format("PageVerificationError"), ["WRONG_VALUE_RETRIED"]),
            (compare.format("UnexpectedResultError"), []),
            (verify, []),
            (arrival, []),
        ):
            with self.subTest(text):
                self.assertEqual(self.rules(self.add("src/pages/home.py", text)), expected)

    def test_campaign_import(self):
        name = "src/lib/ext/ocarina/adapters/selenium/test_campaign.py"
        line = "from ocarina.dsl.testing.oc_test_suite import TestSuite"
        self.assertEqual(self.rules({name: line + "\n"}), ["UNADAPTED_TESTSUITE_IMPORT"])
        self.assertEqual(self.rules({name: line + " as OriginalTestSuite\n"}), [])

    def test_gap_tests(self):
        page = CLEAN["src/pages/home.py"]
        for error, expected in (("PageVerificationError", ["TRANSIENT_GAP_TEST", "WRONG_VALUE_RETRIED"]), ("AssertionError", ["BARE_ASSERTION_ERROR", "TRANSIENT_GAP_TEST"]), ("OtherError", [])):
            with self.subTest(error):
                self.assertEqual(self.rules({"src/pages/home.py": page.replace("NoDateCheckError", error)}), expected)
        page = page.replace("NoDateCheckError", "PageVerificationError")
        scenario = CLEAN["src/tests/scenarios/known_gaps/past_date.py"]
        for step, expected in (("rejected(gap=NoDateCheckError)", ["WRONG_VALUE_RETRIED"]), ("rejected(gap=OtherError)", ["TRANSIENT_GAP_TEST", "WRONG_VALUE_RETRIED"])):
            with self.subTest(step):
                earlier = scenario.replace("act(page, open_home)", f"act(page, open_home), act(page, {step})")
                self.assertEqual(self.rules({"src/pages/home.py": page, "src/tests/scenarios/known_gaps/past_date.py": earlier}), expected)
        bad = "class KnownGapError(PageVerificationError): ...\nclass NoDateCheckError(KnownGapError): ...\n"
        self.assertIn("TRANSIENT_GAP_TEST", self.rules({"src/lib/custom_errors/known_gaps.py": bad}))

    def test_strategy(self):
        text = CLEAN["TEST_STRATEGY.md"]
        for changed in (
            text.replace("## 2.", "## 3."),
            text.replace("Booking - Past date", "Booking - Old name"),
            text + "\n## 3. a\n## 4. a\n## 5. a\n## 6. a\n## 7. Pass\n\n### Bucket A\n\n### Bucket A\n",
        ):
            with self.subTest(changed):
                self.assertEqual(set(self.rules({"TEST_STRATEGY.md": changed})), {"STRATEGY_DRIFT"})

    def test_gap_references(self):
        self.assertEqual(self.rules({"APP_FRD.md": "See G-DATA-2.\n"}), ["GAP_REFS_DRIFT"])
        self.assertEqual(self.rules({"APP_FRD.md": "See G-DATA-9.\n"}), ["GAP_REFS_DRIFT"])
        self.assertEqual(self.rules({"APP_FRD.md": "## Retracted\n\nG-DATA-2, and X-RAY-3 is a machine.\n"}), [])

    def test_local_paths(self):
        for line, expected in (
            ("clone: C:\\Users\\jane\\ocarina", 1),
            ("clone: /Users/jane/ocarina", 1),
            ("clone: /home/jane.doe/ocarina", 1),
            ("clone: /home/runner/work, /Users/<you>/x, /Users/example/x", 0),
            ("https://sut.example/home/settings", 0),
        ):
            with self.subTest(line):
                self.assertEqual(self.rules({"NOTES.md": line + "\n"}), ["LOCAL_PATH_LEAK"] * expected)
        self.assertEqual(self.rules({"CLAUDE.local.md": "/Users/jane/x\n"}), [])

    def test_pipelines(self):
        name = ".github/workflows/e2e.yml"
        self.assertEqual(self.rules({name: CLEAN[name].replace("logs*", "logs")}), [])  # the folder of a first run
        for old, new in (("logs*", "logs_*"), ("error", "ignore"), ("include-hidden-files: true", "")):
            with self.subTest(new):
                self.assertEqual(self.rules({name: CLEAN[name].replace(old, new)}), ["CI_ARTIFACT_LOST"])
        self.assertEqual(self.rules({".github/workflows/ci.yml": "steps:\n  - run: ruff check src\n  - run: mypy src\n"}), ["CI_PRECOMMIT_DRIFT"])

    def test_an_accepted_finding_needs_a_reason(self):
        for comment, expected in (("  # suite-gardener: ignore BARE_ASSERTION_ERROR - upstream wants it", 0), ("  # suite-gardener: ignore BARE_ASSERTION_ERROR", 1)):
            self.assertEqual(len(self.rules(self.add("src/pages/home.py", f"\ndef _f(): raise AssertionError{comment}\n"))), expected)

    def test_exit_codes(self):
        with tempfile.TemporaryDirectory() as folder, contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(sg.main(["--root", folder]), 2)
            Path(folder, "src/tests").mkdir(parents=True)
            self.assertEqual(sg.main(["--root", folder, "--strict"]), 0)
            Path(folder, "src/pages").mkdir()
            Path(folder, "src/pages/x.py").write_text("raise AssertionError\n")
            self.assertEqual(sg.main(["--root", folder]), 0)
            self.assertEqual(sg.main(["--root", folder, "--strict", "--format", "json"]), 1)


if __name__ == "__main__":
    unittest.main()
