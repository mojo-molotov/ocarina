---
title: "02.12 — Custom types & custom errors"
description: "Les types, les alias, les exceptions et les protocoles d'Ocarina : tout ce qui rend le DSL typé, sans rien coûter à l'exécution."
weight: 12
date: 2026-05-20
series: ["ocarina"]
series_order: 12
tags: ["scenarios", "selenium"]
---

# 02.12&nbsp;—&nbsp;Custom types & custom errors

> Des types, des alias, des exceptions et des protocoles, mais aucune logique. C'est ce qui rend le DSL typé, sans rien coûter à l'exécution.

## `custom_types/`

| Fichier                            | Contenu                                                                                                  |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `effect.py`                        | `type Effect = Callable[[], None]` + `type Effects = tuple[Effect, ...]`                                 |
| `thunk.py`                         | `type Thunk[T] = Callable[[], T]`                                                                        |
| `tpom.py`                          | `TypeVar TPOM bound POMBase`                                                                             |
| `supports_write.py`                | `Protocol SupportsWrite[T]` (`write(s: T) -> Any`)                                                       |
| `built_web_driver.py`              | `type BuiltWebDriver[Driver] = tuple[Driver, Effect]`                                                    |
| `scenario.py`                      | `Scenario[Driver]` (frozen dataclass)                                                                    |
| `test_components.py`               | `TestChain`, `TestSetup`, `TestTeardown`, `TestWatchers[Driver]`                                         |
| `test_runner.py`                   | `TestRunner[Driver]` (frozen dataclass)                                                                  |
| `oc_test.py`                       | `TestName`, `TestScenario[Driver]`, `TestScenarioFragment[Driver]`                                       |
| `oc_test_layers.py`                | `TestId`, `TestResult`, `TestSuiteResult`, `TestSuiteResults`, `TestCampaignResults`, `TestCycleResults` |
| `failure_cause.py`                 | `FailureCause`, `IsInfraCrash`                                                                           |
| `selenium/built_web_driver.py`     | `BuiltSeleniumWebDriver = BuiltWebDriver[WebDriver]`                                                     |
| `selenium/oc_test_scenario.py`     | `SeleniumTestScenario = TestScenario[WebDriver]`                                                         |
| `selenium/supported_browsers.py`   | `type SupportedSeleniumBrowser = Literal["chrome", "firefox", "edge", "safari"]`                         |
| `selenium/web_drivers_pool.py`     | `type SeleniumWebDriversPool = WebDriversPool[WebDriver]`                                                |
| `playwright/built_web_driver.py`   | `type BuiltPlaywrightDriver = BuiltWebDriver[PlaywrightDriver]`                                          |
| `playwright/oc_test_scenario.py`   | `PlaywrightTestScenario`, `PlaywrightTestScenarioFragment`                                               |
| `playwright/supported_browsers.py` | `type SupportedPlaywrightBrowser = Literal["chromium", "firefox", "webkit"]`                             |
| `playwright/web_drivers_pool.py`   | `type PlaywrightDriversPool = WebDriversPool[PlaywrightDriver]`                                          |

Tous ces fichiers sont exclus de la mesure de couverture (`pyproject.toml#tool.coverage`)&nbsp;:

```toml
"src/ocarina/custom_types/*",
```

Il n'y a rien à y tester, puisqu'ils ne contiennent aucune logique.

## Hiérarchie

```python
# src/ocarina/custom_types/oc_test_layers.py

type TestId = str
type _TestStepsCount = int
type TestResult = Result[Any] | None
type TestSuiteResult = tuple[TestResult, _TestStepsCount, TestId]
type TestSuiteResults = dict[str, TestSuiteResult]                  # {test_name: TestSuiteResult}
type TestCampaignResults = dict[str, TestSuiteResults]              # {suite_name: TestSuiteResults}
type TestCycleResults = dict[str, TestCampaignResults]              # {campaign_name: TestCampaignResults}
```

Lecture&nbsp;:

```
TestCycleResults
  └── "Dashboard login" (campaign)
      └── "Login happy paths" (suite)
          ├── "Login - without OTP" (test) → (Ok(None), 15, "login_no_otp")
          └── "Login - with OTP"    (test) → (Fail(exc), 8, "login_otp")
```

Les dictionnaires sont imbriqués sur trois niveaux, avec les noms comme clés. Au bout, on trouve `(TestResult, steps_count, test_id)`.

En réalité, chaque feuille est un `RecordedResult`. C'est toujours ce tuple de trois éléments, donc le code qui le déballe continue de marcher, mais il transporte aussi les tentatives, les tags et le numéro de copie (cf. [`05-orchestration/09-attempts-and-failure-causes.md`](05-orchestration/09-attempts-and-failure-causes.md)).

## `FailureCause` et `IsInfraCrash`

```python
# src/ocarina/custom_types/failure_cause.py
type FailureCause = Literal["infra_crash", "app_or_test"]
type IsInfraCrash = Callable[[BaseException], bool]
```

Un test a échoué. Est-ce que l'application a un problème, ou est-ce que le navigateur s'est effondré&nbsp;? `FailureCause` ne connaît que ces deux réponses&nbsp;: `infra_crash` quand le navigateur ou son driver est mort, et `app_or_test` pour tout le reste.

`IsInfraCrash` est la fonction qui reconnaît les erreurs d'un navigateur mort. Elle dépend de l'outil, puisque Selenium et Playwright ne lèvent pas les mêmes, et c'est donc la pool de drivers qui la fournit.

## `Scenario[Driver]`, `TestRunner[Driver]`, `TestChain`

```python
@dataclass(frozen=True)
class Scenario[Driver]:
    test_chain: TestChain
    setup: TestSetup = field(default=None)
    teardown: TestTeardown = field(default=None)
    watchers: TestWatchers[Driver] | None = field(default=None)


@dataclass(frozen=True)
class TestRunner[Driver]:
    chain_runners: list[ChainRunner[Any]]
    skipped: bool
    setup: Effect | None
    teardown: Effect | None
    watchers: Sequence[Watcher[Driver]] | None


type TestChain = Sequence[ChainRunner[Any]]
type TestSetup = Effect | None
type TestTeardown = Effect | None
type TestWatchers[Driver] = Sequence[Watcher[Driver]] | None
```

Deux dataclasses et quatre alias. Pas de méthodes, seulement des données.

## `custom_errors/`

| Fichier                                | Exception                | Levée par                                                                                                                                                                                            |
| -------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `test_framework/no_matching_branch.py` | `NoMatchingBranchError`  | `match_page` quand aucun `when` ne correspond                                                                                                                                                        |
| `test_framework/pages.py`              | `PageVerificationError`  | Par convention, `POM.verify` quand la page n'est pas la bonne                                                                                                                                        |
| `test_framework/driver_died.py`        | `DriverDiedError`        | `driver_healthcheck` quand le driver ne répond plus                                                                                                                                                  |
| `test_framework/campaigns.py`          | `DuplicateTestNameError` | Levée quand deux tests d'une même campagne portent le même `name`. Sous-classe de `DuplicatesError` (lui-même `InvariantViolationError`)&nbsp;; transporte la séquence `duplicates` pour le rapport. |
| `test_framework/no_test_selected.py`   | `NoTestSelectedError`    | `TestCycle.run_all` quand aucun test du cycle ne porte les tags demandés (cf. [`05-orchestration/07-test-cycle-modes.md`](05-orchestration/07-test-cycle-modes.md))                                  |

## `DriverDiedError`

```python
@final
class DriverDiedError(Exception):
    """Raised when a WebDriver instance dies or becomes unresponsive."""
```

Elle permet de distinguer «&nbsp;_le driver est mort_&nbsp;» de «&nbsp;_le driver fait quelque chose d'inattendu_&nbsp;». Ocarina la considère toujours comme passagère et rejoue le test, sans que le projet ait à l'ajouter à ses `transient_errors`.

## `PageVerificationError`

Par convention, elle est levée dans `POM.verify`&nbsp;:

```python
def verify(self, *, timeout: float | None = None) -> Self:
    try:
        WebDriverWait(self._driver, timeout or get_timeout()).until(...)
    except TimeoutException as exc:
        raise PageVerificationError from exc
    return self
```

Permet de distinguer «&nbsp;_la page n'est pas la bonne_&nbsp;» de «&nbsp;_il y a eu une erreur Selenium_&nbsp;».

## `NoMatchingBranchError`

Levée par `_match_page_builder` quand aucun `when` ne correspond. Voir [`03-railway/07-match-page-when.md`](03-railway/07-match-page-when.md)

Elle signale un oubli dans le _scénario_&nbsp;: une page est apparue, et aucune branche ne la prévoyait. Il ne faut donc pas la mettre dans `transient_errors`, car rejouer le test n'ajoutera pas la branche manquante.

## `custom_invariants/testing/`

| Fichier                      | Invariant                     | Lève sur                                           |
| ---------------------------- | ----------------------------- | -------------------------------------------------- |
| `workers.py`                 | `validate_workers_amount`     | `workers < 1`                                      |
| `oc_test_runners_ids.py`     | `validate_test_runners_ids`   | IDs en doublon                                     |
| `oc_test_runners_names.py`   | `validate_test_runners_names` | Noms en doublon OU invalides en tant que filenames |
| `oc_test_suites_names.py`    | `validate_test_suites_names`  | Noms de suites en doublon                          |
| `oc_test_campaigns_names.py` | `validate_campaigns_names`    | Noms de campagnes en doublon                       |
| `oc_test_cycles_names.py`    | `validate_test_cycle_name`    | Invalide en tant que filename                      |

Tous écrits avec `FrameworkInvariantValidator.create(...)` (cf. [`04-invariants/05-business-vs-framework-validator.md`](04-invariants/05-business-vs-framework-validator.md)).

## `SupportsWrite[T]`

```python
from typing import Protocol, TypeVar

T_contra = TypeVar("T_contra", contravariant=True)

class SupportsWrite(Protocol[T_contra]):
    def write(self, s: T_contra, /) -> Any: ...
```

Un protocole minimaliste&nbsp;: tout objet qui a une méthode `.write(s)` convient. Permet aux loggers de prendre un `stream: SupportsWrite[str] | None` (sys.stdout, sys.stderr, fichier, BytesIO mocké).

Note&nbsp;: `contravariant=True` parce que `write` _reçoit_ un `T` et n'en rend jamais. C'est aussi ainsi que la bibliothèque standard de Python le déclare.
