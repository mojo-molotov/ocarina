---
title: "Chapitre 12 — Ocarina dans son contexte"
description: "Ocarina dans son contexte : sa place dans l'industrie du test, la cohérence de son écosystème, son refus du SaaS, ses origines théoriques et son usage de l'IA."
weight: 13
date: 2026-05-20
tags: ["contexte"]
sidebar:
  open: true
---

# Chapitre 12&nbsp;—&nbsp;Ocarina dans son contexte

> La place d'Ocarina dans l'industrie du test, ce qui relie ses six dépôts, son refus du SaaS, la théorie qu'il applique, et pourquoi l'IA y travaille bien.

## Plan

|  #  | Fichier                                                                  | Sujet                                                                                                                                                       |
| :-: | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01  | [`01-ocarina-in-testing-industry.md`](01-ocarina-in-testing-industry.md) | Ce qu'Ocarina représente pour l'industrie du test&nbsp;: le _shift_, la longueur d'avance.                                                                  |
| 02  | [`02-ecosystem-coherence.md`](02-ecosystem-coherence.md)                 | Comment chaque dépôt incarne la même philosophie. La cohérence n'est pas un accident.                                                                       |
| 03  | [`03-saas-arr-fraud.md`](03-saas-arr-fraud.md)                           | L'industrie SaaS, _cross-subscription rings_, fraude `ARR = MRR × 12`, jeu de dupes LP&nbsp;/&nbsp;VC&nbsp;/&nbsp;founder, pourquoi Ocarina refuse le SaaS. |
| 04  | [`04-lambda-calculus-rop-origins.md`](04-lambda-calculus-rop-origins.md) | Lambda-calcul (Church 1936), filière ML, Haskell /&nbsp;OCaml /&nbsp;F#, monades (Moggi, Wadler), formalisation de ROP par Scott Wlaschin (2014).           |
| 05  | [`05-real-ai-in-ocarina.md`](05-real-ai-in-ocarina.md)                   | Ce qu'est l'IA (Transformer 2017, RLHF 2022, Claude 4 2025), et pourquoi Ocarina l'applique _pour de vrai_ vs slogans marketing.                            |
| 06  | [`06-typing-ai-rl-probes.md`](06-typing-ai-rl-probes.md)                 | Pourquoi le typage strict + ISTQB + RL + _probes_ rendent un LLM productif. Empirique avant assertif. Pourquoi pas exécuter quand l'IA génère un dataset.   |

## Pourquoi ce chapitre&nbsp;?

Lire `02-ocarina/*` sans avoir lu ceci, c'est comprendre _l'instrument_ sans en entendre la _partition_. La technique d'Ocarina (ROP, types, paresse, composition) est cohérente parce qu'elle est animée par une **éthique**. Cette éthique n'est pas un préambule décoratif&nbsp;:&nbsp;elle est ce qui a écarté chaque feature, chaque DSL, chaque raccourci alternatif.

## Lectures connexes

- Le Holy Book (chapitre «&nbsp;_Qu'est donc Ocarina&nbsp;?_&nbsp;»).
- La posture politique générale&nbsp;: [`../01-philosophy/04-political-stance.md`](../01-philosophy/04-political-stance.md)
