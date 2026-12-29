import contextlib
import importlib.util
import io
import json
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("prisma", ROOT / "ai/skills/assess-product-risks/scripts/prisma.py")
prisma = importlib.util.module_from_spec(spec)
spec.loader.exec_module(prisma)

ITEMS = [f"RI-{number}" for number in range(1, 6)]
FACTORS = ["user_importance", "usage_intensity", "complexity", "new_development"]
# The worked example of the PRISMA white paper, annex C.
MANAGER = [[5, 3, 5, 5], [3, 5, 5, 1], [3, 2, 1, 5], [4, 1, 2, 2], [1, 2, 3, 3]]
BUSINESS = [[4, 2], [3, 5], [4, 3], [5, 1], [2, 3]]
ARCHITECT = [[4, 5], [4, 2], [1, 5], [3, 1], [5, 3]]


def annex_c():
    scores = []
    for who, factors, sheet in (("PM", FACTORS, MANAGER), ("Business", FACTORS[:2], BUSINESS), ("Architect", FACTORS[2:], ARCHITECT)):
        for item, row in zip(ITEMS, sheet):
            scores += [{"stakeholder": who, "item": item, "factor": f, "score": s, "assumption": "said"} for f, s in zip(factors, row)]
    return {
        "mode": "full",
        "items": [{"id": item, "name": f"{item} fails"} for item in ITEMS],
        "factors": [
            {"id": "user_importance", "axis": "impact", "weight": 2},
            {"id": "usage_intensity", "axis": "impact", "weight": 1},
            {"id": "complexity", "axis": "likelihood", "weight": 1},
            {"id": "new_development", "axis": "likelihood", "weight": 2},
        ],
        "scores": scores,
    }


def light(mode, **more):
    return {"mode": mode, "items": [{"id": id_, "name": id_} for id_ in "ABCD"], **more}


def kinds(result, kind):
    return [entry["item"] for entry in result["issues"] if entry["kind"] == kind]


class PrismaTest(unittest.TestCase):
    def test_annex_c(self):
        result = prisma.analyse(annex_c())
        found = {risk["id"]: (risk["impact_total"], risk["likelihood_total"], risk["quadrant"]) for risk in result["risks"]}
        self.assertEqual(
            found,
            {"RI-1": (11.5, 14.5, "Q1"), "RI-2": (11, 7.5, "Q2"), "RI-3": (9.5, 11, "Q1"), "RI-4": (10, 5.5, "Q2"), "RI-5": (5.5, 10, "Q3")},
        )
        averages = {risk["id"]: list(risk["averages"].values()) for risk in result["risks"]}
        self.assertEqual(averages["RI-1"], [4.5, 2.5, 4.5, 5])
        self.assertEqual(averages["RI-5"], [1.5, 2.5, 4, 3])
        self.assertEqual([risk["id"] for risk in result["risks"]], ["RI-1", "RI-3", "RI-2", "RI-4", "RI-5"])
        self.assertEqual(kinds(result, "CENTER_ZONE"), ["RI-3"])
        self.assertIn(prisma.DISCLAIMER, result["warnings"])

    def test_disagreement_and_missing_reason(self):
        data = annex_c()
        data["scores"][0].update(score=1, assumption="")  # PM against Business: 1 and 4
        result = prisma.analyse(data)
        self.assertEqual(kinds(result, "UNRESOLVED"), ["RI-1"])
        self.assertEqual(kinds(result, "MISSING_ASSUMPTION"), ["RI-1"])

    def test_clustering(self):
        for column, clustered in (([3, 5, 1, 3], False), ([5, 5, 3, 5], True), ([3, 4, 3, 4], True)):
            data = annex_c()
            data["items"] = data["items"][:4]
            data["scores"] = [entry for entry in data["scores"] if entry["item"] != "RI-5"]
            mine = [entry for entry in data["scores"] if entry["stakeholder"] == "Business" and entry["factor"] == "usage_intensity"]
            for entry, score in zip(mine, column):
                entry["score"] = score
            messages = [entry["message"] for entry in prisma.analyse(data)["issues"] if entry["kind"] == "CLUSTERED"]
            self.assertEqual(any("Business" in text and "usage" in text for text in messages), clustered, column)

    def test_blank_scores(self):
        data = annex_c()
        data["scores"][0]["score"] = None
        self.assertEqual(kinds(prisma.analyse(data), "BLANK_SCORE"), ["RI-1"])
        data["scores"] = [entry for entry in data["scores"] if (entry["item"], entry["factor"]) != ("RI-1", "complexity")]
        result = prisma.analyse(data)
        self.assertEqual(kinds(result, "NOT_PLACED"), ["RI-1"])
        self.assertEqual(result["issues"][0]["item"], "RI-1")

    def test_single_voice(self):
        data = annex_c()
        data["scores"] = [entry for entry in data["scores"] if entry["stakeholder"] != "Architect"]
        self.assertEqual(len(kinds(prisma.analyse(data), "SINGLE_VOICE")), 2)

    def test_thresholds_follow_the_scale(self):
        for scale, one, two, conflict in (([1, 2, 3], 1, 3, True), ([1, 2, 3], 1, 2, False), ([0, 1, 3, 5, 9], 3, 9, True), ([0, 1, 3, 5, 9], 0, 5, False)):
            factors = [{"id": "i", "axis": "impact"}, {"id": "l", "axis": "likelihood"}]
            scores = [{"stakeholder": who, "item": "A", "factor": f, "score": s} for who, s in (("x", one), ("y", two)) for f in "il"]
            result = prisma.analyse({"mode": "full", "scale": scale, "items": [{"id": "A", "name": "a"}], "factors": factors, "scores": scores})
            self.assertEqual(bool(kinds(result, "UNRESOLVED")), conflict, scale)

    def test_ranking(self):
        result = prisma.analyse(light("ultra-light-rank", impact_rank=list("ABCD"), likelihood_rank=list("ACBD")))
        self.assertEqual({risk["id"]: risk["quadrant"] for risk in result["risks"]}, {"A": "Q1", "B": "Q2", "C": "Q3", "D": "Q4"})
        self.assertEqual([risk["id"] for risk in result["risks"]], list("ABCD"))
        wide = light("ultra-light-rank", impact_rank=list("ABCDE"), likelihood_rank=list("ABCDE"), cutoff=0.6)
        wide["items"].append({"id": "E", "name": "E"})
        self.assertEqual([risk["quadrant"] for risk in prisma.analyse(wide)["risks"]], ["Q1"] * 3 + ["Q4"] * 2)
        with self.assertRaises(prisma.InputError):
            prisma.analyse(light("ultra-light-rank", impact_rank=list("ABC"), likelihood_rank=list("ABCD")))

    def test_direct_placement(self):
        votes = {"A": ("Q1", "Q1", "Q1"), "B": ("Q1", "Q2", "Q2"), "C": ("Q1", "Q2", "Q3"), "D": ("Q4", "Q4", "Q4")}
        places = [{"stakeholder": who, "item": item, "quadrant": q, "rationale": "r"} for item, given in votes.items() for who, q in zip("xyz", given)]
        result = prisma.analyse(light("ultra-light-quadrant", placements=places))
        self.assertEqual({risk["id"]: risk["quadrant"] for risk in result["risks"]}, {"A": "Q1", "B": "Q2", "D": "Q4"})
        self.assertEqual(sorted(kinds(result, "UNRESOLVED")), ["B", "C"])
        self.assertEqual(kinds(result, "NOT_PLACED"), ["C"])

    def test_escalations_and_meeting_size(self):
        data = annex_c()
        data["escalations"] = [{"kind": "missing-risk", "text": "Nobody listed the payment provider"}]
        for entry in data["scores"]:
            entry["assumption"] = ""
        result = prisma.analyse(data)
        self.assertEqual(kinds(result, "MISSING_RISK"), [None])
        self.assertTrue(any("one meeting" in text for text in result["warnings"]))

    def test_wrong_input(self):
        for change in ({"mode": "x"}, {"items": []}, {"factors": []}, {"scale": [1]}, {"escalations": [{"kind": "x", "text": "y"}]}):
            with self.subTest(change), self.assertRaises(prisma.InputError):
                prisma.analyse({**annex_c(), **change})
        data = annex_c()
        data["scores"][0]["score"] = 7
        with self.assertRaises(prisma.InputError):
            prisma.analyse(data)

    def test_markdown_and_csv(self):
        data = annex_c()
        scores = data.pop("scores")
        with tempfile.TemporaryDirectory() as folder:
            model, sheet = Path(folder, "r.json"), Path(folder, "s.csv")
            model.write_text(json.dumps(data), encoding="utf-8")
            sheet.write_text("stakeholder,item,factor,score,assumption\n" + "".join(",".join(map(str, e.values())) + "\n" for e in scores), encoding="utf-8")
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                self.assertEqual(prisma.main(["--input", str(model), "--scores", str(sheet)]), 0)
        text = out.getvalue()
        self.assertIn('"RI-1": [0.71, 0.96]', text)
        self.assertIn("quadrant-4 Q2", text)  # Mermaid's 4 is the bottom right
        self.assertLess(text.index("`RI-3`"), text.index("`RI-2`"))


if __name__ == "__main__":
    unittest.main()
