---
title: "02.05.03 — TestFlow[Driver] — politique de rejeu"
description: "TestFlow[Driver] : la politique de rejeu d'Ocarina, boucle de retries avec driver propre à chaque tentative et backoff linéaire."
weight: 3
date: 2026-05-20
series: ["orchestration"]
series_order: 3
tags: ["ocarina"]
---

# 02.05.03&nbsp;—&nbsp;`TestFlow[Driver]`&nbsp;—&nbsp;politique de rejeu

> Fichier source&nbsp;: [`src/ocarina/dsl/testing/internals/test_flow.py`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/dsl/testing/internals/test_flow.py)
>
> **Responsabilité unique**&nbsp;: pour un seul `Test`, exécuter la boucle de rejeu, acquérir un driver propre à chaque tentative, et appliquer la politique de backoff.

## Pourquoi un niveau intermédiaire entre `TestSuite` et `TestExecutor`

| Niveau         | Ne sait pas                                                        |
| -------------- | ------------------------------------------------------------------ |
| `TestExecutor` | Le rejeu, la pool de drivers                                       |
| **`TestFlow`** | La concurrence entre les tests, l'agrégation au niveau de la suite |
| `TestSuite`    | L'exécution d'une tentative, le rejeu                              |

La séparation est _vraiment stricte_. `TestFlow` est le seul à connaître à la fois la pool et la politique de rejeu, et tout son travail consiste à _combiner_ les deux.

## Code

Seul l'essentiel est montré ici&nbsp;: les arguments répétés et les messages de log sont abrégés.

```python
def run(self, test: Test[Driver], *, tags: Tags = frozenset()) -> RecordedResult:
    max_attempts = 1 + self._max_retries
    setup_failures = 0
    last_steps_count = -1
    last_result = None
    attempts: list[Attempt] = []

    taxonomy = (self._cycle_name, self._campaign_name, self._suite_name, test.name)
    logger_with_taxonomy = self._create_logger().set_domain_taxonomy(taxonomy)
    logger_without_taxonomy = self._create_logger()

    for attempt in range(1, max_attempts + 1):
        self._act_counter.reset()
        # ... on dit aux loggers de quel test et de quelle tentative il s'agit ...

        try:
            with self._drivers_pool.acquire() as driver:
                outcome = self._executor.execute(test, driver=driver, ...)
        except DriverDiedError as exc:
            ...  # le driver n'a pas démarré, cf. plus bas

        if outcome.skipped:
            return RecordedResult(None, -1, test.test_id, tags=tags, copy=test.copy)

        will_retry = outcome.should_retry and attempt < max_attempts
        attempts.append(self._record(attempt, error=outcome.error, retried=will_retry, ...))

        if outcome.setup_failed:
            setup_failures += 1

        last_result = outcome.result
        last_steps_count = outcome.steps_count

        if will_retry:
            logger_with_taxonomy.cleanup()
            time.sleep(attempt)
            continue

        break

    if setup_failures >= max_attempts:
        ...  # le setup n'a jamais marché, cf. plus bas

    self._act_counter.reset()
    return RecordedResult(
        last_result, last_steps_count, test.test_id,
        attempts=attempts, tags=tags, copy=test.copy,
    )
```

## Anatomie ligne par ligne

### Calcul du nombre total de tentatives

```python
max_attempts = 1 + self._max_retries
```

`_max_retries` est passé au constructeur et vaut 8 par défaut. Un test a donc droit à 9 tentatives. La Mélodie y fait référence&nbsp;: «&nbsp;_9 vies, comme un chat_ 🐱&nbsp;» dans le chapitre «&nbsp;_Premiers obstacles du monde réel_&nbsp;».

### Construction des deux loggers _une seule fois_

```python
taxonomy = (cycle, campaign, suite, test_name)
logger_with_taxonomy = self._create_logger().set_domain_taxonomy(taxonomy)
logger_without_taxonomy = self._create_logger()
```

Les deux loggers sont **construits une seule fois** pour toutes les tentatives. Entre deux tentatives, c'est `logger.cleanup()` qui remet le fichier à zéro (voir plus bas).

### Boucle principale

```python
for attempt in range(1, max_attempts + 1):
    self._act_counter.reset()
    with self._drivers_pool.acquire() as driver:
        outcome = self._executor.execute(...)
```

- **`act_counter.reset()`** avant chaque tentative, pour ne pas compter les pas de test de la précédente.
- **`with pool.acquire() as driver`**&nbsp;: un driver _frais_ par tentative. Le `with` garantit qu'il est fermé à la sortie, même en cas d'exception.
- **`executor.execute(...)`** s'occupe de tout le reste.

### Et si le driver ne démarre pas&nbsp;?

Le navigateur peut mourir avant même que le test ait commencé. Dans ce cas, c'est `acquire()` qui lève un `DriverDiedError`&nbsp;:

```python
except DriverDiedError as exc:
    will_retry = attempt < max_attempts
    # ... un avertissement dans le log, puis attempts.append(...) ...
    if will_retry:
        logger_with_taxonomy.cleanup()
        time.sleep(attempt)
        continue
    # ... un dernier avertissement ...
    return RecordedResult(None, -1, test.test_id, attempts=attempts, tags=tags, copy=test.copy)
```

Un driver n'est jamais réutilisé, donc le suivant a toutes ses chances&nbsp;: on rejoue. Si aucune tentative n'obtient de driver, le test est **SKIPPED**, et pas FAILED, puisqu'il n'a jamais pu tourner.

### Que faire après une tentative&nbsp;?

```python
if outcome.skipped:
    return RecordedResult(None, -1, test.test_id, tags=tags, copy=test.copy)

will_retry = outcome.should_retry and attempt < max_attempts
attempts.append(self._record(...))

if outcome.setup_failed:
    setup_failures += 1

last_result = outcome.result
last_steps_count = outcome.steps_count

if will_retry:
    logger_with_taxonomy.cleanup()
    time.sleep(attempt)
    continue

break
```

| Cas                                                  | Comportement                                                                                                   |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `outcome.skipped` (par exemple `Test(skipped=True)`) | On s'arrête là et on retourne `(None, -1, test_id)`, sans rejeu.                                               |
| `outcome.setup_failed`                               | On incrémente `setup_failures`. Un `setup` qui échoue demande toujours un rejeu, donc on passe au cas suivant. |
| `will_retry`                                         | On vide le log (`logger.cleanup()`), on attend (`time.sleep(attempt)`), puis on recommence avec `continue`.    |
| sinon                                                | `break`&nbsp;: le test a réussi, ou bien il a échoué pour de bon.                                              |

Dans tous les cas sauf le premier, la tentative est notée dans `attempts` avant que son log soit effacé. Ce qu'on y note est expliqué dans [`09-attempts-and-failure-causes.md`](09-attempts-and-failure-causes.md).

### Backoff linéaire `time.sleep(attempt)`

| Tentative ratée | Attente avant la suivante |
| --------------- | ------------------------- |
| 1               | 1s                        |
| 2               | 2s                        |
| 3               | 3s                        |
| 4               | 4s                        |
| 5               | 5s                        |
| 6               | 6s                        |
| 7               | 7s                        |
| 8               | 8s                        |

Il n'y a que huit attentes pour neuf tentatives, puisque rien ne suit la dernière. Au total, dans le pire des cas&nbsp;: `1+2+3+4+5+6+7+8 = 36s`, sans compter le temps d'exécution des tests eux-mêmes.

Pourquoi **linéaire** plutôt qu'**exponentiel** (`2^attempt`)&nbsp;? Parce que dans le pire des cas, on attendrait `2+4+8+16+32+64+128+256 = 510s`, soit plus de huit minutes, pour un seul test.

### Quand le `setup` échoue à chaque fois

```python
if setup_failures >= max_attempts:
    msg = (
        f"{test.name} — Skipped: setup failed on all"
        f" {max_attempts} attempts. Fix the setup before retrying."
    )
    logger_with_taxonomy.warning(msg)
    return RecordedResult(None, -1, test.test_id, attempts=attempts, tags=tags, copy=test.copy)
```

Si `setup()` a échoué à **chaque** tentative, le test est **SKIPPED**, pas FAILED. On ne peut pas en conclure que l'application est cassée, seulement que **le test n'a pas pu être exécuté**. Le message dit donc quoi faire&nbsp;: _corriger le setup_.

C'est un détail, mais il évite de confondre un problème d'_infrastructure_ avec une vraie régression.

## Le résultat, et ce qu'il transporte

`TestFlow` remonte à `TestSuite` un triplet&nbsp;:

```python
type TestSuiteResult = tuple[TestResult, _TestStepsCount, TestId]
```

- `TestResult`&nbsp;: `Ok`, `Fail`, ou `None` si le test a été _skippé_.
- `_TestStepsCount`&nbsp;: `int`, qui vaut `-1` si le test a été _skippé_.
- `TestId`&nbsp;: `str`.

Mais il fallait aussi transmettre les tentatives et les tags. Ajouter un élément au triplet aurait cassé tout le code qui écrit `outcome, _, _ = result`. Depuis la version qui suit la `1.1.14`, `TestFlow` retourne donc un `RecordedResult`&nbsp;: c'est toujours un triplet, avec trois attributs en plus.

```python
class RecordedResult(tuple["TestResult", int, "TestId"]):
    attempts: tuple[Attempt, ...]
    tags: Tags
    copy: TestCopy | None
```

On le déballe comme avant. Pour lire le reste, on passe par trois petites fonctions, qui acceptent aussi un triplet ordinaire&nbsp;:

```python
outcome, steps_count, test_id = result   # exactement comme avant

attempts_of(result)                      # () pour un triplet ordinaire
tags_of(result)
copy_of(result)
```

## Pourquoi `logger.cleanup()` avant le rejeu

On s'en fout d'avoir neuf fichiers de log pour un seul test. `cleanup` vide donc le fichier courant à chaque rejeu, plutôt que d'en empiler un de plus, et le rapport DOCX ne contient que le log de la dernière tentative.

Jusqu'à la `1.1.14`, le log d'une tentative ratée disparaissait avec ce ménage, et il ne restait que le terminal pour constater la flakiness. Maintenant, `TestFlow` en garde une copie dans l'`Attempt` juste avant d'appeler `cleanup`. Le fichier est vidé, mais son contenu se retrouve dans les rapports.

Pour le `PrintLogger`, `cleanup` ne fait rien.

## Tableau récapitulatif des paramètres `__init__`

```python
def __init__(
    self,
    *,
    executor: TestExecutor[Driver],
    drivers_pool: WebDriversPool[Driver],
    create_logger: Thunk[ILogger],
    act_counter: ActCounter,
    cycle_name: str,
    campaign_name: str,
    suite_name: str,
    max_retries: int = _DEFAULT_MAX_RETRIES,   # 8
    is_infra_crash: IsInfraCrash | None = None,
) -> None: ...
```

| Paramètre                                   | D'où il vient                                                                                                                               | À quoi il sert                                                                     |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `executor`                                  | Construit par `TestSuite._build_flow()`, avec `create_logger`, `take_screenshot`, `act_counter`, `transient_errors` et `autoscreen_on_fail` | Exécuter une tentative.                                                            |
| `drivers_pool`                              | Construit côté projet (`create_selenium_drivers_pool`)                                                                                      | Obtenir des drivers frais.                                                         |
| `create_logger`                             | _Thunk_ qui retourne un nouveau logger                                                                                                      | Construire les deux loggers, _une seule fois_.                                     |
| `act_counter`                               | `ThreadsBasedActCounter()`, propre à chaque thread                                                                                          | Compter les `act` exécutés.                                                        |
| `cycle_name`, `campaign_name`, `suite_name` | Transmis par `TestSuite`                                                                                                                    | Construire la taxonomie pour le `FileLogger`.                                      |
| `max_retries`                               | Réglé par projet avec `TestSuite(max_retries_per_test=...)`                                                                                 | 8 par défaut, donc 9 vies.                                                         |
| `is_infra_crash`                            | Fourni par la pool, donc par l'adapter Selenium ou Playwright                                                                               | Reconnaître un navigateur mort, pour classer l'échec. Ne décide jamais d'un rejeu. |
