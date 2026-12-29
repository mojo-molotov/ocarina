import contextlib
import importlib.util
import io
import itertools
import json
import random
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("pairwise", ROOT / "ai/skills/design-pairwise-datasets/scripts/pairwise.py")
pw = importlib.util.module_from_spec(spec)
sys.modules["pairwise"] = pw
spec.loader.exec_module(pw)


def params(**values):
    return [{"name": name, "values": items} for name, items in values.items()]


def grid():
    return {"name": "grid", "parameters": params(A=["a1", "a2", "a3"], B=["b1", "b2", "b3"], C=["c1", "c2", "c3"])}


def form():
    return {
        "name": "web form",
        "parameters": params(tier=["FREE", "PRO", "ENT"], billing=["NONE", "MONTHLY", "ANNUAL"], sso=["OFF", "SAML", "OIDC"], region=["EU", "US"]),
        "constraints": [
            {"id": "C-01", "expr": "implies(tier == 'FREE', billing == 'NONE')", "rationale": "FRD"},
            {"id": "C-02", "expr": "implies(tier != 'FREE', billing != 'NONE')", "rationale": "FRD"},
            {"id": "C-03", "expr": "implies(tier == 'FREE', sso == 'OFF')", "rationale": "FRD"},
        ],
    }


def negatives():
    return {
        "name": "neg",
        "parameters": [
            {"name": "P1", "values": ["v1", "v2"], "negative_values": ["bad1"]},
            {"name": "P2", "values": ["w1", "w2"], "negative_values": ["bad2"]},
            {"name": "P3", "values": ["x1", "x2"], "negative_values": ["bad3"]},
        ],
    }


def rows(result):
    return [item["canonical_row"] for item in result["positive_cases"]]


class PairwiseTest(unittest.TestCase):
    def solve(self, raw, **options):
        result = pw.generate(pw.load(raw), **options)
        self.assertTrue(result["verification"]["ok"], result["verification"])
        return result, result["verification"]["reduction_metrics"]

    def test_1_unconstrained(self):
        result, size = self.solve(grid())
        self.assertEqual((size["raw_cartesian_size"], size["valid_cartesian_size"]), (27, 27))
        self.assertEqual(size["positive_row_count"], 9)
        for one, two in itertools.combinations("ABC", 2):
            self.assertEqual(len({(row[one], row[two]) for row in rows(result)}), 9)

    def test_2_constraints(self):
        result, size = self.solve(form())
        self.assertEqual(size["valid_cartesian_size"], 26)
        self.assertLess(size["positive_row_count"], 26)
        blocked = {tuple(sorted(item["tuple"].values())): item["blocked_by"] for item in result["infeasible_tuples"]}
        self.assertEqual(blocked["FREE", "MONTHLY"], ["C-01"])
        self.assertEqual(blocked["FREE", "SAML"], ["C-03"])
        self.assertEqual(blocked["NONE", "SAML"], ["C-02", "C-03"])  # no single rule forbids it

    def test_3_seeds(self):
        seeds = [{"A": "a1", "B": "b1", "C": "c1"}, {"A": "a2", "B": "b2", "C": "c2"}]
        result, size = self.solve({**grid(), "seeds": seeds})
        self.assertEqual(rows(result)[:2], seeds)
        self.assertLessEqual(size["positive_row_count"], 11)
        self.solve({**grid(), "seeds": [{"A": "a3", "B": None}]})
        bad = {"tier": "FREE", "billing": "ANNUAL", "sso": "OFF", "region": "EU"}
        with self.assertRaisesRegex(pw.ModelError, "C-01"):
            pw.load({**form(), "seeds": [bad]})

    def test_4_one_invalid_value_per_row(self):
        for strength, least in ((1, 3), (2, 6)):
            result, _ = self.solve(negatives(), negative_strength=strength)
            self.assertGreaterEqual(len(result["negative_cases"]), least)
            for item in result["negative_cases"]:
                self.assertEqual(sum(value.startswith("bad") for value in item["canonical_row"].values()), 1)
            self.assertFalse([row for row in rows(result) if any(value.startswith("bad") for value in row.values())])

    def test_negative_value_lands_where_the_field_exists(self):
        raw = {
            "parameters": [
                {"name": "mode", "values": ["Pickup", "Home"]},
                {"name": "address", "values": ["N/A", "Paris", "Lyon"], "negative_values": ["EMPTY"]},
            ],
            "constraints": [{"expr": "iff(mode == 'Pickup', address == 'N/A')", "rationale": "UI"}],
        }
        result, _ = self.solve(raw)
        self.assertEqual(result["negative_cases"][0]["canonical_row"]["mode"], "Home")

    def test_5_sub_model(self):
        raw = {
            "parameters": params(A=["a1", "a2"], B=["b1", "b2"], C=["c1", "c2"], D=["d1", "d2", "d3"], E=["e1", "e2", "e3"]),
            "sub_models": [{"parameters": ["A", "B", "C"], "strength": 3}],
        }
        result, size = self.solve(raw)
        self.assertEqual(len({(row["A"], row["B"], row["C"]) for row in rows(result)}), 8)
        self.assertLessEqual(size["positive_row_count"], 15)

    def test_6_same_seed_same_bytes(self):
        raw = {**form(), "seed_rng": 42}
        for write in (lambda m, r: json.dumps(r), pw.to_markdown, pw.to_python):
            one, two = pw.load(raw), pw.load(raw)
            self.assertEqual(write(one, pw.generate(one)), write(two, pw.generate(two)))

    def test_6_aliases_cost_no_row(self):
        raw = grid()
        plain = len(rows(self.solve(raw)[0]))
        raw["parameters"][0]["aliases"] = {"a1": ["x", "y", "z"]}
        raw["constraints"] = [{"expr": "A != 'a1' or B != 'b9'", "rationale": "x"}]
        result, _ = self.solve(raw)
        self.assertEqual(len(rows(result)), plain)
        self.assertGreater(len({item["display_row"]["A"] for item in result["positive_cases"] if item["canonical_row"]["A"] == "a1"}), 1)

    def test_6_constraints_cannot_run_code(self):
        for expr in (
            "__import__('os').system('echo pwn')",
            "tier.__class__",
            "tier == open('x')",
            "[tier for tier in ('a',)]",
            "(lambda: tier)()",
            "tier + 'x' == 'y'",
            "tier[0] == 'F'",
            "nothing == 'x'",
            "f'{tier}' == 'x'",
        ):
            with self.subTest(expr), self.assertRaises(pw.UnsafeConstraintError):
                pw.load({**form(), "constraints": [{"id": "X", "expr": expr}]})

    def test_true_is_not_one(self):
        raw = {"parameters": params(a=[True, False], b=[0, 1, 2]), "constraints": [{"expr": "implies(a == true, b != 1)", "rationale": "x"}]}
        result, _ = self.solve(raw)
        self.assertEqual(len(rows(result)), 5)

    def test_wrong_models_are_refused(self):
        for change in (
            {"parameters": params(A=["x"])},
            {"parameters": params(A=["x", "x"], B=["y"])},
            {"parameters": [{"name": "A", "values": ["x"], "negative_values": ["x"]}, {"name": "B", "values": ["y"]}]},
            {"parameters": params(**{"class": ["x"], "B": ["y"]})},
            {"strength": 4},
            {"strenght": 2},
            {"sub_models": [{"parameters": ["A", "Z"], "strength": 2}]},
            {"seeds": [{"A": "nope"}]},
            {"constraints": [{"expr": "A == 'a1' and A == 'a2'"}]},
        ):
            with self.subTest(change), self.assertRaises(pw.ModelError):
                pw.load({**grid(), **change})

    def test_random_models_against_brute_force(self):
        rng = random.Random(7)
        for number in range(60):
            names = "ABCDE"[: rng.randint(3, 5)]
            raw = {"parameters": params(**{name: list(range(rng.randint(2, 4))) for name in names}), "strength": rng.randint(1, 3), "constraints": []}
            for _ in range(rng.randint(0, 3)):
                one, two = rng.sample(names, 2)
                raw["constraints"].append({"expr": f"implies({one} == {rng.randint(0, 2)}, {two} {rng.choice(['!=', '==', '<'])} {rng.randint(0, 2)})", "rationale": "r"})
            try:
                model = pw.load(raw)
            except pw.ModelError:
                continue
            found = rows(pw.generate(model))
            everything = [dict(zip(names, values)) for values in itertools.product(*(model.values(name) for name in names))]
            valid = [row for row in everything if all(pw.evaluate(item, row) for item in model.constraints)]
            with self.subTest(number):
                self.assertTrue(all(row in valid for row in found))
                for chosen in itertools.combinations(names, model.strength):
                    self.assertEqual({tuple(row[name] for name in chosen) for row in found}, {tuple(row[name] for name in chosen) for row in valid})

    def test_proof_catches_damage(self):
        model = pw.load(form())
        good = rows(pw.generate(model))
        self.assertFalse(pw.verify_covering_array(model, good[1:])["ok"])
        self.assertFalse(pw.verify_covering_array(model, [*good, {**good[0], "tier": "FREE", "billing": "ANNUAL"}])["ok"])

    def test_generated_python_runs(self):
        raw = negatives()
        raw["parameters"][0]["values"] = ["it's / \"v1\"", "v2"]
        model = pw.load(raw)
        scope = {"__name__": "generated"}
        sys.modules["generated"] = type(sys)("generated")
        exec(compile(pw.to_python(model, pw.generate(model)), "generated", "exec"), scope)  # noqa: S102
        self.assertEqual(len(scope["NEGATIVE_NEG_CASES"]), 3)
        self.assertNotIn("/", scope["_test_name"](scope["POSITIVE_NEG_CASES"][0]))

    def test_pict_export(self):
        raw = form()
        raw["parameters"][3]["negative_values"] = ["XX"]
        raw["parameters"][3]["aliases"] = {"EU": ["Europe"]}
        raw["sub_models"] = [{"parameters": ["tier", "sso", "region"], "strength": 3}]
        text = pw.to_pict(pw.load(raw))
        self.assertIn("region: EU | Europe, US, ~XX", text)
        self.assertIn("{ tier, sso, region } @ 3", text)
        self.assertIn('IF ([tier] = "FREE") THEN ([billing] = "NONE");', text)

    def test_command_line(self):
        with tempfile.TemporaryDirectory() as folder:
            model, rows_file = Path(folder, "m.json"), Path(folder, "r.json")
            model.write_text(json.dumps(form()), encoding="utf-8")

            def call(*args):
                out = io.StringIO()
                with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
                    return pw.main(["--input", str(model), *args]), out.getvalue()

            code, text = call("--format", "json")
            self.assertEqual(code, 0)
            rows_file.write_text(text, encoding="utf-8")
            self.assertEqual(call("--verify-only", str(rows_file))[0], 0)
            rows_file.write_text(json.dumps(rows(json.loads(text))[1:]), encoding="utf-8")
            self.assertEqual(call("--verify-only", str(rows_file))[0], 1)
            self.assertIn("Proof: holds", call()[1])
            model.write_text("{", encoding="utf-8")
            self.assertEqual(call()[0], 2)


if __name__ == "__main__":
    unittest.main()
