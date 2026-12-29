---
title: "09.05 — Génération de PDF (generate-books)"
description: "Comment la Mélodie fabrique ses deux PDF, en FR et en EN : un script Python, sa spécification et un script de contrôle."
weight: 5
date: 2026-05-20
series: ["ocarina-melody"]
series_order: 5
---

# 09.05&nbsp;—&nbsp;Génération de PDF (`generate-books`)

> Les PDFs publics (`ocarina-en.pdf`, `ocarina-fr.pdf`) sont fabriqués par un script Python à partir du dossier `docs/`. C'est une IA qui a écrit ce script, et un prompt lui sert de spécification.

## Arborescence

```
prompts/generate-books/
├── prompt.md                     # spec (lu par l'IA)
├── script.py                     # implémentation Python
├── NotoSans-Regular.ttf
├── NotoSans-Bold.ttf
├── NotoSans-Italic.ttf
├── NotoSans-BoldItalic.ttf
├── NotoSansMath-Regular.ttf
├── NotoSansMono-Regular.ttf
├── NotoSansSymbols2-Regular.ttf
├── NotoNaskhArabic-Regular.ttf
└── NotoColorEmoji-Regular.ttf
```

Deux fichiers les accompagnent&nbsp;: `requirements.txt` fixe les versions des bibliothèques, et `check.py` compare deux versions des PDFs page par page.

### 1. Un `prompt.md` + un `script.py`

`prompt.md`&nbsp;:

> # Ocarina PDF Generator
>
> ## What this is
>
> A system that turns a VitePress `docs/` folder (Markdown + images) into two polished A4 PDFs&nbsp;—&nbsp;one English and one French.

N'importe qui peut lancer le script à la main, sans IA. Quand il faut le modifier, on donne `prompt.md` à l'agent&nbsp;: il y trouve ce que le script doit faire, et les pièges déjà rencontrés.

### 2. Les fonts Noto

Pourquoi Noto&nbsp;? Parce que Noto **couvre tout l'unicode**.  
Pas de glyphes ratés (boites vides).

Critique pour une doc qui mélange&nbsp;:

- Français + anglais + arabe (plusieurs alphabets, _reshaper_ spécifique pour l'arabe).
- Arabe («&nbsp;الجبر&nbsp;»).
- Symboles mathématiques.
- Émojis («&nbsp;🎶&nbsp;», «&nbsp;📖&nbsp;», «&nbsp;✈️&nbsp;»).

| Police                                      | Couvre                                               |
| ------------------------------------------- | ---------------------------------------------------- |
| `NotoSans-{Regular,Bold,Italic,BoldItalic}` | Latin + Cyrillique + diacritiques (le gros du texte) |
| `NotoSansMath-Regular`                      | Symboles mathématiques                               |
| `NotoSansMono-Regular`                      | Code (monospace)                                     |
| `NotoSansSymbols2-Regular`                  | Symboles divers (flèches, etc.)                      |
| `NotoNaskhArabic-Regular`                   | Arabe                                                |
| `NotoColorEmoji-Regular`                    | Emojis (rendu spécial via PNG raster)                |

→ 9 fichiers de fonts. Ensemble&nbsp;: couvre essentiellement tout l'unicode utilisé dans la Mélodie.

### 3. `script.py`

```python
#!/usr/bin/env python3
"""
Ocarina PDF Generator
=====================

Generates one compressed A4 PDF per locale from a VitePress docs/ folder.

Usage:
    pip install -r requirements.txt
    python3 script.py [output folder]     # pub/ by default

Inputs:  docs/ folder with .md files + images, Noto font files
Outputs: ocarina-en.pdf, ocarina-fr.pdf in OUTPUT_DIR
"""
```

| Lib                               | Rôle                                                   |
| --------------------------------- | ------------------------------------------------------ |
| `reportlab`                       | Génère le PDF (layout, paragraphes, images)            |
| `pillow`                          | Manipule les images (resize, conversions de format)    |
| `pyyaml`                          | Parse les frontmatter VitePress                        |
| `pygments`                        | Highlight le code (couleur syntaxique)                 |
| `pikepdf`                         | Compresse le PDF en fin                                |
| `numpy`                           | Math utility pour le layout                            |
| `arabic-reshaper` + `python-bidi` | Rend l'arabe correctement (right-to-left + ligatures)  |
| `fonttools`                       | Lit les tables SVG des émojis                          |
| `cairosvg`                        | Convertit les SVG (extraction de l'emoji table) en PNG |

### 4. Rendering des émojis

`script.py`&nbsp;:

```python
"""
Character rendering philosophy:
    - Text characters (covered by NotoSans/NotoMath/NotoSymbols2) are always
      rendered as vector glyphs via drawString or <font> tags. Never as PNGs.
    - Color emoji (NotoColorEmoji) are rasterized to PNG via fontTools SVG
      table extraction + cairosvg. Pillow cannot render this font.
    - Outline PNG rasterization is a last resort for supplementary-plane
      symbols (cp >= U+10000) where ReportLab has a glyph-index encoding bug.
"""
```

| Type                                              | Stratégie                                                                            |
| ------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Text characters (juste du texte)                  | Vector glyph natif ReportLab                                                         |
| Color emoji ("vrai" émoji)                        | Extract SVG du font&nbsp;→&nbsp;rasterize via cairosvg →&nbsp;insert PNG dans le PDF |
| Supplementary plane symbols (rare mais important) | Fallback PNG, l'émoji avion est important pour dire aux slipologues de déguerpir     |

### 5. Output

```
pub/
├── ocarina-en.pdf
└── ocarina-fr.pdf
```

Le plugin `pub.ts` côté VitePress expose ensuite ces fichiers.

## Pourquoi l'IA pour générer

| Solution traditionnelle                                                                                                                             | Solution IA                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Pandoc + LaTeX template + heures de fine-tuning + documentation qui dérive sous forme d'autres fichiers (travail en double, parfois même en triple) | Un prompt + un script + IA, ingère directement le site VitePress basé sur des fichiers Markdown |
| Layouts statiques difficiles à customiser per-page                                                                                                  | L'IA adapte au cas par cas                                                                      |
| Maintenance coûteuse (chaque changement de doc casse le layout)                                                                                     | L'IA s'adapte                                                                                   |

## Cadence de génération

Pas automatique.  
L'auteur lance manuellement quand il veut rafraîchir les PDFs.  
Le choix de créer une nouvelle publication est manuel.

## Vérifier avant de publier

Une phrase ajoutée au début du livre peut décaler toutes les pages suivantes. On fabrique donc les nouveaux PDFs dans un dossier à part, puis `check.py` les compare avec ceux qui sont publiés. Il signale les pages qui ont changé, et celles qui se retrouvent presque vides. On regarde ces pages-là, et on ne copie les PDFs dans `pub/` qu'ensuite.

## Résultat

PDFs A4 avec&nbsp;:

- Couverture.
- Table des matières.
- Bonne mise en forme.
- Code highlighted (Pygments).
- Multi-langues.
- Emojis.
- Compressé (pikepdf) pour taille raisonnable.

URLs canoniques&nbsp;:

- https://mojo-molotov.github.io/ocarina/melody/ocarina-en.pdf
- https://mojo-molotov.github.io/ocarina/melody/ocarina-fr.pdf
