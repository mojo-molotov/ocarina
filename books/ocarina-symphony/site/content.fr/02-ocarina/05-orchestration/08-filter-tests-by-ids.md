---
title: "02.05.08 — filter_tests_by_ids"
description: "filter_tests_by_ids : le filtrage des tests d'une suite via les flags CLI only et exclude, mutuellement exclusifs."
weight: 8
date: 2026-05-20
series: ["orchestration"]
series_order: 8
tags: ["ocarina"]
---

# 02.05.08&nbsp;—&nbsp;`filter_tests_by_ids`

> Fichier source&nbsp;: [`src/ocarina/dsl/testing/filter_tests_by_ids.py`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/dsl/testing/filter_tests_by_ids.py)
>
> Utilisé par `TestSuite.__init__` pour appliquer les flags CLI `--only <ids>` et `--exclude <ids>`. On ne peut pas passer les deux à la fois. Le filtre par tags, `--tag`, est présenté à la fin de la page.

## Code

```python
def filter_tests_by_ids[Driver](
    tests: Sequence[Test[Driver]],
    *,
    only: Iterable[str] = (),
    exclude: Iterable[str] = (),
    logger: ILogger,
) -> Sequence[Test[Driver]]:
    only_set = set(only)
    exclude_set = set(exclude)

    if only_set and exclude_set:
        raise ValueError("--only and --exclude cannot be used together")

    known_ids = {test.test_id for test in tests}

    if only_set:
        matched = only_set & known_ids
        if matched:
            joined = ", ".join(sorted(matched))
            logger.info(f"--only: matched test IDs: {joined}")
        return [test for test in tests if test.test_id in only_set]

    if exclude_set:
        matched = exclude_set & known_ids
        if matched:
            joined = ", ".join(sorted(matched))
            logger.info(f"--exclude: matched test IDs: {joined}")
        return [test for test in tests if test.test_id not in exclude_set]

    return tests
```

## Quatre garanties

### 1. Mutex `--only` /&nbsp;`--exclude`

```python
if only_set and exclude_set:
    raise ValueError("--only and --exclude cannot be used together")
```

Passer les deux lève une erreur à l'exécution (mypy ne peut pas la voir venir). Ça n'aurait pas de sens&nbsp;: «&nbsp;_ne garder que A, B_&nbsp;» ET «&nbsp;_exclure C, D_&nbsp;»&nbsp;? Qu'est-ce que c'est que ces putains de conneries (à l'échelle d'une CLI)&nbsp;? Le mutex évite l'ambiguïté.

Cette contrainte est formalisée côté CLI dans `_create_validate_only_exclude_mutex_effect` (cf. [`../11-opinionated/03-selenium-cli.md`](../11-opinionated/03-selenium-cli.md)). Donc l'utilisateur voit le message d'erreur _avant_ que la suite ne soit construite.

### 2. Les IDs inconnus sont ignorés en silence

Si l'utilisateur passe `--only test_login,test_typo` et que `test_typo` n'existe pas (typo dans le nom), Ocarina **ignore silencieusement** `test_typo`&nbsp;:

```python
return [test for test in tests if test.test_id in only_set]
```

Rien ne correspond à `test_typo`, donc il n'apparaît pas. Il n'y a ni erreur, ni avertissement.

Le docstring explique pourquoi&nbsp;:

> Unknown IDs (not matching any test.test_id) are silently ignored, so a typo in a CI script does not break the run.

→ C'est un choix pragmatique&nbsp;: une faute de frappe dans un ID ne casse pas la CI. Mais il y a une contrepartie. Si **aucun** des IDs n'existe, le run est vide, et il se termine sans échec.

### 3. Les IDs trouvés sont écrits dans le log

```python
matched = only_set & known_ids
if matched:
    joined = ", ".join(sorted(matched))
    logger.info(f"--only: matched test IDs: {joined}")
```

```
Login happy paths: filtering tests... --only: matched test IDs: login_no_otp, login_otp
```

Ils sont triés et séparés par des virgules, ce qui reste lisible même avec vingt IDs. C'est aussi là qu'on repère un ID mal écrit, puisqu'il manque à la liste.

### 4. Si ni `only` ni `exclude`&nbsp;→&nbsp;on retourne `tests` tel quel

```python
return tests
```

`TestSuite(... only_ids=(), exclude_ids=())` n'introduit **aucune copie** ni **aucun overhead**. C'est le cas par défaut.

## Logger préfixé

```python
logger=create_logger().set_prefix(lambda: f"{self.name}: filtering tests...")
```

→ Le log devient `Login happy paths: filtering tests... --only: ...`. Le préfixe est **paresseux** (`Thunk[str]`), recalculé à chaque log. Voir [`../09-ports.md`](../09-ports.md), section `ILogger.set_prefix`.

## Intégration dans `TestSuite.__init__`

```python
# in TestSuite.__init__
self._tests_by_ids = filter_tests_by_ids(
    tests,
    only=only_ids,
    exclude=exclude_ids,
    logger=create_logger().set_prefix(
        lambda: f"{self.name}: filtering tests..."
    ),
)
```

Le filtrage est fait **à la construction de la suite**, pas à l'exécution.

- L'unicité des `test_id` est vérifiée **avant** le filtrage, sur tous les tests. Celle des noms l'est **après**, sur les tests qui restent.
- Si la saturation est activée et qu'il ne reste qu'un test, on clone _ce test_ jusqu'à `max_workers`.

## Cas particulier du smoke

`--only` s'applique **à toutes les suites**, y compris celles du smoke.

- Si aucun test du smoke n'est gardé, ses suites sont vides. `campaign_has_failed` retourne donc `False`, et les campagnes principales sont exécutées directement, sans smoke.
- Si aucun test principal n'est gardé non plus, les résultats sont vides.

`--only` ne choisit donc pas une suite ou une campagne&nbsp;: il choisit des tests, où qu'ils soient.

## Schéma

```
                ┌────────────────────────────────┐
                │ filter_tests_by_ids(tests,     │
                │   only=..., exclude=...)       │
                └──────────────┬─────────────────┘
                               ▼
                ┌────────────────────────────────┐
                │ only_set && exclude_set ?      │── True ─► raise ValueError
                └──────────────┬─────────────────┘
                               ▼
                ┌────────────────────────────────┐
                │ only_set non vide ?            │── True ─► log matched IDs
                └──────────────┬─────────────────┘            return [test for test in tests if test.test_id in only_set]
                               ▼
                ┌────────────────────────────────┐
                │ exclude_set non vide ?         │── True ─► log matched IDs
                └──────────────┬─────────────────┘            return [test for test in tests if test.test_id not in exclude_set]
                               ▼
                          return tests
```

## Et pour choisir par thème&nbsp;: `--tag`

Un ID désigne un test précis. Mais comment lancer «&nbsp;_tout ce qui touche à la connexion_&nbsp;», ou «&nbsp;_tout ce qui couvre le risque RI-03_&nbsp;»&nbsp;? Il faudrait tenir à jour une liste d'IDs, et ne pas oublier d'y ajouter chaque nouveau test.

Avec les tags, ajoutés après la `1.1.14`, c'est le test lui-même qui dit de quoi il parle. On peut en poser sur un test, sur une suite ou sur une campagne, et ils s'héritent vers le bas&nbsp;:

```python
TestCampaign(name="Smoke", tags=("smoke",), suites=[
    TestSuite(name="Login", tags=("auth",), tests=[
        Test(name="Login - John Doe", tags=("RI-03",), ...),   # smoke, auth, RI-03
        Test(name="Login - wrong password", ...),              # smoke, auth
    ], only_tags=get_tags(), ...),
], ...)
```

```bash
python src/main.py --tag RI-03          # un seul test
python src/main.py --tag RI-03 auth     # les deux tests
```

Un test est gardé dès qu'il porte **au moins un** des tags demandés, le sien ou un tag hérité&nbsp;:

```python
@property
def _tests(self) -> Sequence[Test[Driver]]:
    if not self._only_tags:
        return self._tests_by_ids
    return [
        test
        for test in self._tests_by_ids
        if self._only_tags & self._all_tags_of(test)
    ]

def _all_tags_of(self, test: Test[Driver]) -> Tags:
    return self._campaign_tags | self.tags | test.tags
```

Les tags s'ajoutent au filtre par IDs, ils ne le remplacent pas. Avec `--exclude login_otp --tag auth`, on lance tous les tests `auth`, sauf `login_otp`.

`--tag` ne fait rien tout seul&nbsp;: c'est l'adapter du projet qui transmet sa valeur à la suite, dans `only_tags`, comme il le fait déjà pour `only_ids`.

### Une faute de frappe dans un tag arrête le run

C'est la grande différence avec `--only`. Si aucun test du cycle ne porte le tag demandé, Ocarina lève un `NoTestSelectedError` au lieu de terminer sans rien avoir vérifié (cf. [`07-test-cycle-modes.md`](07-test-cycle-modes.md)).
