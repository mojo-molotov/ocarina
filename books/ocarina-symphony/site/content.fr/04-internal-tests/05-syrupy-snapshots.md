---
title: "04.05 — Snapshot testing (syrupy)"
description: "Le snapshot testing d'Ocarina avec syrupy : sérialisation de la sortie de pretty_print_results et results_to_json, comparée aux runs suivants."
weight: 5
date: 2026-05-20
series: ["tests-internes"]
series_order: 5
---

# 04.05&nbsp;—&nbsp;Snapshot testing (`syrupy`)

> `syrupy` est un plugin pytest qui sérialise la sortie d'un test dans un fichier `.ambr` et compare aux runs suivants. Utilisé pour la sortie de `pretty_print_results` et `results_to_json`.

## `.ambr`

```
tests/opinionated/plugins/reports/__snapshots__/
├── test_pretty_print_results.ambr
└── test_results_to_json.ambr
```

Généré et géré par `syrupy`.

## Exemple

```python
# tests/opinionated/plugins/reports/test_pretty_print_results.py
def test_empty_campaign_fully_omitted(snapshot: SnapshotAssertion) -> None:
    """Campaign where every suite is empty is not printed at all."""
    results: TestCycleResults = {
        "Empty campaign": {"Suite A": {}, "Suite B": {}},
        "Active campaign": {"Suite C": {"Test 1": _ok()}},
    }
    assert _run(results) == snapshot
```

`_run` lance `pretty_print_results` et garde les lignes affichées. Voici ce que `syrupy` a enregistré pour ce test&nbsp;:

```
# name: test_empty_campaign_fully_omitted
  list([
    'Active campaign',
    '• Suite C',
    '  › Test 1',
    '    » PASSED',
    '',
    'Test results:',
    '1 PASSED',
  ])
# ---
```

La campagne vide n'apparaît nulle part. C'est ce que le test vérifie, et cela se voit d'un coup d'œil.

Le `snapshot` (fixture de `syrupy`)&nbsp;:

- Premier run&nbsp;→&nbsp;écrit le contenu dans `.ambr`
- Runs suivants&nbsp;→&nbsp;compare. S'il y a une différence, le test échoue.
- `pytest --snapshot-update` (ou `make update-snapshots`)&nbsp;→&nbsp;réécrit les snapshots avec la nouvelle valeur.

## Pourquoi pas direct un `assert out == "Dashboard\n• ..."`

| `assert out == "..."` direct                    | Snapshot                                        |
| ----------------------------------------------- | ----------------------------------------------- |
| Le test doit contenir _toute_ la sortie inline  | La sortie vit dans un fichier dédié             |
| Refactor de la sortie = rewrite le test         | Refactor de la sortie = `make update-snapshots` |
| Mauvaise lisibilité (\n, indentation difficile) | Lisible (le `.ambr` est human-readable)         |
| Pas de différence lisible en cas d'échec        | `syrupy` produit un diff précis                 |

## `make update-snapshots`

```makefile
.PHONY: update-snapshots
update-snapshots:
	@echo "Running tests (only to update snapshots)..."
	-pytest --snapshot-update
```

Quand on change délibérément le format de `pretty_print_results` (par exemple «&nbsp;_passer de `›` à `››`_&nbsp;»), on lance `make update-snapshots` et on reviewe la diff git du `.ambr` pour valider le changement.

## `-` devant `pytest`

Le `-` est une convention Makefile&nbsp;: «&nbsp;_continue même si la commande échoue_&nbsp;». Ici, c'est ce qu'on veut&nbsp;: un test qui échoue _avant_ d'écrire son snapshot ne doit pas empêcher les autres d'écrire le leur. Pour lancer les tests, en revanche, ce tiret est un piège (cf. [`02-cram-prysk.md`](02-cram-prysk.md)).

## `test_results_to_json.py`

```python
def test_nothing_written_when_all_suites_empty(
    tmp_path: Path, snapshot: SnapshotAssertion
) -> None:
    """All campaigns and suites empty → no JSON file created, warning issued."""
    results: TestCycleResults = {
        "Campaign A": {"Suite 1": {}, "Suite 2": {}},
        "Campaign B": {"Suite 3": {}},
    }
    _, logger = _run(results, tmp_path)

    assert not (tmp_path / FIXED_FILENAME).exists()
    assert logger.warning.call_args_list == snapshot
```

Le JSON est comparé après avoir été relu, et non comme un bloc de texte. Seul compte son contenu&nbsp;: changer l'indentation du fichier ne casse aucun test.

## L'avantage majeur du snapshot pour les rapports

Le format de sortie d'un rapport est un **contrat**&nbsp;: un parseur en aval peut le lire. Le snapshot capture le contrat _exact_&nbsp;: si quelqu'un change la sortie par mégarde, le test échoue.

C'est plus solide que d'écrire `assert "PASSED" in out and "FAILED" in out` (qui passerait silencieusement à une refonte complète du format).

## Tests qui _ne sont pas_ des snapshots

Tout ce qui n'est pas de la sortie formatée&nbsp;: on garde des assertions normales.

Le snapshot est réservé à&nbsp;:

- `pretty_print_results` (sortie ANSI hiérarchique).
- `results_to_json` (JSON structuré).

Le DOCX n'est pas snapshot-é (trop volumineux, format binaire), mais `test_docx_tests_proofs.py` vérifie qu'**un fichier valide est produit** et qu'**il contient certaines strings clés**.
