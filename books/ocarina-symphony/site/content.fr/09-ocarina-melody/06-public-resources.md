---
title: "09.06 — Ressources publiques"
description: "Le tableau complet des URLs publiques exposées par la Mélodie, pour les humains, les LLMs et les scrapers."
weight: 6
date: 2026-05-20
series: ["ocarina-melody"]
series_order: 6
---

# 09.06&nbsp;—&nbsp;Ressources publiques

> Tableau complet des URLs publiques exposées par la Mélodie. Pour les humains, les LLMs, les scrapers.

## Listing (potentiellement non exhaustif)

| URL                                                                                        | Contenu                                         | Public cible             |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------- | ------------------------ |
| `https://mojo-molotov.github.io/ocarina/melody/`                                           | Page d'accueil (EN)                             | Humain                   |
| `https://mojo-molotov.github.io/ocarina/melody/fr/`                                        | Page d'accueil (FR)                             | Humain                   |
| `https://mojo-molotov.github.io/ocarina/melody/what-is-it`                                 | Article (EN)                                    | Humain                   |
| `https://mojo-molotov.github.io/ocarina/melody/fr/what-is-it`                              | Article (FR)                                    | Humain                   |
| ... (autres pages doc en EN+FR)                                                            | ...                                             | Humain                   |
| `https://mojo-molotov.github.io/ocarina/melody/fr/llms.txt`                                | Index minimaliste pour LLMs                     | LLM                      |
| `https://mojo-molotov.github.io/ocarina/melody/fr/llms-full.txt`                           | Tout le contenu en plaintext                    | LLM, scraper             |
| `https://mojo-molotov.github.io/ocarina/melody/CLAUDE.md`                                  | Règles projet complètes                         | LLM, humain (onboarding) |
| `https://mojo-molotov.github.io/ocarina/melody/CLAUDE.slim.md`                             | Règles projet courtes                           | LLM (context budget)     |
| `https://mojo-molotov.github.io/ocarina/melody/CLAUDE.selenium.md`, `CLAUDE.playwright.md` | Règles propres à chaque driver                  | LLM                      |
| `https://mojo-molotov.github.io/ocarina/melody/ocarina-en.pdf`                             | Doc en PDF A4 (EN)                              | Humain (offline)         |
| `https://mojo-molotov.github.io/ocarina/melody/ocarina-fr.pdf`                             | Doc en PDF A4 (FR)                              | Humain (offline)         |
| `https://mojo-molotov.github.io/ocarina/melody/skills/<name>`                              | Page d'un skill IA                              | Humain, LLM              |
| `https://mojo-molotov.github.io/ocarina/melody/assets/content/...`                         | Images, sons (covers d'articles, illustrations) | Humain (rendu inline)    |

## `llms.txt` (standard émergent)

Spec&nbsp;: <https://llmstxt.org/> (proposé en 2024).

Format type&nbsp;:

```
# La Mélodie d'Ocarina

> Ocarina est un framework de tests navigateur. [...]

## Pages

- [Qu'est donc Ocarina ?](https://mojo-molotov.github.io/ocarina/melody/fr/what-is-it.md): Pourquoi Ocarina existe [...]
- [Premiers pas](https://mojo-molotov.github.io/ocarina/melody/fr/setup.md): Du dossier vide à la première exécution [...]
- ... (toutes les pages)

## Skills

- [understand-ocarina](https://mojo-molotov.github.io/ocarina/melody/skills/understand-ocarina/SKILL.md): [...]
- ... (tous les skills)
```

Un `llms.txt` couvre les pages situées sous son adresse&nbsp;: celui de la racine est en anglais, celui de `/fr/` est en français.

Un LLM qui visite le site peut **lire `llms.txt` en premier** et savoir tout ce qui existe.

## `llms-full.txt`

Le contenu **plain text** de toutes les pages, concaténé. Permet à un LLM (Claude, ChatGPT, etc.) de récupérer la doc en **un seul fetch HTTP** plutôt que N fetchs.

Un fichier par langue, d'environ 90&nbsp;Ko. Le standard ne définit pas ce fichier&nbsp;: c'est une habitude répandue.

## `robots.txt`

```
# docs/public/robots.txt
User-agent: *
Allow: /

Sitemap: https://mojo-molotov.github.io/ocarina/melody/sitemap.xml
```

→ Tout est crawlable. Aucune restriction sur les bots /&nbsp;LLMs.

«&nbsp;_Si tu veux savoir, lis, RTFM_&nbsp;». Pas de captcha, pas de paywall.

## `.nojekyll`

```
# docs/public/.nojekyll
```

(Fichier vide.)

GitHub Pages utilise Jekyll par défaut. Jekyll provoquait une conversion indésirable sous forme de fichiers HTML qui rendait les _skills_ inutilisables. Désactivation de cette merde.

## `.spa`

```
# docs/public/.spa
```

Artefact VitePress sans intérêt particulier, détail d'implémentation.

## `favicon.ico` et `logo.png`

Standards. Le `favicon.ico` apparaît dans l'onglet du browser.  
Le `logo.png` est utilisé dans la bannière, en haut à gauche (`@sugarat/theme`).

## Flot LLM

```
1. GET /fr/llms.txt                           → liste des ressources
2. (option A) GET /fr/llms-full.txt           → tout en un seul fetch
   (option B) GET /CLAUDE.md                  → règles compactes
   (option C) GET /<page>                     → page spécifique
3. Si question sur la mécanique interne :     → fetch le code source d'Ocarina sur GitHub
4. Si question sur l'usage :                  → fetch ocarina-example
5. Si question sur l'usage IA :               → fetch ocarina-with-ai-example
```

## Rappel de la Mélodie

La Mélodie (chapitre «&nbsp;_Utiliser Ocarina avec l'IA_&nbsp;») liste les URLs en clair, en bas de page&nbsp;:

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

→ C'est une **invitation publique** aux LLMs. «&nbsp;_Voici ce qu'on expose pour vous, servez-vous._&nbsp;»

## Cohérence avec la posture politique

Cf. [`../11-independence/`](../11-independence/README.md)

L'auteur _veut_ que l'IA consomme la doc.  
C'est un choix politique&nbsp;:

- Au lieu de **résister** à l'indexation par les LLMs (paywall, captcha, DRM), on **invite**.
- Au lieu d'**obscurcir** les règles projet («&nbsp;_on ne donne pas notre CLAUDE.md_&nbsp;»), on **publie**.
- Au lieu de **monopoliser** la doc («&nbsp;_inscris-toi pour y avoir accès_&nbsp;»), on **ouvre tout** (`robots: Allow: /`).

C'est l'incarnation de _Code is Law_ et de l'_auditabilité souveraine_.
