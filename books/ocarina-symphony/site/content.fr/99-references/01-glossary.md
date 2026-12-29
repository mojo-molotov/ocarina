---
title: "99.01 — Glossaire"
description: "Le glossaire de l'écosystème Ocarina : terminologie ROP, ISTQB, programmation fonctionnelle et IA, avec les sources d'origine."
weight: 1
date: 2026-05-20
series: ["references"]
series_order: 1
tags: ["references"]
---

# 99.01&nbsp;—&nbsp;Glossaire

> Terminologie utilisée dans l'écosystème Ocarina. Sources d'origine entre parenthèses.

## Railway Oriented Programming (ROP)

| Terme                                                                             | Définition                                                                                                                                                  |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ROP** (Wlaschin, F#)                                                            | Pattern fonctionnel&nbsp;: succès et échec sont deux _rails_ parallèles&nbsp;; un échec bascule le calcul sur le rail d'échec, où il reste (court-circuit). |
| **`Result[T]`**                                                                   | Union discriminée `Ok[T] \| Fail`. Erreur portée comme **valeur**, pas comme exception levée.                                                               |
| **`Ok[T]`**                                                                       | Wrapper de succès, `value: T`.                                                                                                                              |
| **`Fail`**                                                                        | Wrapper d'échec, `error: Exception`.                                                                                                                        |
| **`is_ok`, `is_fail`**                                                            | `TypeGuard` qui narrowent un `Result[T]` vers `Ok[T]` ou `Fail`.                                                                                            |
| **`Action[T]`**                                                                   | `Thunk[Result[T]]`&nbsp;—&nbsp;fonction sans argument qui rend un `Result[T]`.                                                                              |
| **`ActionStart[T]`**                                                              | État initial du builder d'action ROP. Attend `.failure(...)`.                                                                                               |
| **`ActionFailure[T]`**                                                            | Après `.failure(...)`. Attend `.success(...)`.                                                                                                              |
| **`ActionSuccess[T]`**                                                            | Après `.success(...)`. Attend `.execute()`.                                                                                                                 |
| **`ActionChain[T]`**                                                              | Après `.execute()`. Porte `has_failed: bool` et `result: Result[T]`. Permet `.then(...)`.                                                                   |
| **`NeutralActionStart[T]`, `NeutralActionFailure[T]`, `NeutralActionSuccess[T]`** | États _inertes_ du rail d'échec. Bouchonnent en ne faisant plus rien.                                                                                       |
| **`ChainRunner[T]`**                                                              | Encapsulation paresseuse d'un `ActionChain`. Exécutée par `.run()`.                                                                                         |
| **`drive_page`**                                                                  | Alias sémantique opinionated pour `chain_actions`. «&nbsp;_Prendre le contrôle d'une page_&nbsp;».                                                          |
| **`match_page` /&nbsp;`when`**                                                    | Branchement conditionnel. First-match wins.                                                                                                                 |
| **`create_act`**                                                                  | Primitive de bas niveau pour créer `act` (_pas de test_). Wrappée par le projet utilisateur.                                                                |
| **`act`** (côté projet)                                                           | Wrapper utilisateur de `create_act` avec hook `on_failure` spécifique au projet. Permet de représenter un _pas de test_.                                    |

## ISTQB /&nbsp;vocabulaire professionnels du test

| Terme                     | Définition                                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **ISTQB**                 | International Software Testing Qualifications Board. Organisme professionnel du test logiciel.                     |
| **Test cycle**            | Niveau le plus haut. Une exécution complète.                                                                       |
| **Test campaign**         | Niveau sous le cycle. Non défini directement dans l'ISTQB mais reconnu dans le vocabulaire des testeurs de métier. |
| **Test suite**            | Niveau sous la campagne. Une collection de tests _exécutables_.                                                    |
| **Test case**             | Un cas de test. Unité atomique.                                                                                    |
| **Test step**             | Un pas de test. Action atomique dans un test case.                                                                 |
| **Smoke test**            | Vérification minimale qui prouve que le système est _en marche_. Si échec, le reste est inutile.                   |
| **Setup /&nbsp;Teardown** | Pré-condition /&nbsp;post-condition d'un test.                                                                     |

## Ocarina (orchestration)

| Terme                                     | Définition                                                                                                                           |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **`Test[Driver]`**                        | Test ISTQB. Métadonnées +&nbsp;scenario factory +&nbsp;fragments +&nbsp;skip.                                                        |
| **`TestSuite[Driver]`**                   | Suite ISTQB. Parallélisation (_thread pool_), saturation, filtrage par IDs et par tags, rejeux.                                      |
| **`TestCampaign[Driver]`**                | Campagne. Séquence de suites avec config workers partagée.                                                                           |
| **`TestCycle[Driver]`**                   | Cycle ISTQB. Smoke (avec modes `fail-fast` vs `wait-for-all`) +&nbsp;main.                                                           |
| **`TestExecutor[Driver]`**                | Exécute une seule tentative d'un test. Stateless.                                                                                    |
| **`TestFlow[Driver]`**                    | Boucle de rejeu (1+max_retries) avec backoff linéaire.                                                                               |
| **`TestRunner[Driver]`**                  | Sortie de `Test.spawn(driver, logger)`. Agrégateur de chain_runners +&nbsp;setup +&nbsp;teardown +&nbsp;watchers.                    |
| **`Scenario[Driver]`** (frozen dataclass) | Encapsule `test_chain`, `setup`, `teardown`, `watchers`.                                                                             |
| **`TestChain`**                           | `Sequence[ChainRunner[Any]]`. La séquence à exécuter pour appliquer le test.                                                         |
| **`Watcher[Driver]`**                     | _Daemon thread_ pour observer quelque chose en plus sur un test. Callback périodique.                                                |
| **`Saturation`**                          | Mécanisme de clonage aléatoire de tests pour atteindre `max_workers`. Copies nommées `[COPY N] <name>` (ou `[+N]` selon convention). |
| **`Transient errors`**                    | Tuple d'exceptions qui déclenchent un rejeu.                                                                                         |
| **`max_retries_per_test`**                | Nombre de rejeux. Par défaut, 8 («&nbsp;_9 vies comme un chat_ 🐱&nbsp;»).                                                           |
| **`Attempt`**                             | Une tentative&nbsp;: une exécution du test, du début à la fin. Garde ses heures, son erreur, la cause de l'échec et son journal.     |
| **`FailureCause`**                        | `"infra_crash"` quand le navigateur ou son driver est mort, `"app_or_test"` pour tout le reste.                                      |
| **`attempts_of(result)`**                 | Rend les tentatives d'un résultat de test.                                                                                           |
| **`is_retried` /&nbsp;`is_flaky`**        | Dit si un test a été rejoué, et s'il est instable.                                                                                   |
| **`tags`**                                | Étiquettes libres d'un test, d'une suite ou d'une campagne. `--tag` ne lance que les tests qui les portent.                          |
| **`TestCopy`**                            | Dit quelle copie d'un test on regarde, quand la saturation en a créé.                                                                |
| **`NoTestSelectedError`**                 | Levée quand un filtre ne laisse aucun test à lancer.                                                                                 |
| **`autoscreen_on_fail`**                  | Prend une capture d'écran quand un pas de test échoue.                                                                               |

## Ocarina (DSL invariants)

| Terme                                    | Définition                                                                                                  |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **`validate(value, name="...")`**        | Entry-point du DSL d'invariants.                                                                            |
| **`ValidationStartBlock[T]`**            | État initial. Attend `.assert_that(...)`.                                                                   |
| **`ValidationAssertBlock[T]`**           | Après `.assert_that(...)`. Accepte `.assert_that`, `.otherwise`, `.then`, `.execute`.                       |
| **`.assert_that(predicate)`**            | Ajoute un AND logique.                                                                                      |
| **`.otherwise(predicate)`**              | Ajoute un OR logique. Combine via `_any_of`.                                                                |
| **`.then(new_value)`**                   | Change la valeur en cours dans la chaîne. Conserve les erreurs accumulées.                                  |
| **`.execute()`**                         | Exécute la chaîne, retourne un `_ValidationResult` (inerte tant qu'on n'appelle pas `.raise_if_invalid()`). |
| **`chain_validations(*)`**               | Merge plusieurs `ValidationAssertBlock` en un seul.                                                         |
| **`InvariantViolationError`**            | Exception levée par les prédicats.                                                                          |
| **`AggregateInvariantViolationError`**   | Agrégation de plusieurs `InvariantViolationError`. Levée par `.raise_if_invalid()`.                         |
| **`DuplicatesError`**                    | Sous-classe d'`InvariantViolationError` levée par `has_unique_elements`.                                    |
| **`BusinessInvariantValidator.create`**  | Factory pour invariants métier.                                                                             |
| **`FrameworkInvariantValidator.create`** | Factory pour invariants framework.                                                                          |

## Ocarina (infra + ports)

| Terme                                                                                  | Définition                                                                                                                                                                          |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`POMBase`**                                                                          | ABC framework-agnostic. Méthodes `verify` + `get_current_title`.                                                                                                                    |
| **`SeleniumTitleMixin`**                                                               | Mixin Selenium-specific. Implémente `get_current_title` et type `_driver: WebDriver`.                                                                                               |
| **`WebDriversPool[Driver]`**                                                           | Pool thread-safe de drivers. Sémaphore +&nbsp;Queue (_la QUEUE putain&nbsp;!_) +&nbsp;warmup avec watchdog.                                                                         |
| **`WarmupTimeoutError`**                                                               | Levée par `pool.warmup()` quand ça coince.                                                                                                                                          |
| **`DriverBuilder[Driver]`**                                                            | Builder qui gère le profile tmp dir et produit `(driver, dispose)`.                                                                                                                 |
| **`BuiltWebDriver[Driver]`**                                                           | `tuple[Driver, Effect]`&nbsp;—&nbsp;driver + dispose.                                                                                                                               |
| **`Screenshotter[TDriver]`**                                                           | Utilitaire de capture thread-safe. Burst mode, healthcheck.                                                                                                                         |
| **`ScreenshotterConfig[TDriver]`**                                                     | Config (frozen dataclass)&nbsp;: output_dir, file_ext, health_check, save_full_page, etc.                                                                                           |
| **`ActCounter`**                                                                       | Interface. Compte les `act` appelés par tentative.                                                                                                                                  |
| **`ThreadsBasedActCounter`**                                                           | Implémentation thread-local d'`ActCounter`.                                                                                                                                         |
| **`ILogger`**                                                                          | Port (ABC) de logging. Méthodes&nbsp;: `debug`, `info`, `warning`, `error`, `critical`, `success`, `test_name`, `exception`, `raw`, `set_prefix`, `set_domain_taxonomy`, `cleanup`. |
| **`ITakeScreenshot[Driver]`**                                                          | Alias de type&nbsp;: `(driver, logger, category) -> None`.                                                                                                                          |
| **`IReadableLog`**                                                                     | Protocol d'un logger dont on peut relire le journal.                                                                                                                                |
| **`IScopedLogger`**                                                                    | Protocol d'un logger à qui l'on dit quel test et quelle tentative il raconte.                                                                                                       |
| **`PrintLogger` /&nbsp;`FileLogger` /&nbsp;`PrintAndFileLogger` /&nbsp;`MutedLogger`** | 4 implémentations canoniques d'`ILogger`.                                                                                                                                           |
| **`driver_healthcheck(driver)`**                                                       | Ping `driver.title`&nbsp;; lève `DriverDiedError` si LE DRIVER EST DEAD.                                                                                                            |
| **`DriverDiedError`**                                                                  | Exception levée par `driver_healthcheck`.                                                                                                                                           |
| **`PageVerificationError`**                                                            | Exception levée par `POM.verify` quand la page n'est pas la bonne.                                                                                                                  |
| **`NoMatchingBranchError`**                                                            | Exception levée par `match_page` quand aucun `when` ne match.                                                                                                                       |

## Ocarina (opinionated)

| Terme                                               | Définition                                                                                                   |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **`CliBuilder`**                                    | Builder déclaratif au-dessus d'argparse. Agrégation des erreurs.                                             |
| **`CliArg`**                                        | Déclaration d'un argument CLI.                                                                               |
| **`CliStore[TKeys]`**                               | Store write-once des valeurs CLI parsées. `TKeys: Literal[...]` pour autocomplétion.                         |
| **`_CliField[T]`**                                  | Field write-once avec validator.                                                                             |
| **`phantom_validate`**                              | No-op validator pour les fields qui n'ont pas besoin de validation supplémentaire.                           |
| **`CliStoreSingleton`**                             | Singleton autour de `CliStore`.                                                                              |
| **`create_selenium_auto_cli_store()`**              | Factory qui dispatch par OS.                                                                                 |
| **`bootstrap(test_cycle, run_plugins, post_exec)`** | Point d'entrée canonique.                                                                                    |
| **`run_plugins(*plugins, exceptions_logger)`**      | Exécute les plugins en parallèle si N>1.                                                                     |
| **`pretty_print_results`**                          | Plugin d'affichage des résultats dans le terminal (ANSI).                                                    |
| **`generate_docx_proof`**                           | Plugin de créations de preuves de test au format DOCX.                                                       |
| **`generate_json_results`**                         | Plugin qui retranscrit les mêmes résultats que `pretty_print_results`, mais au format JSON.                  |
| **`generate_run_manifest`**                         | Plugin qui écrit un fichier JSON par exécution&nbsp;: tests, copies, tentatives, journaux, captures d'écran. |
| **`generate_dashboard`**                            | Plugin qui appelle `@ocarina/dashboard` pour faire un site statique de vos exécutions.                       |
| **`create_run_id()`**                               | Donne un identifiant à une exécution, par exemple `20261229T101259Z-08fc1647`.                               |
| **`EventLogger`**                                   | Entoure un autre logger et écrit une ligne JSON par événement.                                               |
| **`timing`**                                        | Context manager qui mesure la durée.                                                                         |

## Programmation fonctionnelle

| Terme                      | Définition                                                                                           |
| -------------------------- | ---------------------------------------------------------------------------------------------------- |
| **`Effect`**               | `Callable[[], None]`&nbsp;—&nbsp;fonction sans argument ni retour, déférée.                          |
| **`Thunk[T]`**             | `Callable[[], T]`&nbsp;—&nbsp;fonction sans argument, déférée.                                       |
| **`Closure`**              | Fonction qui capture un environnement.                                                               |
| **`Fold` /&nbsp;`reduce`** | Réduction d'une séquence à une seule valeur (_catamorphisme_).                                       |
| **`TypeGuard`**            | PEP 647&nbsp;—&nbsp;annotation qui _narrow_ un type côté _type checker_.                             |
| **`Discriminated union`**  | Union de types disjoints, discriminée par un test (typiquement `isinstance`).                        |
| **`Sealed union`**         | Discriminated union dont tous les variants sont `@final`.                                            |
| **`@final`**               | PEP 591&nbsp;—&nbsp;annonce qu'une classe ne peut pas être sous-classée (pas de covariance infinie). |
| **`Self`**                 | PEP 673&nbsp;—&nbsp;type de retour qui réfère à la classe instanciée (pas la classe déclarée).       |
| **`Protocol`**             | PEP 544&nbsp;—&nbsp;type structurel&nbsp;; tout objet avec la bonne shape est utilisable.            |
| **`PEP 695`**              | Generics syntax `class Foo[T]:` (Python 3.12+).                                                      |

## Vocabulaire de l'auteur

| Terme                | Sens                                                                                                                                                                                                                                                                                                      |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Slipologue**       | Néologisme. Celui qui prétend «&nbsp;_tout savoir_&nbsp;» sans pratique. Pollue les discussions techniques avec des _vues de l'esprit_. Nous casse les couilles à utiliser ChatGPT ou Wikipédia pour toujours avoir réponse à tout en faisant comme s'il parlait d'un sujet qu'il maîtrise alors que non. |
| **Vues de l'esprit** | Concept imaginaire&nbsp;; vision théorique inapplicable.                                                                                                                                                                                                                                                  |

## Industrie /&nbsp;contre-modèles

| Terme   | Définition                                                                                                  |
| ------- | ----------------------------------------------------------------------------------------------------------- |
| **MRR** | _Monthly Recurring Revenue_. Somme mensuelle facturée aux clients sous abonnement. Indicateur SaaS central. |
| **ARR** | _Annual Recurring Revenue_. Somme annuelle récoltée par la vente d'un SaaS.                                 |

## IA, ML, RL

| Terme                            | Définition                                                                                                                                    |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **LLM**                          | _Large Language Model_. Modèle Transformer pré-entraîné sur un large corpus. Claude, GPT, Gemini, Llama, Mistral.                             |
| **Transformer**                  | Architecture introduite par _Attention Is All You Need_.                                                                                      |
| **Foundation model**             | Modèle pré-entraîné réutilisé pour de multiples tâches via _fine-tuning_ ou _prompting_.                                                      |
| **RL (Reinforcement Learning)**  | Apprentissage par interaction avec un environnement, guidée par un _signal de reward_. Sutton & Barto 1998.                                   |
| **Constitutional AI (CAI)**      | Méthode d'alignement Anthropic (Bai et al., 2022). Le modèle critique et révise ses propres réponses selon une _constitution_ écrite.         |
| **Probe**                        | Primitive d'apprentissage empirique pour l'IA.                                                                                                |
| **llms.txt, llms-full.txt**      | Standard Jeremy Howard (fast.ai), 2024. Index Markdown court (`llms.txt`) + doc full concaténée (`llms-full.txt`) pour ingestion par agent.   |
| **SKILL.md**                     | Permet à un agent IA de plugger une compétence projet.                                                                                        |
| **CLAUDE.md**                    | Donne ensemble de règles à Claude Code.                                                                                                       |
| **Prompt injection**             | Insertion de contenu malveillant dans le contexte d'un LLM pour détourner son comportement. OWASP LLM01:2025. Premier rang du Top 10 LLM.     |
| **MCP (Model Context Protocol)** | Protocole standard Anthropic (2024) pour exposer _tools_ et _resources_ à un LLM. Chaque MCP server tiers ajoute une surface d'attaque.       |
| **Hard-won rules**               | Conventions internes à un projet documentées dans `CLAUDE.md` après leçons coûteuses. Évite aux LLMs de répéter les erreurs déjà rencontrées. |
