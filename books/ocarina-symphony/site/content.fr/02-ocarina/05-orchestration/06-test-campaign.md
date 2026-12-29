---
title: "02.05.06 — TestCampaign[Driver]"
description: "TestCampaign[Driver] : l'exécution ordonnée d'une séquence de suites partageant une config de workers, avec le drapeau campaign_has_failed."
weight: 6
date: 2026-05-20
series: ["orchestration"]
series_order: 6
tags: ["ocarina", "parallelisation"]
---

# 02.05.06&nbsp;—&nbsp;`TestCampaign[Driver]`

> Fichier source&nbsp;: [`src/ocarina/dsl/testing/oc_test_campaign.py`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/dsl/testing/oc_test_campaign.py)
>
> **Responsabilité unique**&nbsp;: exécuter une **séquence de suites** dans l'ordre, partager une config de workers, et déclarer `campaign_has_failed`.

## Code

```python
class TestCampaign[Driver]:
    def __init__(
        self,
        *,
        name: str,
        suites: Sequence[TestSuite[Driver]],
        max_workers: int,
        saturate_workers: bool | None = None,
        tags: Iterable[str] = (),
    ) -> None:
        validate_test_suites_names(suites=suites, name="suites").execute().raise_if_invalid()

        self.name = name
        self._suites = suites
        self._results: TestCampaignResults = {}
        self._max_workers = max_workers
        self._saturate_workers = saturate_workers
        self.tags = as_tags(tags)

        for suite in self._suites:
            suite._campaign_name = self.name
            suite._campaign_tags = self.tags

    def run_all(
        self, *, skip_all: bool = False, saturate_workers: bool = True
    ) -> TestCampaignResults:
        self._results.clear()

        resolved_saturate_workers = (
            self._saturate_workers
            if self._saturate_workers is not None
            else saturate_workers
        )

        if skip_all:
            for suite in self._suites:
                self._results[suite.name] = suite.skip_all()
            return self._results

        for suite in self._suites:
            self._results[suite.name] = suite.run(
                max_workers=self._max_workers,
                saturate_workers=resolved_saturate_workers,
            )

        return self._results


def campaign_has_failed(results: TestCampaignResults) -> bool:
    return any(
        is_test_result_fail(outcome)
        for campaign_results in results.values()
        for outcome, _, _ in campaign_results.values()
    )
```

## Anatomie

### Garde-fou au constructeur

```python
validate_test_suites_names(suites=suites, name="suites").execute().raise_if_invalid()
```

→ Les noms de suites de la campagne doivent être uniques&nbsp;— de façon insensible à la casse depuis `1.1.10` (NFC + casefold). Levé _dès la construction_.

### La campagne donne son nom et ses tags aux suites

```python
for suite in self._suites:
    suite._campaign_name = self.name
    suite._campaign_tags = self.tags
```

On écrit directement dans la suite, et c'est volontaire. Son nom servira à `TestFlow` pour construire la taxonomie `(cycle, campaign, suite, test_name)`. Ses tags s'ajoutent à ceux de chaque test&nbsp;: une campagne qui porte le tag `smoke` le donne à tous les siens, sans qu'on ait à le répéter partout.

### Séquentialité

```python
for suite in self._suites:
    self._results[suite.name] = suite.run(
        max_workers=self._max_workers,
        saturate_workers=resolved_saturate_workers,
    )
```

Une suite après l'autre. La parallélisation vit dans une suite, pas entre les suites.  
→ La séquentialité inter-suites est un invariant de design, pas une limitation.

### `max_workers` se règle au niveau de la campagne

`max_workers` est défini une seule fois, pour toutes les suites de la campagne. On ne veut pas qu'une suite «&nbsp;_riche_&nbsp;» ait plus de workers qu'une suite «&nbsp;_pauvre_&nbsp;». Et si un projet a besoin de réglages différents, il peut répartir ses tests entre plusieurs campagnes (ex. une campagne «&nbsp;_smoke_&nbsp;» avec 2 workers, une «&nbsp;_load_&nbsp;» avec 8).

### `skip_all=True`

```python
self._results[suite.name] = suite.skip_all()
```

Aucun test n'est lancé, et chacun reçoit le résultat `(None, -1, test_id)`, avec ses tags.

1. **`None`**, parce qu'on **ne peut dire** ni Ok, ni Fail. Un test qui n'a pas tourné a droit à une troisième valeur.
2. **`-1`** pour le nombre de pas de test, parce que c'est une valeur impossible. On ne risque donc pas de la confondre avec un vrai compte.
3. **`test_id`** conservé pour le rapport.

C'est ce que demande `TestCycle` quand un smoke a échoué&nbsp;: toutes les campagnes principales finissent en SKIPPED.

## `campaign_has_failed`

```python
def campaign_has_failed(results: TestCampaignResults) -> bool:
    return any(
        is_test_result_fail(outcome)
        for campaign_results in results.values()
        for outcome, _, _ in campaign_results.values()
    )
```

1. `results.values()` itère sur les `TestSuiteResults` (un par suite).
2. `campaign_results.values()` itère sur les `TestSuiteResult` (un par test dans la suite).
3. `outcome, _, _` déballe `(TestResult, steps_count, test_id)`.

`any` s'arrête au premier `Fail` trouvé.

## Quand `TestCycle` appelle-t-il `campaign_has_failed`&nbsp;?

```python
def _run_smoke(*, fail_fast: bool) -> bool:
    failed = False
    for campaign in self._smoke_campaigns:
        results = campaign.run_all(skip_all=failed if fail_fast else False, ...)
        self._results[campaign.name] = results
        if campaign_has_failed(results):
            failed = True
    return failed
```

`campaign_has_failed` est utilisé **uniquement** par `TestCycle` pour savoir s'il faut _skipper_ les campagnes principales.

## Tableau récapitulatif

| Aspect                   | `TestCampaign`                                                 |
| ------------------------ | -------------------------------------------------------------- |
| Concurrence inter-suites | Aucune&nbsp;: une suite après l'autre                          |
| Concurrence intra-suites | C'est `TestSuite` qui s'en charge, avec une ThreadPool         |
| `max_workers`            | Une seule valeur partagée                                      |
| `saturate_workers`       | Cascade `bootstrap > campaign > suite` (le plus profond gagne) |
