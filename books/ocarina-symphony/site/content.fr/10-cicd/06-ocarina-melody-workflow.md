---
title: "10.06 — Les livres et leur site"
description: "Comment les deux livres sont vérifiés, construits et publiés avec le rapport de tests, sur un seul site GitHub Pages."
weight: 6
date: 2026-05-20
series: ["ci-cd"]
series_order: 6
---

# 10.06&nbsp;—&nbsp;Les livres et leur site

> Deux workflows dans le dépôt `ocarina`&nbsp;: [`books.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/books.yml) vérifie et construit les deux livres, [`pages.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/pages.yml) les publie.

## Un seul site pour tout

GitHub Pages donne **un site par dépôt**, et le remplace entièrement à chaque fois. Les deux livres, le rapport de tests et les démonstrations du dashboard sont donc publiés ensemble&nbsp;:

| Adresse                   | Contenu                  |
| ------------------------- | ------------------------ |
| `/ocarina/`               | La page d'accueil        |
| `/ocarina/melody/`        | La Mélodie d'Ocarina     |
| `/ocarina/symphony/`      | La Symphonie d'Ocarina   |
| `/ocarina/allure-report/` | Les tests d'Ocarina      |
| `/ocarina/demos/`         | Des dashboards d'exemple |

En publier un seul effacerait tous les autres. C'est pourquoi aucun autre workflow ne publie le site.

## `books.yml`

Il tourne à chaque push et à chaque pull request qui touche à `books/`. D'autres workflows l'appellent aussi&nbsp;: il n'y a ainsi qu'une seule façon de construire un livre.

Pour La Mélodie&nbsp;: le format, le lint, les types, la vérification des skills, leurs tests, puis le build VitePress. Pour La Symphonie&nbsp;: Hugo, l'index Pagefind, puis les pages minifiées. Si une vérification échoue, rien n'est construit.

Quatre détails comptent&nbsp;:

- **`fetch-depth: 0`**&nbsp;: la date en bas d'une page est celle de son dernier commit. Sans l'historique complet, toutes les pages auraient la même.
- **`TZ: Europe/Paris`**&nbsp;: sinon, ces dates seraient en UTC.
- **`include-hidden-files: true`**&nbsp;: sans lui, `.well-known/` reste sur place, et les agents IA ne trouvent plus les skills.
- **La somme de contrôle de Hugo**&nbsp;: le fichier téléchargé doit être exactement celui attendu.

## `pages.yml`

Il publie les livres **de la dernière version sortie**, pas ceux du dernier commit&nbsp;: on ne découvre jamais une fonctionnalité qu'on ne peut pas encore installer. Les liens vers le code mènent eux aussi à cette version.

Une coquille ne peut pas toujours attendre la version suivante. Lancé à la main avec `main`, le workflow publie les livres tels qu'ils sont.

## Des actions épinglées par SHA

```yaml
- uses: pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6.1.1
```

Un tag peut être déplacé vers un autre code, pas un SHA. Dans ces workflows, chaque action est épinglée ainsi, y compris les officielles. Le commentaire donne la version.
