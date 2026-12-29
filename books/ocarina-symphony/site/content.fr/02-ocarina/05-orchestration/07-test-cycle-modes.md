---
title: "02.05.07 — TestCycle[Driver] + modes"
description: "TestCycle[Driver] : l'orchestration des campagnes smoke puis main, avec deux modes de gestion d'échec des tests smoke."
weight: 7
date: 2026-05-20
series: ["orchestration"]
series_order: 7
tags: ["ocarina"]
---

# 02.05.07&nbsp;—&nbsp;`TestCycle[Driver]` + modes

> Fichier source&nbsp;: [`src/ocarina/dsl/testing/oc_test_cycle.py`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/dsl/testing/oc_test_cycle.py)
>
> **Responsabilité unique**&nbsp;: orchestrer les campagnes _smoke_ puis _main_, et appliquer un mode de gestion d'échec des smoke.

## Deux modes

```python
type Mode = Literal[
    "fail-fast-on-first-smoke-campaigns-sequence-fail",
    "wait-for-all-smoke-tests",
]
```

| Mode                                                            | Comportement                                                                                                 |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `fail-fast-on-first-smoke-campaigns-sequence-fail` (par défaut) | Dès qu'une campagne de smoke échoue, les **suivantes** sont _skippées_.                                      |
| `wait-for-all-smoke-tests`                                      | **Toutes** les campagnes de smoke s'exécutent. Si _au moins une_ échoue, les campagnes _main_ sont skippées. |

| Cas                                                                           | Mode                                                 |
| ----------------------------------------------------------------------------- | ---------------------------------------------------- |
| Smoke par dépendance (par exemple&nbsp;: "login" puis "dashboard accessible") | `fail-fast` (si login échoue, dashboard est inutile) |
| Smoke indépendants (par exemple&nbsp;: "homepage" + "API ping")               | `wait-for-all` (on veut voir les deux)               |

`fail-fast` est le mode par défaut, parce que c'est le cas le plus fréquent.

## Code

```python
@final
class TestCycle[Driver]:
    def __init__(
        self,
        *,
        name: str,
        campaigns: Sequence[TestCampaign[Driver]],
        smoke_tests_campaigns: Sequence[TestCampaign[Driver]] | None = None,
        mode: Mode | None = None,
    ) -> None:
        if mode is None:
            mode = "fail-fast-on-first-smoke-campaigns-sequence-fail"

        smoke_campaigns = smoke_tests_campaigns or []
        all_campaigns = [*smoke_campaigns, *campaigns]

        for campaign in all_campaigns:
            for suite in campaign._suites:
                chain_validations(
                    validate_test_cycle_name(cycle_name=name, name="test_cycle"),
                    validate_campaigns_names(campaigns=all_campaigns, name="all campaigns (smoke + deep tests)"),
                    validate_test_suites_names(suites=campaign._suites, name="suites"),
                    validate_test_runners_names(tests=suite._tests, name="tests"),
                ).execute().raise_if_invalid()

        self.name = name
        self._campaigns = campaigns
        self._smoke_campaigns = smoke_campaigns
        self._results: TestCycleResults = {}
        self._mode = mode

        # Injection du nom de cycle dans toutes les suites
        for campaign in self._campaigns:
            for suite in campaign._suites:
                suite._cycle_name = name
        for smoke_campaign in self._smoke_campaigns:
            for suite in smoke_campaign._suites:
                suite._cycle_name = name


    def run_all(self, *, saturate_workers: bool = True) -> TestCycleResults:
        self._results.clear()

        # suites = toutes les suites, smoke et main
        if any(suite.has_tag_filter for suite in suites) and not any(
            suite.test_names_and_ids for suite in suites
        ):
            raise NoTestSelectedError(f"{self.name}: no test has any of the requested tags.")

        def _run_smoke(*, fail_fast: bool) -> bool:
            failed = False
            for campaign in self._smoke_campaigns:
                results = campaign.run_all(
                    skip_all=failed if fail_fast else False,
                    saturate_workers=saturate_workers,
                )
                self._results[campaign.name] = results
                if campaign_has_failed(results):
                    failed = True
            return failed

        dispatch: dict[Mode, Thunk[bool]] = {
            "fail-fast-on-first-smoke-campaigns-sequence-fail":
                lambda: _run_smoke(fail_fast=True),
            "wait-for-all-smoke-tests":
                lambda: _run_smoke(fail_fast=False),
        }

        skip_all = dispatch[self._mode]()

        for campaign in self._campaigns:
            self._results[campaign.name] = campaign.run_all(
                skip_all=skip_all, saturate_workers=saturate_workers
            )

        return self._results


def has_test_cycle_failed(results: TestCycleResults) -> bool:
    return any(
        is_test_result_fail(outcome)
        for campaigns in results.values()
        for tests in campaigns.values()
        for outcome, _, _ in tests.values()
    )
```

## Invariants de construction

```python
chain_validations(
    validate_test_cycle_name(cycle_name=name, name="test_cycle"),
    validate_campaigns_names(campaigns=all_campaigns, name="..."),
    validate_test_suites_names(suites=campaign._suites, name="suites"),
    validate_test_runners_names(tests=suite._tests, name="tests"),
).execute().raise_if_invalid()
```

1. **`name`** est un nom de cycle valide (cross-OS filename).
2. **Noms uniques + valides** parmi toutes les campagnes (smoke + main).
3. **Noms uniques + valides** parmi les suites de chaque campagne.
4. **Noms uniques + valides** parmi les tests de chaque suite.

Depuis `1.1.10`, l'unicité des noms aux trois niveaux est insensible à la casse (NFC + casefold).

Tout cela est vérifié _à la construction_. Un nom invalide ou en double se voit donc immédiatement, avant le premier test.

## Un tag que personne ne porte

On lance la CI avec `--tag smok`. Il manque une lettre, donc aucun test ne correspond. Que doit-il se passer&nbsp;?

Un run sans test n'a aucun échec. Si on le laissait aller au bout, la CI annoncerait un succès alors que rien n'a été vérifié, et la faute de frappe pourrait rester là pendant des mois. `run_all` commence donc par compter les tests qui restent. S'il n'y en a plus un seul dans tout le cycle, il lève un `NoTestSelectedError`&nbsp;:

```
NoTestSelectedError: e2e: no test has any of the requested tags.
```

Une suite vide n'est pas un problème tant qu'il reste des tests ailleurs&nbsp;: c'est même ce qui arrive presque à chaque fois qu'on filtre.

## Le choix du mode, dans une table

```python
dispatch: dict[Mode, Thunk[bool]] = {
    "fail-fast-on-first-smoke-campaigns-sequence-fail":
        lambda: _run_smoke(fail_fast=True),
    "wait-for-all-smoke-tests":
        lambda: _run_smoke(fail_fast=False),
}

skip_all = dispatch[self._mode]()
```

Pattern fonctionnel&nbsp;: on indexe une table de _thunks_ par la valeur du `Literal`. En théorie, le type checker pourrait vérifier que la table couvre toutes les valeurs du `Literal`.

> ⚠️ **Limite Python actuelle**&nbsp;: à l'heure où l'on écrit ces lignes, le type checker Python **ne vérifie pas réellement** l'exhaustivité de ce pattern (ce qu'on aurait en TypeScript avec un `Record<Mode, ...>` exhaustif). C'est une **limitation acceptée**. Si l'on ajoute une valeur au `Literal` et qu'on oublie de l'ajouter à la table, mypy ne dira rien (c'est ballot). Le `match` de Python ne fait pas mieux.&nbsp;:'(

## _Flux complet_ d'un cycle

```
TestCycle.run_all(saturate_workers=True)
       │
       ▼
   dispatch[mode]()                           ▶︎  _run_smoke(fail_fast=<bool>)
       │
       │  for campaign in self._smoke_campaigns :
       │     results = campaign.run_all(skip_all=failed if fail_fast else False, ...)
       │           │
       │           ▼
       │     pour chaque suite :
       │       suite.run(max_workers=...) → dict[test_name -> TestSuiteResult]
       │
       │     self._results[campaign.name] = results
       │     if campaign_has_failed(results) :
       │         failed = True
       │
       └─ return failed   →  skip_all
       │
       ▼
   for campaign in self._campaigns :
       results = campaign.run_all(skip_all=skip_all, ...)
       self._results[campaign.name] = results
       │
       ▼
   return self._results
```

## `has_test_cycle_failed`

```python
def has_test_cycle_failed(results: TestCycleResults) -> bool:
    return any(
        is_test_result_fail(outcome)
        for campaigns in results.values()
        for tests in campaigns.values()
        for outcome, _, _ in tests.values()
    )
```

1. `results.values()`&nbsp;: itère sur les `TestCampaignResults` (un par campagne).
2. `campaigns.values()`&nbsp;: itère sur les `TestSuiteResults` (un par suite).
3. `tests.values()`&nbsp;: itère sur les `TestSuiteResult` (un par test).

La recherche s'arrête au premier `Fail` trouvé.

C'est ce que le `main.py` de l'utilisateur appelle dans son `post_exec`&nbsp;:

```python
def _post_exec(results: TestCycleResults) -> None:
    print()
    pretty_print_results(results, with_colors=True)
    if has_test_cycle_failed(results):
        sys.exit(1)
```

## Pourquoi `mode` est facultatif

Le mode par défaut, `"fail-fast-..."`, convient dans la plupart des cas.

L'exemple `ocarina-example` utilise `wait-for-all-smoke-tests` parce qu'il a deux campagnes smoke (`global_smoke_tests` + `corsicamon_smoke`) qui sont _indépendantes_&nbsp;: si les deux échouent, on veut le savoir tout de suite.

L'exemple `ocarina-with-ai-example` garde le mode par défaut (fail-fast), parce qu'il n'a qu'une campagne smoke (`prerequisites`).
