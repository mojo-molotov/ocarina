---
title: "01.03 — KISS et complexité ostentatoire"
description: "KISS bien compris : la différence entre simple et peu élaboré, et ce qu'Ocarina laisse de côté pour que les scénarios de test restent lisibles."
weight: 3
date: 2026-05-20
series: ["philosophie"]
series_order: 3
tags: ["rop", "typage"]
---

# 01.03&nbsp;—&nbsp;KISS et complexité ostentatoire

> KISS ne veut pas dire peu élaboré. Dans Ocarina, la simplicité est le fruit d'un vrai travail de conception, et chaque fonctionnalité absente l'est volontairement.

## Simple ≠ peu élaboré

On comprend souvent **KISS** (_Keep it simple, stupid_) comme une invitation à ne pas trop se fatiguer. Ocarina défend l'inverse&nbsp;: ce qui est simple, c'est le **résultat** du travail. La simplicité se trouve à l'arrivée, pas au départ.

Un scénario de test se lit comme une suite d'étapes. Derrière, il y a un résultat typé, une machine à états qui rejette les enchaînements invalides et une composition paresseuse. Toute cette mécanique est là pour que l'auteur du scénario n'ait jamais à y penser.

## Ce qu'Ocarina laisse de côté

À chacun de ces refus correspond un _choix de conception_&nbsp;:

| Refus                                          | Choix Ocarina                                                                                                                                                                                                                                                                                |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dénaturer ROP                                  | `Result[T]`, machine à états `ActionStart → ActionFailure → ActionSuccess → ActionChain`, `Neutral*` pour le rail d'échec. Strictement linéaire, ne peut pas être détourné. Voir [`../02-ocarina/03-railway/02-action-chain-states.md`](../02-ocarina/03-railway/02-action-chain-states.md). |
| Hooks au milieu des pas de test                | Hooks confinés à `create_act(on_failure=…, on_run_effect=…, act_counter_effect=…)`. Pas de hook _global_ injectable. Voir [`../02-ocarina/03-railway/05-create-act-hooks.md`](../02-ocarina/03-railway/05-create-act-hooks.md).                                                              |
| Abandonner le typage                           | `mypy strict = true`, `ruff select = ALL`, generics PEP 695 partout, `pytest-mypy-plugins` pour _tester les types_. Voir [`../04-internal-tests/04-mypy-plugins-types.md`](../04-internal-tests/04-mypy-plugins-types.md).                                                                   |
| Réécrire en Rust                               | Python pur. Le sujet du framework est la _lisibilité_ et le _vocabulaire métier_, pas la performance brute qui ne dépend pas ici du langage utilisé pour l'orchestration.                                                                                                                    |
| Exécution immédiate, IoC cachée                | `Effect`, `Thunk`, `ChainRunner`, `validate(...).execute()`, `Watcher.callback`&nbsp;: tout est paresseux, et l'IoC est documentée dans le code. Voir [`../03-functional/`](../03-functional/README.md).                                                                                     |
| Style «&nbsp;_orienté objet déclaratif_&nbsp;» | `@final` partout&nbsp;; pas d'héritage non contrôlé&nbsp;; extension par **composition** (closures, adapters projet).                                                                                                                                                                        |

## La simplicité comme critère

Un premier scénario de test doit paraître évident à qui le lit. S'il faut l'expliquer, c'est que la conception est ratée, aussi brillant que soit le code qui se trouve derrière.

La complexité doit donc se justifier&nbsp;: elle a sa place dans le framework quand elle allège les scénarios, et n'en a aucune quand elle ne sert qu'à faire étalage de technique.

## Mieux vaut un échec documenté qu'un succès forcé

Le même raisonnement vaut pour les résultats de test. Une suite qui réussit toujours n'apprend pas grand-chose si, pour y arriver, on a masqué les défauts connus.

`ocarina-with-ai-example` _conserve_ ses tests en échec sur les gaps de CURA (cf. [`../08-ai-example/05-security-gaps.md`](../08-ai-example/05-security-gaps.md)). Sa stratégie de test donne le tableau des échecs attendus, puis précise&nbsp;:

> A red outside this table is a regression, or a network error that survived its retries. A green inside it means that CURA, or the browser, changed: find out which before touching the test.

Et la règle est gravée dans le `CLAUDE.md` du projet IA&nbsp;:

> **Never turn an intentional-fail gap test green.** It stays red until the SUT changes (`empiricism`, `update-frd-and-tests`).

## La praticité comme objectif

Ocarina résout de _petits problèmes_ sans en créer de plus gros. Son but est d'être pratique, et c'est à cela que sert sa simplicité.
