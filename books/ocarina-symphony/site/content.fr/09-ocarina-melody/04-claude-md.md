---
title: "09.04 — CLAUDE.md et CLAUDE.slim.md"
description: "CLAUDE.md et CLAUDE.slim.md : les fichiers de contexte projet publiés par la Mélodie pour qu'un LLM récupère la doc sans passer par le repo."
weight: 4
date: 2026-05-20
series: ["ocarina-melody"]
series_order: 4
---

# 09.04&nbsp;—&nbsp;`CLAUDE.md` et `CLAUDE.slim.md`

> La Mélodie **publie activement** les fichiers `CLAUDE.md`. Cela permet à un LLM de récupérer la doc projet sans passer par le repo.

## Les quatre fichiers

```
ai/
├── CLAUDE.md             # version complète (règles + organisation projet)
├── CLAUDE.slim.md        # version courte (règles uniquement)
├── CLAUDE.selenium.md    # règles propres à Selenium
└── CLAUDE.playwright.md  # règles propres à Playwright
```

`CLAUDE.selenium.md` et `CLAUDE.playwright.md` contiennent ce qui dépend du driver&nbsp;: comment attendre un élément, écrire un sélecteur, envoyer un formulaire. `setup-environment` ajoute le bon à la suite des règles.

## URLs publiques

```
https://mojo-molotov.github.io/ocarina/melody/CLAUDE.md
https://mojo-molotov.github.io/ocarina/melody/CLAUDE.slim.md
https://mojo-molotov.github.io/ocarina/melody/CLAUDE.selenium.md
https://mojo-molotov.github.io/ocarina/melody/CLAUDE.playwright.md
```

Le slim est celui que l'agent lit par défaut. Il ouvre le complet quand une règle courte ne lui suffit pas. Si les deux se contredisent, le complet l'emporte.

## Différences Slim/Full

| Aspect                        | `CLAUDE.md`               | `CLAUDE.slim.md`    |
| ----------------------------- | ------------------------- | ------------------- |
| Volume                        | Près de 1&nbsp;000 lignes | Moins de 200 lignes |
| Règles                        | ✅ toutes                 | ✅ toutes           |
| Justifications détaillées     | ✅                        | ❌                  |
| Exemples du passé (expertise) | ✅                        | ❌                  |
| Organisation du projet        | ✅                        | ❌                  |
| Hiérarchie technique          | ✅                        | ❌                  |
| Conventions de PR             | ✅                        | ❌                  |
| Forme attendue de la CI       | ✅                        | ❌                  |

## Le bon fichier au bon moment

```
Onboarding (premier contact avec le projet)  →  CLAUDE.md  (lit tout)
Run normal (juste appliquer les règles)       →  CLAUDE.slim.md (économise tokens)
Revue de PR                                   →  CLAUDE.md (justifications)
Audit profond                                 →  CLAUDE.md (tout)
```

## `CLAUDE.md`

Ses sections, dans les grandes lignes&nbsp;:

1. **Driver adapter**&nbsp;: Selenium ou Playwright, et où trouver ce qui en dépend.
2. **Project-shaped documents**&nbsp;: les documents attendus dans un projet (spec, stratégie de test, défauts connus).
3. **Project philosophy**&nbsp;: «&nbsp;_No tricks or hacks_&nbsp;», «&nbsp;_Teach the pattern, not the symptom_&nbsp;».
4. **Engagement profile**&nbsp;: ce que les règles autorisent par défaut, et comment les restreindre chez un client.
5. **Ocarina hierarchy** et **Test strategy patterns**&nbsp;: comment ranger les tests.
6. **Running tests**, **Reports and screenshots**&nbsp;: lancer les tests, retrouver ce qu'ils ont produit.
7. **Scenario fragments**, **Data-driven tests**, **Conventions**&nbsp;: écrire les scénarios.
8. **Hard-won rules**&nbsp;: les leçons tirées d'échecs passés.
9. **Dev setup**, **CI workflows**, **PR descriptions**.

## `CLAUDE.slim.md`

Juste les **règles** (sans justifications détaillées, sans exemples)&nbsp;:

```markdown
# Ocarina Test Suite — Claude Context (slim)

## Philosophy

- **No tricks or hacks.** [...]
- **Teach the pattern, not the symptom.** [...]

## Evidence and verification

- **Verify SUT behaviour — don't theorise.** [...]
- **Forbidden workarounds for hypothesised behaviour:** [...]
- **Evidence is local — re-derive for every new question.** [...]
```

Chaque règle tient en quelques lignes (coupées ici).

## Pourquoi exposer aux LLMs

| Sans exposition publique                                                                                         | Avec exposition                              |
| ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Un LLM doit cloner le repo pour lire le CLAUDE.md                                                                | URL canonique&nbsp;→&nbsp;un seul `WebFetch` |
| Pas de découverte «&nbsp;_hors session_&nbsp;» (un utilisateur qui pose une question Ocarina sans avoir le repo) | Le LLM peut lire la doc directement          |
| Indexation difficile par les moteurs de recherche LLM                                                            | Indexé naturellement                         |

## La distinction _doc utilisateur_ vs _doc LLM_

| Doc                                               | Audience       | Format                                   |
| ------------------------------------------------- | -------------- | ---------------------------------------- |
| Mélodie (`/setup`, `/scenarios-composability`, …) | Humain         | Prose, exemples, illustrations           |
| `CLAUDE.md`                                       | LLM (+ humain) | Règles sèches, justifications condensées |
| `skills/*/SKILL.md`                               | LLM            | Recettes opérationnelles                 |

→ Trois audiences, trois formats. La Mélodie sert les trois. C'est l'**incarnation pratique** de «&nbsp;_l'IA est le pont_&nbsp;».

## Pattern «&nbsp;_ressources canoniques_&nbsp;»

Les URLs sont stables&nbsp;:

```
https://mojo-molotov.github.io/ocarina/melody/fr/llms.txt
https://mojo-molotov.github.io/ocarina/melody/fr/llms-full.txt
https://mojo-molotov.github.io/ocarina/melody/CLAUDE.md
https://mojo-molotov.github.io/ocarina/melody/CLAUDE.slim.md
https://mojo-molotov.github.io/ocarina/melody/ocarina-en.pdf
https://mojo-molotov.github.io/ocarina/melody/ocarina-fr.pdf
```

Documentées dans la Mélodie (chapitre «&nbsp;_Utiliser Ocarina avec l'IA_&nbsp;»), à la fin&nbsp;:

> ## Ressources exposées
>
> - https://mojo-molotov.github.io/ocarina/melody/fr/llms.txt
> - https://mojo-molotov.github.io/ocarina/melody/fr/llms-full.txt
> - https://mojo-molotov.github.io/ocarina/melody/CLAUDE.md
> - https://mojo-molotov.github.io/ocarina/melody/CLAUDE.slim.md
> - https://mojo-molotov.github.io/ocarina/melody/CLAUDE.selenium.md
> - https://mojo-molotov.github.io/ocarina/melody/CLAUDE.playwright.md
> - https://mojo-molotov.github.io/ocarina/melody/ocarina-en.pdf
> - https://mojo-molotov.github.io/ocarina/melody/ocarina-fr.pdf
