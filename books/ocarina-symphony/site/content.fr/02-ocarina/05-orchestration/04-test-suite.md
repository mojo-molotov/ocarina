---
title: "02.05.04 — TestSuite[Driver] — moteur parallélisé"
description: "TestSuite[Driver] : le moteur parallélisé d'Ocarina, exécution concurrente des tests, saturation des workers, filtrage par IDs et invariants pré-exécution."
weight: 4
date: 2026-05-20
series: ["orchestration"]
series_order: 4
tags: ["ocarina", "parallelisation"]
---

# 02.05.04&nbsp;—&nbsp;`TestSuite[Driver]`&nbsp;—&nbsp;moteur parallélisé

> Fichier source&nbsp;: [`src/ocarina/dsl/testing/oc_test_suite.py`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/dsl/testing/oc_test_suite.py)
>
> **Responsabilité unique**&nbsp;: exécuter une séquence de `Test` avec plusieurs workers. La suite s'occupe aussi de la _saturation_, du filtrage par IDs et par tags, et vérifie les invariants avant de commencer.

## Constructeur

```python
def __init__(
    self,
    *,
    name: str,
    tests: Sequence[Test[Driver]],
    create_logger: Thunk[ILogger],
    drivers_pool: WebDriversPool[Driver],
    take_screenshot: ITakeScreenshot[Driver],
    act_counter: ActCounter | None = None,
    transient_errors: tuple[type[Exception], ...] = (),
    copy_indicator: str = "COPY",
    put_space_after_copy_indicator: bool = True,
    max_retries_per_test: int | None = None,
    autoscreen_on_fail: bool = False,
    saturate_workers: bool | None = None,
    only_ids: Iterable[str] = (),
    exclude_ids: Iterable[str] = (),
    tags: Iterable[str] = (),
    only_tags: Iterable[str] = (),
) -> None:
    self._guards_on_invoke(tests)
    # ... assignations ...
    self.tags = as_tags(tags)
    self._only_tags = as_tags(only_tags)
    self._tests_by_ids = filter_tests_by_ids(
        tests,
        only=only_ids,
        exclude=exclude_ids,
        logger=create_logger().set_prefix(lambda: f"{self.name}: filtering tests..."),
    )
```

| Paramètre                        | Type                          | Rôle                                                                                  | Défaut                                                         |
| -------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `name`                           | `str`                         | Nom de la suite (apparaît dans logs & rapports)                                       | &nbsp;—&nbsp;                                                  |
| `tests`                          | `Sequence[Test[Driver]]`      | Liste des tests à exécuter                                                            | &nbsp;—&nbsp;                                                  |
| `create_logger`                  | `Thunk[ILogger]`              | Factory de logger                                                                     | &nbsp;—&nbsp;                                                  |
| `drivers_pool`                   | `WebDriversPool[Driver]`      | Pool partagée                                                                         | &nbsp;—&nbsp;                                                  |
| `take_screenshot`                | `ITakeScreenshot[Driver]`     | Callable `(driver, logger, category) -> None`                                         | &nbsp;—&nbsp;                                                  |
| `act_counter`                    | `ActCounter \| None`          | Si `None`&nbsp;→&nbsp;`ThreadsBasedActCounter()`                                      | `None`                                                         |
| `transient_errors`               | `tuple[type[Exception], ...]` | Exceptions qui déclenchent un retry                                                   | `()`                                                           |
| `copy_indicator`                 | `str`                         | Préfixe pour les tests clonés en saturation                                           | `"COPY"`                                                       |
| `put_space_after_copy_indicator` | `bool`                        | `[COPY 1]` (`True`) vs `[COPY1]` (`False`)                                            | `True`                                                         |
| `max_retries_per_test`           | `int \| None`                 | Nombre maximum de rejeux d'un test potentiellement flaky                              | `None`&nbsp;→&nbsp;`_DEFAULT_MAX_RETRIES_PER_TEST` (8)         |
| `autoscreen_on_fail`             | `bool`                        | Capture automatiquement un ou des screenshots (rafale) en cas d'échec                 | `False`                                                        |
| `saturate_workers`               | `bool \| None`                | Clone des tests pour occuper tous les workers, s'il y a moins de tests que de workers | `None`&nbsp;→&nbsp;cascade&nbsp;: suite > campaign > bootstrap |
| `only_ids`                       | `Iterable[str]`               | Filtre `--only`                                                                       | `()`                                                           |
| `exclude_ids`                    | `Iterable[str]`               | Filtre `--exclude`                                                                    | `()`                                                           |
| `tags`                           | `Iterable[str]`               | Étiquettes données à tous les tests de la suite                                       | `()`                                                           |
| `only_tags`                      | `Iterable[str]`               | Filtre `--tag`                                                                        | `()`                                                           |

## Garde-fous

### Au moment du `__init__`

```python
def _guards_on_invoke(self, tests: Sequence[Test[Driver]]) -> None:
    validate_test_runners_ids(tests=tests, name="tests").execute().raise_if_invalid()
```

→ Tous les `test_id` doivent être uniques. Sinon&nbsp;: `AggregateInvariantViolationError`. _Levé dès la construction_, avant la moindre tentative d'exécution. Si l'utilisateur a dupliqué un `test_id` par erreur, il l'apprend immédiatement.

### Avant l'exécution

```python
def _guards_with_mounted_tests(self, tests: Sequence[Test[Driver]]) -> None:
    validate_test_runners_names(tests=tests, name="tests").execute().raise_if_invalid()
```

→ Tous les `name` doivent être uniques + valides comme noms de fichiers (cf. `is_valid_filename`). Depuis `1.1.10`, cette unicité est insensible à la casse (NFC + casefold). Appelé **après saturation** (cf. [`05-saturation.md`](05-saturation.md)), parce que les noms `[COPY 1] foo` viennent d'être introduits.

### `validate_workers_amount`

```python
def run(self, *, max_workers: int, saturate_workers: bool = True) -> TestSuiteResults:
    self._results.clear()
    validate_workers_amount(workers_amount=max_workers, name="max_workers").execute().raise_if_invalid()
    ...
```

→ `max_workers >= 1`. Lève sinon.

## Un seul worker, ou plusieurs

```python
selected = self._tests

def _run(test: Test[Driver]) -> RecordedResult:
    return flow.run(test, tags=self._all_tags_of(test))

if max_workers == 1:
    self._guards_with_mounted_tests(selected)
    for test in selected:
        self._results[test.name] = _run(test)
else:
    # ... saturation ...
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        futures = {
            executor.submit(_run, test): (test.name, test.test_id)
            for test in tests
        }
        while futures:
            done, _ = wait(futures, return_when=FIRST_COMPLETED)
            for future in done:
                name, _ = futures.pop(future)
                self._results[name] = future.result()
```

### 1. Mode `max_workers == 1` (séquentiel)

- Pas de `ThreadPoolExecutor`.
- Pas de saturation (inutile&nbsp;: un seul worker).
- Garde-fou de noms tout de suite.
- Tests exécutés un par un, dans l'ordre déclaré.

### 2. Mode `max_workers >= 2` (parallélisé)

- **Warm-up du pool** si `saturate_workers=True`&nbsp;:
  ```python
  try:
      self._drivers_pool.warmup()
  except WarmupTimeoutError:
      # … message d'aide + shutdown … re-raise
  ```
- **Saturation** des tests jusqu'à `max_workers` (cf. [`05-saturation.md`](05-saturation.md)).
- **`ThreadPoolExecutor(max_workers=N)`**&nbsp;: N threads de worker.
- **Pattern `wait(futures, FIRST_COMPLETED)`**&nbsp;: libérer la mémoire au plus tôt.

## `while futures`

```python
while futures:
    done, _ = wait(futures, return_when=FIRST_COMPLETED)
    for future in done:
        name, _ = futures.pop(future)
        self._results[name] = future.result()
```

1. **`wait(futures, return_when=FIRST_COMPLETED)`**&nbsp;: bloque jusqu'à ce qu'**au moins un** future se termine. On traite ainsi chaque résultat dès qu'il arrive.
2. **`futures.pop(future)`**&nbsp;: on retire de la liste pour que le prochain `wait` ne revoit pas le même future.
3. **`future.result()`**&nbsp;: récupère la valeur de retour (ou lève de nouveau l'exception si elle a été levée dans le thread).
4. **`self._results[name] = ...`**&nbsp;: on _agrège dans un dict_, indexé par nom de test.

## warm-up

`WebDriversPool.warmup()` pré-instancie tous les drivers _avant_ de soumettre les futures.

| Sans warm-up                                                                     | Avec warm-up                                  |
| -------------------------------------------------------------------------------- | --------------------------------------------- |
| Le 1er thread acquiert un driver&nbsp;→&nbsp;délai de cold-start (parfois 5-10s) | Tous les drivers prêts                        |
| Risque de cascade de cold-starts                                                 | Drivers acquis instantanément                 |
| Aucune détection précoce d'un driver qui ne se lance pas                         | `WarmupTimeoutError` levé tôt, message d'aide |

Le warm-up a aussi un **watchdog**&nbsp;: si la progression stagne pendant `warmup_timeout` (5 min par défaut), il lève. Voir [`../10-infra/01-drivers-pool.md`](../10-infra/01-drivers-pool.md)

## `try / except WarmupTimeoutError`

```python
try:
    self._drivers_pool.warmup()
except WarmupTimeoutError:
    logging.basicConfig(level=logging.INFO)
    logger = logging.getLogger(__name__)
    logger.info(
        "Warmup stalled: killing the program. Expect it to raise soon."
        " Cleanup will be attempted but some browser processes may survive."
        " Check Activity Monitor / Dock for remaining instances."
    )
    time.sleep(30)
    self._drivers_pool.shutdown()
    time.sleep(5)
    raise
```

- **Message explicite** vers Activity Monitor /&nbsp;Dock&nbsp;: l'utilisateur sait quoi faire.
- **`time.sleep(30)`**&nbsp;: laisse le temps aux drivers en cours d'instanciation de mourir proprement.
- **`shutdown()`** explicite.
- **`time.sleep(5)`**&nbsp;: laisse au `shutdown` le temps de finir.
- **`raise`**&nbsp;: on propage l'exception, le run échoue proprement.

## `test_names_and_ids`

```python
@property
def test_names_and_ids(self) -> Sequence[tuple[str, TestId]]:
    return [(test.name, test.test_id) for test in self._tests]
```

Utilisé par `TestCycle.run_all`, pour savoir s'il reste au moins un test après le filtrage par tags (cf. [`07-test-cycle-modes.md`](07-test-cycle-modes.md)).

## `skip_all`

```python
def skip_all(self) -> TestSuiteResults:
    return {
        test.name: RecordedResult(None, -1, test.test_id, tags=self._all_tags_of(test))
        for test in self._tests
    }
```

Quand un smoke a échoué, les suites principales ne sont pas exécutées, mais leurs tests doivent quand même apparaître dans le rapport. `TestCampaign` appelle alors `skip_all`, qui déclare tous les tests de la suite _skippés_, sans en lancer un seul. Leurs tags sont conservés, pour qu'on voie aussi quels risques n'ont pas été couverts.

## Les champs que la campagne et le cycle remplissent après coup

```python
self._campaign_name: str = ""
self._cycle_name: str = ""
self._campaign_tags: Tags = frozenset()
```

Ces champs sont **remplis après coup** par `TestCampaign.__init__` et `TestCycle.__init__`&nbsp;:

```python
# TestCampaign.__init__
for suite in self._suites:
    suite._campaign_name = self.name  # noqa: SLF001
    suite._campaign_tags = self.tags  # noqa: SLF001

# TestCycle.__init__
for campaign in self._campaigns:
    for suite in campaign._suites:
        suite._cycle_name = name
```

La suite est créée avant sa campagne, et la campagne avant son cycle. Au moment où la suite est construite, elle ne peut donc connaître ni leurs noms, ni leurs tags. Ils arrivent juste à temps, avant le run, pour construire la **taxonomie** des logs et pour filtrer par tags.

Tout cela reste **strictement interne** au framework, d'où l'accès à des attributs «&nbsp;_privés_&nbsp;» et le `# noqa: SLF001`. On **ne veut surtout pas** exposer un setter. C'est un _hack_, mais un hack pertinent, qui s'appuie sur la _paresse_&nbsp;: comme l'exécution est retardée, on a le temps de tout brancher avant de lancer le programme.

C'est aussi pour cette raison que `_tests` est une propriété, et non une liste calculée dans le constructeur&nbsp;: le filtre par tags doit attendre les tags de la campagne.
