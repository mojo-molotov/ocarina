---
title: "Chapitre 00 — Big picture"
description: "Vue d'ensemble de l'écosystème Ocarina : cartographie des dépôts, matrice des stacks, flux d'exécution et relations entre les projets."
weight: 1
date: 2026-05-20
tags: ["big-picture"]
sidebar:
  open: true
---

# Chapitre 00&nbsp;—&nbsp;Big picture

> Cartographie de l'écosystème&nbsp;: qui parle à qui, qui dépend de quoi, et dans quel sens circulent les données.

## Fichiers du chapitre

|  #  | Fichier                                                      | Contenu                                                                                                                     |
| :-: | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| 01  | [`01-ecosystem-map.md`](01-ecosystem-map.md)                 | Les six projets en un seul schéma, leur rôle, leur licence, le contrat qui les lie.                                          |
| 02  | [`02-stack-matrix.md`](02-stack-matrix.md)                   | Stack technique par dépôt (langage, deps, build, déploiement, version).                                                     |
| 03  | [`03-global-execution-flow.md`](03-global-execution-flow.md) | Flux d'exécution complet d'une campagne e2e&nbsp;: USER&nbsp;→&nbsp;CLI →&nbsp;Pool →&nbsp;Cycle →&nbsp;Plugins →&nbsp;SUT. |
| 04  | [`04-repo-relations.md`](04-repo-relations.md)               | Détail des relations bilatérales&nbsp;: qui importe quoi, qui consomme quel artefact, quels secrets sont partagés.          |

## Lectures connexes

- Philosophie de l'écosystème&nbsp;→&nbsp;[`../01-philosophy/`](../01-philosophy/README.md)
- Détail du framework lui-même&nbsp;→&nbsp;[`../02-ocarina/`](../02-ocarina/README.md)
- Détail des deux suites «&nbsp;_exemples_&nbsp;»&nbsp;→&nbsp;[`../07-ocarina-example/`](../07-ocarina-example/README.md), [`../08-ai-example/`](../08-ai-example/README.md)
- Détail du SUT public&nbsp;→&nbsp;[`../05-igoristan/`](../05-igoristan/README.md)
- Détail du backend OTP /&nbsp;Corsicadex&nbsp;→&nbsp;[`../06-tests-workers/`](../06-tests-workers/README.md)
