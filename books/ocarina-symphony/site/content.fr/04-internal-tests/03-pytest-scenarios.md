---
title: "04.03 — Tests scénarios (pytest + allure)"
description: "Les tests scénarios d'Ocarina sous pytest et allure : le DSL, l'orchestration, les tentatives, les rapports et l'acteur Playwright."
weight: 3
date: 2026-05-20
series: ["tests-internes"]
series_order: 3
---

# 04.03&nbsp;—&nbsp;Tests scénarios (pytest + allure)

> Les 21 fichiers `test_*.py` du dossier `tests/scenarios/` font tourner Ocarina pour de vrai&nbsp;: le DSL, l'orchestration, les rapports et l'acteur Playwright.

## Listing

```
tests/scenarios/
├── conftest.py                              # FakeDriver, RecordingPOM, make_*
├── test_railway_and_action_chain.py         # create_act, drive_page, Result, ChainRunner
├── test_match_page.py                       # match_page / when (premières / dernières branches, exceptions)
├── test_validate.py                         # validate, assert_that, otherwise, then, chain_validations
├── test_invariants_properties.py            # hypothesis (cf. 06-hypothesis-properties)
├── test_drivers_pool.py                     # WebDriversPool (acquire, warmup, shutdown, semaphore leaks)
├── test_screenshotter.py                    # Screenshotter (single shot, burst, healthcheck, threadsafety)
├── test_driver_builder.py                   # DriverBuilder (profile tmp dir, dispose)
├── test_watcher.py                          # Watcher (start, stop, callback errors swallowed, dedup cache)
├── test_playwright_driver_actor.py          # acteur PlaywrightDriver (sync_playwright mocké, sans navigateur)
├── test_playwright_adapter.py               # smoke navigateur réel (skip si pas de Chromium installé)
├── test_test_suite.py                       # TestSuite (parallel, saturation, only/exclude, transient_errors)
├── test_test_cycle_and_bootstrap.py         # TestCycle, mode fail-fast vs wait-for-all, bootstrap
├── test_loggers_and_reports.py              # PrintLogger, FileLogger, pretty_print, JSON
├── test_docx_tests_proofs.py                # generate_docx_proof (parse logs, insert images)
└── test_env.py                              # smoke test : versions, Python 3.14+
```

La liste s'est allongée depuis&nbsp;:

| Fichier                    | Ce qu'il vérifie                                              |
| -------------------------- | ------------------------------------------------------------- |
| `test_attempts.py`         | Ce que laisse chaque tentative, et la cause des échecs        |
| `test_tags.py`             | Les tags&nbsp;: hérités, filtrés, gardés dans les résultats   |
| `test_run_manifest.py`     | Les événements et le manifeste d'un run                       |
| `test_dashboard_plugin.py` | L'appel au dashboard, qui ne doit jamais faire échouer un run |
| `test_is_infra_crash.py`   | Les erreurs qui veulent dire que le navigateur est mort       |
| `test_assertions.py`       | Les invariants fournis, avec des exemples choisis             |

Quant à `test_env.py`, il teste `EnvGetters`, qui lit les variables d'environnement.

## Exemple de test interne

```python
@allure.epic("Railway / action chain")
@allure.feature("Action chain")
@allure.tag("act", "handlers", "happy-path")
@allure.severity(allure.severity_level.CRITICAL)
@allure.label("layer", "unit")
@allure.title("A successful act reports success; the success handler fires once")
def test_success_act_fires_success_handler() -> None:
    pom = RecordingPOM()
    calls = {"success": 0, "failure": 0}

    chain = (
        create_act(pom, lambda p: p.step("click"))
        .failure(lambda _: calls.__setitem__("failure", calls["failure"] + 1))
        .success(lambda: calls.__setitem__("success", calls["success"] + 1))
        .execute()
    )

    assert chain.is_ok()
    assert pom.calls == ["click"]
    assert calls == {"success": 1, "failure": 0}
```

| Assertion                               | Cible                                      |
| --------------------------------------- | ------------------------------------------ |
| `chain.is_ok()`                         | API publique                               |
| `pom.calls == ["click"]`                | comportement observable du POM (recording) |
| `calls == {"success": 1, "failure": 0}` | bon handler appelé                         |

## Annotations Allure

| Catégorie             | Valeurs typiques                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `epic`                | "Railway / action chain", "Invariants DSL", "TestSuite", "Attempts", "Tags", "Run manifest", "Watcher", "WebDriversPool" |
| `feature`             | "Action chain", "Lazy printing", "Lazy writing", "Invariants (PBT)"                                                      |
| `tag`                 | "act", "handlers", "happy-path", "error-handling", "retry", "transient", "smoke", "skip", "saturation", "parallel"       |
| `severity`            | CRITICAL > NORMAL > MINOR > TRIVIAL                                                                                      |
| `label("layer", ...)` | "unit", "integration"                                                                                                    |

## `test_test_suite.py`

- Les tests passent un par un comme en parallèle, avec les mêmes résultats.
- Une erreur passagère est rejouée. Une autre erreur ne l'est pas.
- Avec 8 rejeux, un test qui échoue toujours a bien droit à 9 tentatives, et pas une de plus.
- Un driver qui meurt au démarrage est remplacé. S'il ne démarre jamais, le test est _skippé_.
- Le `teardown` tourne même quand le test échoue.
- Deux tests ne peuvent pas porter le même nom, même à une majuscule ou à un accent encodé différemment près. Les identifiants aussi sont uniques.
- `--only` et `--exclude` filtrent, et s'excluent l'un l'autre. Un identifiant inconnu donne un avertissement.

## `test_match_page.py`

| Cas                                                              | Ce qu'on vérifie                                                                  |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Plusieurs branches possibles                                     | La première dont la condition est vraie est exécutée, les suivantes sont ignorées |
| Aucune branche ne correspond                                     | Un échec, avec `NoMatchingBranchError`                                            |
| Une condition lève une exception ordinaire                       | Elle compte comme fausse, et la branche suivante est essayée                      |
| Une condition lève une exception listée dans `raised_exceptions` | L'exception remonte                                                               |

## `test_drivers_pool.py`

- Un driver emprunté est fermé quand on a fini de s'en servir.
- Quand tous les drivers sont pris, le suivant attend qu'on en rende un.
- `warmup` prépare exactement `max_size` drivers, sans se bloquer.
- Si la création d'un driver n'en finit pas, on obtient une `WarmupTimeoutError`, et non un run figé.

## `test_docx_tests_proofs.py`

- Chaque cas de test donne son `.docx`, avec la campagne, la suite et le test en titres.
- Une ligne `Screenshot: <path>` devient une image. Si le fichier a disparu, le document se fait quand même.
- `[UTC_DATE::...]` devient une date en heure locale.
- Un nom de fichier trop long pour le système est raccourci.
- Avec plusieurs workers, il ne manque aucun document et rien n'est mélangé.
- Si l'écriture échoue, le message le dit, et compte juste ce qui a été écrit.

Ce test produit de vrais `.docx`, relus ensuite par `python-docx`.

## Les deux tests Playwright

L'[acteur Playwright](../02-ocarina/10-infra/06-playwright-actor.md) est le choix d'implémentation le plus sensible de l'adapter&nbsp;: de la marshallisation cross-thread, des timeouts de liveness, de la gestion de crashs de drivers. Il est donc couvert à **deux niveaux&nbsp;:**

| Fichier                           | Navigateur réel&nbsp;? | Ce qu'il garde                                                           |
| --------------------------------- | ---------------------- | ------------------------------------------------------------------------ |
| `test_playwright_driver_actor.py` | **Non** (mock)         | La logique de marshallisation du thread propriétaire, isolée.            |
| `test_playwright_adapter.py`      | **Oui** (Chromium)     | Test de bout en bout&nbsp;: warmup, pool, mixin, screenshotter, watcher. |

### `test_playwright_driver_actor.py`&nbsp;—&nbsp;l'acteur sans navigateur

`sync_playwright` est patché par un mock&nbsp;: **aucun Chromium n'est lancé**. Le fichier tourne sur n'importe quelle machine où le _package_ `playwright` est importable (CI comprise), sans binaire de navigateur. Il exerce la logique pure du thread propriétaire&nbsp;:

- `submit()` renvoie bien sa valeur depuis un thread non-propriétaire&nbsp;;
- un `submit()` ré-entrant (depuis le thread propriétaire) lève au lieu de _deadlock_&nbsp;;
- le healthcheck sort en silence sur un driver _volontairement disposé_, mais lève si un driver vivant crashe&nbsp;;
- le boot et les appels `submit` qui dépassent leur `call_timeout`&nbsp;→&nbsp;`DriverDiedError` **sans cesser de répondre** (assertion bornée par un seuil de temps réel écoulé)&nbsp;;
- un driver mort refuse tout usage ultérieur&nbsp;;
- pas de _leak_ du thread propriétaire à la disposition normale, ni après une mort de driver.

### `test_playwright_adapter.py`&nbsp;—&nbsp;smoke navigateur réel

Il est skippé quand le Chromium de Playwright n'est pas installé&nbsp;: l'absence de navigateur ne fait pas échouer la CI. L'adapter est exclu de la couverture (comme l'adapter Selenium) parce qu'il ne s'exerce que contre un vrai navigateur. Ces tests vérifient les parties spécifiques de l'adapter Playwright, sans équivalent côté Selenium&nbsp;:

- l'acteur mono-thread survivant à un usage cross-thread&nbsp;;
- le warmup de la pool passant un driver du thread de warmup à un thread worker&nbsp;;
- le `PlaywrightTitleMixin` et le screenshotter qui marshallisent via le thread propriétaire&nbsp;;
- un watcher lisant la page via `submit` (observe-only)&nbsp;;
- l'écriture effective d'un `trace_<id>.zip` et d'une vidéo de session.

## Conventions

Tous les tests&nbsp;:

- Sont en `snake_case`.
- Commencent par `test_`.
- Ont un nom **descriptif** (`test_success_act_fires_success_handler` plutôt que `test_act_1`).
- Sont annotés Allure (titre lisible, severité, tag).

Cela rend le rapport Allure **navigable comme un livre**&nbsp;: chaque test est un chapitre auto-documenté.

## `pytest --hypothesis-show-statistics`

```
pytest --alluredir=$(ALLURE_RESULTS) -vv --hypothesis-show-statistics
```

L'option `--hypothesis-show-statistics` ajoute à la fin du run le nombre d'exemples essayés pour chaque propriété. Une vraie sortie est montrée dans [`06-hypothesis-properties.md`](06-hypothesis-properties.md).
