---
title: "02.05.05 — Saturation des workers"
description: "La saturation des workers : le clonage aléatoire des tests d'une suite jusqu'au nombre de workers, pour que les succès ne doivent rien au hasard."
weight: 5
date: 2026-05-20
series: ["orchestration"]
series_order: 5
tags: ["ocarina", "parallelisation"]
---

# 02.05.05&nbsp;—&nbsp;Saturation des workers

> Mécanisme propre à Ocarina&nbsp;: si une suite a moins de tests que de workers disponibles, **on clone aléatoirement** des tests jusqu'à atteindre le nombre de workers. Les copies sont renommées `[COPY 1] <name>`, `[COPY 2] <name>`, etc.

## Pourquoi

La Mélodie formalise la motivation dans le chapitre «&nbsp;_Premiers obstacles du monde réel_&nbsp;»&nbsp;:

> Son option `saturate_workers` permet de forcer du clonage aléatoire de tests à l'intérieur d'une suite.
>
> Dès lors qu'il y a plus de _workers_ disponibles dans la _DriversPool_ que de tests à exécuter dans une suite, Ocarina va alors cloner les tests aléatoirement, démarrer tous les drivers, et tous leur assigner un test à effectuer.

Et la finalité&nbsp;:

> Au-delà des problématiques de concurrence, ce mécanisme de clonage vise également à s'assurer que les tests en succès ne doivent rien au hasard. Cet effet est amplifié par le degré de scaling horizontal et le nombre de workers impliqués.

Deux bénéfices distincts&nbsp;:

1. **Détection des _heisenbugs_ de concurrence**. Une _race condition_ a plus de chances de se manifester quand le même test tourne N fois en même temps.
2. **Anti-hasard**. Un test qui réussit N fois en même temps ne réussit pas _par chance_.

## Code

```python
def _prepare_tests_for_saturated_threading(
    self, max_workers: int
) -> Sequence[Test[Driver]]:
    base_tests = list(self._tests)

    if len(base_tests) == 0:
        return base_tests

    extra_tests: list[Test[Driver]] = []
    copy_counters: dict[str, int] = {}

    rng = derive_rng(self._cycle_name, self._campaign_name, self.name, "copies")
    for _ in range(max_workers - len(base_tests)):
        original = rng.choice(base_tests)
        copy_counters.setdefault(original.name, 0)
        copy_counters[original.name] += 1

        cloned = copy.copy(original)
        space = " " if self._put_space_after_copy_indicator else ""
        number = copy_counters[original.name]
        indicator = f"[{self._copy_indicator}{space}{number}]"
        cloned.name = f"{indicator} {original.name}"
        cloned.copy = TestCopy(number=number, indicator=indicator)
        extra_tests.append(cloned)

    return base_tests + extra_tests
```

1. **Liste de base**&nbsp;: conversion en `list` (mutation).
2. **Rien à cloner si la suite est vide**&nbsp;: `--only`, `--exclude` ou `--tag` ont pu écarter tous ses tests.
3. **Boucle** `max_workers - len(base_tests)`&nbsp;:
   - **`rng.choice(base_tests)`**&nbsp;: sélection aléatoire (un même test peut être cloné plusieurs fois).
   - **`copy.copy(original)`**&nbsp;: une copie superficielle. La copie et l'original partagent la même factory de scénario, mais chacun a son `name`. On peut se le permettre grâce à l'IoC, et parce que les scénarios sont conçus pour être **idempotents**.
   - **Renommage**&nbsp;: `[COPY 1] <name>`, `[COPY 2] <name>`. Chaque test a son propre compteur.
   - **Étiquetage**&nbsp;: `cloned.copy` retient le numéro de la copie.
4. **Retour**&nbsp;: `base + extras`.

### Reconnaître une copie

Comment un rapport sait-il que `[COPY 1] Login` est une copie, et non un test qui s'appelle vraiment comme ça&nbsp;? Il pourrait lire le nom, mais le préfixe est réglable, et rien n'interdit d'écrire un test dont le nom commence par un crochet.

La suite le dit donc clairement, avec un `TestCopy`&nbsp;:

```python
@final
@dataclass(frozen=True, slots=True, kw_only=True)
class TestCopy:
    number: int       # 1 pour la première copie
    indicator: str    # "[COPY 1]", tel qu'il apparaît dans le nom
```

On le retrouve sur le résultat, avec `copy_of(result)`. La fonction retourne `None` pour l'original.

Notes&nbsp;:

- **`derive_rng`**&nbsp;: le générateur vient de la graine du run et du nom de la suite, donc `--seed` retire les mêmes copies. Pas besoin d'un hasard cryptographique, juste de la variation.
- **`copy.copy(original)`** suffit. `copy.deepcopy` serait excessif&nbsp;: on veut juste un nouveau wrapper avec un autre `name`, pas dupliquer la factory de scénario. C'est très léger, et ça marche.

## `saturate_workers`

Le paramètre `saturate_workers` peut être réglé à **trois endroits** différents&nbsp;:

| Niveau         | Source                               | Effet                                 |
| -------------- | ------------------------------------ | ------------------------------------- |
| `bootstrap`    | `bootstrap(saturate_workers=...)`    | Valeur par défaut, pour tout le cycle |
| `TestCampaign` | `TestCampaign(saturate_workers=...)` | Surcharge le `bootstrap`              |
| `TestSuite`    | `TestSuite(saturate_workers=...)`    | Surcharge la campagne                 |

Règle&nbsp;: **le plus profond gagne**. Tiré de la Mélodie&nbsp;:

> Il est aussi possible de l'activer ou de la désactiver individuellement, soit au niveau d'une suite, soit au niveau d'une campagne. En cas de contradiction, c'est l'élément le plus profond de l'arborescence qui a le dernier mot. Par exemple, si une campagne dit de désactiver l'option, mais qu'une suite dit de l'activer, alors la suite prend la priorité.

Mécaniquement, dans `TestSuite.run`&nbsp;:

```python
resolved_saturate_workers = (
    self._saturate_workers
    if self._saturate_workers is not None
    else saturate_workers
)
```

Si la suite a un `_saturate_workers` non-None (set explicite à `True` ou `False`), on l'utilise. Sinon, on prend la valeur transmise par la campagne (qui suit la même règle face au bootstrap).

## Cas d'usage&nbsp;: révéler des problèmes de concurrence

Une suite avec **un seul test** + `--workers 3` + `saturate_workers=True`&nbsp;:

```
base_tests = [test_login]                 # 1 test
max_workers = 3
extras = [
    [COPY 1] test_login,                  # même factory, autre wrapper
    [COPY 2] test_login,                  # idem
]
tests = [test_login, [COPY 1] test_login, [COPY 2] test_login]
```

Les trois tests sont répartis sur trois drivers _parallélisés_. Si `test_login` a une _race condition_ (par exemple un cache local qui n'est pas _thread-safe_), elle finit par se montrer.

## Cas d'usage&nbsp;: maximiser le ciblage

La Mélodie mentionne&nbsp;:

> Il est possible de temporairement créer une suite avec seulement un test pour maximiser le ciblage.

Pattern&nbsp;: on **isole** un test problématique dans sa propre suite, on règle `--workers N`, on laisse `saturate_workers=True`. On clone N copies du test, on bombarde, on voit ce qui sort.

## Cas d'usage&nbsp;: tests data-driven déjà nombreux

Si une suite a déjà 12 tests data-driven et `--workers 3`, **pas de saturation**&nbsp;: `12 > 3`, on a déjà plus de tests que de workers, la boucle ne fait rien.

```python
for _ in range(max_workers - len(base_tests)):   # range(3 - 12) = range(-9) = empty
    ...
```

## `[COPY 1]`, `[COPY 2]`, … vs `[+1]`, `[+2]`, …

Le `copy_indicator` est paramétrable&nbsp;:

```python
TestSuite(
    copy_indicator="+",
    put_space_after_copy_indicator=False,
    ...
)
```

→ Les copies seraient nommées `[+1] <name>`, `[+2] <name>`. C'est ce que fait l'adapter projet `ocarina-example` pour des logs plus compacts (cf. [`../../07-ocarina-example/02-adapters.md`](../../07-ocarina-example/02-adapters.md)).

## La CI le note explicitement

Le `CLAUDE.md` d'`ocarina-with-ai-example`&nbsp;:

> With `--workers N`, Ocarina duplicates single-test suites up to N times to flush concurrency hazards (race conditions, session cleanup, driver reuse). The `[COPY N]` annotations are not noise&nbsp;—&nbsp;they confirm the saturation framework is active. Expect them on small smoke suites; this is a feature.
