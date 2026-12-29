---
title: "01.04 — Posture politique du projet"
description: "La conduite du projet Ocarina : une direction assumée, ni hype, ni No-Code, ni async, aucune entreprise derrière, et ce que cela change pour le dépôt."
weight: 4
date: 2026-05-20
series: ["philosophie"]
series_order: 4
tags: ["selenium"]
---

# 01.04&nbsp;—&nbsp;Posture politique du projet

> La philosophie d'Ocarina s'applique aussi à **la conduite du dépôt**&nbsp;: qui décide, ce qui est refusé, et ce sur quoi les utilisateurs peuvent compter.

## 1. Une direction, un mainteneur

Ocarina est développé et maintenu par une seule personne, et partagé tel quel. Il suit une direction, et celle-ci ne se met pas aux voix.

Conséquences pratiques&nbsp;:

- **Une contribution se juge sur son alignement**. Une PR qui fonctionne mais entraîne le projet ailleurs est fermée.
- **Pas de «&nbsp;_gouvernance démocratique du code_&nbsp;»**. Le projet est explicitement souverain.
- **En cas de désaccord, on forke**. La licence MIT est faite pour ça.

Aucune contribution n'est exclue _a priori_&nbsp;: tout ce qui lui est demandé, c'est d'aller dans le sens du projet.

## 2. Anti-hype

Qu'une technologie soit à la mode ne suffit pas pour qu'elle entre dans le framework.

- Aucune dépendance «&nbsp;_branchée_&nbsp;» sans valeur fondamentale. Une seule dépendance d'exécution (`python-docx`).
- Le projet s'appuie sur des idées éprouvées de longue date (ISTQB, ROP, λ-calcul).

## 3. La pratique avant la théorie

L'auteur d'Ocarina appelle _slipologue_ celui qui prétend «&nbsp;_tout savoir_&nbsp;» sans jamais pratiquer. Le projet y répond par une règle&nbsp;: une technique n'est adoptée que si elle aide à écrire ou à lire de vrais tests.

Conséquences pratiques&nbsp;:

- Pas d'_event-driven programming_ comme nouvelle religion.
- Pas d'_orienté objet déclaratif_.
- Pas de Rust «&nbsp;_pour la performance_&nbsp;» (cf. [`03-kiss-and-complexity.md`](03-kiss-and-complexity.md)).

## 4. Anti No-Code, _Code is Law_

Du code, ça se lit, ça se vérifie, ça se versionne et ça se déplace. Une plateforme No-Code retire cette maîtrise à ses utilisateurs, dont les tests restent enfermés chez elle.

Conséquences pratiques&nbsp;:

- Tout le code utilisateur d'Ocarina est du Python&nbsp;: auditable, copiable, exécutable sans plateforme tierce.
- Le framework est explicitement _portable_ «&nbsp;_sans installation_&nbsp;»&nbsp;: «&nbsp;_pour les scénarios les plus extrêmes&nbsp;: Ocarina n'a pas besoin d'être installé. Il se copie, s'adapte, et tourne._&nbsp;»
- Pas de SaaS associé. Pas de _cloud runner_ propriétaire.

## 5. Refus permanent d'`async`/`await`

La Mélodie (chapitre «&nbsp;_Premiers jutsus_&nbsp;»)&nbsp;:

> Ocarina ne supporte pas `async`/`await` et ne le fera pas.

Les raisons, concrètement&nbsp;:

| Raison                           | Détail                                                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Selenium est synchrone           | Pas d'API `async` native&nbsp;; tout `async` au-dessus serait une couche d'enrobage stérile.                                               |
| `requests`, `redis` synchrones   | L'écosystème ciblé (HTTP, Redis, fichiers) tient en synchrone sans coût.                                                                   |
| Lisibilité                       | Un scénario `async` impose des `await` au milieu, casse la grammaire visuelle «&nbsp;_ouverture&nbsp;→&nbsp;acts →&nbsp;fermeture_&nbsp;». |
| Concurrence couverte par threads | Le `ThreadPoolExecutor` + le `WebDriversPool` (`Semaphore`) couvrent les besoins de parallélisation. Pas besoin d'`asyncio`.               |
| Verrous distribués via Redis     | Pour les besoins multi-process, c'est Redis qui coordonne (`OTP_SEND_LOCK_KEY`, etc.), pas une event loop.                                 |

## 6. Pas d'entreprise derrière

Ocarina est _publié sous le nom d'auteur d'Igor Casanova_&nbsp;: ni entité commerciale, ni investisseurs, ni promesse de support, ni roadmap publique. Le dépôt est mis à disposition «&nbsp;_tel quel_&nbsp;», au sens de la licence MIT.

En contrepartie, personne ne peut racheter le projet, en changer les conditions au gré d'un modèle économique, ni fermer un service dont vos tests dépendraient.

## 7. Refus des «&nbsp;_tricks/hacks_&nbsp;» (côté projet IA)

Le `CLAUDE.md` d'`ocarina-with-ai-example` détaille la mise en pratique&nbsp;:

> **No tricks or hacks.** JS-clicks to skip hit-testing, lint suppressions to silence a rule, `time.sleep` to mask a race, `driver.implicitly_wait` to patch a timing bug. If a hack is genuinely the only option, document why no clean fix exists and mark it so a reader doesn't copy the pattern.

C'est la **mise en discipline** des principes ci-dessus dans une suite réelle.

Un exemple vécu&nbsp;: un clic sur «&nbsp;_Logout_&nbsp;» levait `ElementClickInterceptedException`, et un clic en JavaScript faisait passer le test. Il ne faisait que cacher le problème&nbsp;: il fallait attendre que le lien soit vraiment cliquable.

## Tableau de synthèse

| Refus                                          | Mécanisme code                              | Lien                                                                                                                                                                             |
| ---------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `async`/`await`                                | Threads + `Semaphore` + Redis               | [`../02-ocarina/10-infra/01-drivers-pool.md`](../02-ocarina/10-infra/01-drivers-pool.md), [`../07-ocarina-example/08-caches-locks.md`](../07-ocarina-example/08-caches-locks.md) |
| Plugin pytest                                  | Runner intégré (`bootstrap`)                | [`../02-ocarina/11-opinionated/06-bootstrap-launcher.md`](../02-ocarina/11-opinionated/06-bootstrap-launcher.md)                                                                 |
| DSL textuel                                    | DSL Python embedded                         | [`../02-ocarina/03-railway/`](../02-ocarina/03-railway/README.md)                                                                                                                |
| Programmation réactive dans les scénarios      | Cache + clés réservées                      | [`../07-ocarina-example/08-caches-locks.md`](../07-ocarina-example/08-caches-locks.md)                                                                                           |
| `# noqa` muet                                  | Toujours explicite et local                 | `pyproject.toml#tool.ruff`                                                                                                                                                       |
| Contributions «&nbsp;_stylées_&nbsp;»          | Modèle MIT _take it or fork it_             | &nbsp;—&nbsp;                                                                                                                                                                    |
| JS-click pour bypasser le hit-testing          | Polling propre                              | [`../08-ai-example/`](../08-ai-example/README.md)                                                                                                                                |
| `time.sleep` pour masquer une race condition   | Polling explicite via `WebDriverWait`       | id.                                                                                                                                                                              |
| `driver.implicitly_wait` patché hors framework | Géré uniquement par `--wait-timeout` du CLI | [`../02-ocarina/11-opinionated/03-selenium-cli.md`](../02-ocarina/11-opinionated/03-selenium-cli.md)                                                                             |

## En résumé

Ocarina existe pour résoudre des problèmes de test concrets, et chacun de ces refus va dans ce sens.

Cela indique aussi quoi lire&nbsp;: le code source plutôt qu'un changelog, la Mélodie plutôt qu'un billet de blog marketing. C'est la promesse d'auditabilité de [`../11-independence/02-auditability.md`](../11-independence/02-auditability.md)
