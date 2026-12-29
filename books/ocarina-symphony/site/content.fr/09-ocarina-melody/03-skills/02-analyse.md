---
title: "09.03.02 — Skills Analyse"
description: "La famille de skills Analyse exposés aux IA : des analyses dynamiques qui exploitent logs et rapports d'exécution pour diagnostiquer la flakiness."
weight: 2
date: 2026-05-20
series: ["skills"]
series_order: 2
tags: ["ocarina-melody"]
---

# 09.03.02&nbsp;—&nbsp;Skills Analyse

> Analyses **dynamiques**&nbsp;: utilisent les logs /&nbsp;les rapports d'une exécution récente pour diagnostiquer un échec. Deux skills de diagnostic de cause racine ouvrent la famille&nbsp;—&nbsp;`diagnose-root-cause` pour un test qui échoue à chaque fois, `diagnose-flake-root-cause` pour un échec intermittent&nbsp;—&nbsp;et aiguillent vers les expériences contrôlées `analyse-*`.

## Listing (potentiellement non exhaustif)

| Skill                          | Cible                                                                                                                                                   |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `diagnose-root-cause`          | Analyse de cause racine d'un échec **déterministe**&nbsp;: repart de zéro, remonte du synthétique vers le réel, cause triée en cinq familles            |
| `diagnose-flake-root-cause`    | Analyse de cause racine d'un échec **intermittent** (un flake)&nbsp;: taux d'échec, signature, corrélation&nbsp;; orchestre les expériences `analyse-*` |
| `analyse-flakiness`            | Élargit le filet des `transient_errors`&nbsp;; les morts chroniques sont de vraies flakes                                                               |
| `analyse-fixture-flakiness`    | Instrumente setup/teardown&nbsp;; rend visibles les contaminations entre tests                                                                          |
| `analyse-watcher-flakiness`    | Analyse la fiabilité des watchers (volume, dedupe, faux positifs)                                                                                       |
| `analyse-screenshot-flakiness` | Regroupe les captures d'écran par `(test, étape, navigateur)`, détecte les différences                                                                  |

## `diagnose-root-cause`

```
input  : un échec déterministe (à chaque exécution)
output : analyse de cause racine structurée :
            - reprend l'analyse de zéro, sans réutiliser les hypothèses précédentes
            - remonte du synthétique vers le réel (faux driver → vrai navigateur)
            - lit la source, confirme avec une sonde
            - cause racine triée en cinq familles
         passe la main à diagnose-flake-root-cause si l'échec se révèle intermittent
```

## `diagnose-flake-root-cause`

```
input  : un échec intermittent (un flake)
output : analyse de cause racine fondée sur la distribution :
            - établit un taux d'échec (la distribution est la preuve)
            - fixe la signature, corrèle
            - aiguille vers la bonne expérience analyse-*, augmente le taux pour confirmer
            - classe en cinq familles de flakes
         l'orchestrateur de la famille analyse-*
```

## `analyse-flakiness`

Le skill rend toutes les erreurs rejouables, le temps d'une expérience, puis relance les tests. Ceux qui échouent encore malgré tous ces rejeux ont un vrai problème. La modification n'est jamais commitée&nbsp;: elle est annulée à la fin.

## `analyse-fixture-flakiness`

Ici, on cherche autour du test plutôt que dedans&nbsp;: la pool de drivers, le réveil du SUT, la connexion préalable, le nettoyage. Le skill ajoute des logs à ces endroits, met la suite sous charge, et reconstitue ce que faisait chaque worker à chaque instant.

## `analyse-watcher-flakiness`

Un watcher peut provoquer lui-même les échecs qu'il devait signaler. Le skill lance donc la suite avec et sans lui, à plusieurs fréquences, et compare les résultats.

## `analyse-screenshot-flakiness`

Le skill compare les captures d'une même étape, d'un run à l'autre, pour repérer un bandeau ou une fenêtre qui n'apparaît que de temps en temps. Il propose ensuite quoi en faire&nbsp;: un watcher, une branche de `match_page`, ou un défaut connu à documenter.

## Rôle

- **Consommer** une exécution (runtime).
- **Détecter** des patterns sur la durée (N runs).
- **Proposer** des actions (élargir `transient_errors`, _refactor_ un watcher, etc.).

Quand un cycle échoue, les skills s'enchaînent ainsi&nbsp;: `review-report`&nbsp;→&nbsp;`analyse-*` →&nbsp;`write-a-probe` →&nbsp;trouvailles propagées dans `IDENTIFIED_GAPS.md` /&nbsp;les SFD /&nbsp;un commentaire de scénario →&nbsp;sonde supprimée.
