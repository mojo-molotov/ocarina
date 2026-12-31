---
title: "10.03 — Workflows ocarina-example"
description: "Les workflows de ocarina-example : main_ci et branch_ci pour le lint et le typecheck, et e2e manuel avec service Redis et Firefox."
weight: 3
date: 2026-05-20
series: ["ci-cd"]
series_order: 3
---

# 10.03&nbsp;—&nbsp;Workflows `ocarina-example`

> Voir aussi [`../07-ocarina-example/11-ci.md`](../07-ocarina-example/11-ci.md)

Ces workflows sont livrés avec l'exemple, dans [`ocarina/examples/`](https://github.com/mojo-molotov/ocarina/tree/main/examples). Ils tournent quand on en fait son propre dépôt. Dans `ocarina`, c'est `examples.yml` qui vérifie l'exemple (cf. [`02-ocarina-workflows.md`](02-ocarina-workflows.md)).

## Vue d'ensemble

| Workflow        | Trigger                        | OS                                                                             | Effet                                                                         | Note                     |
| --------------- | ------------------------------ | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- | ------------------------ |
| `main_ci.yml`   | push/PR main, dispatch         | ubuntu&nbsp;+&nbsp;windows&nbsp;×&nbsp;py&nbsp;3.14                            | `make check-coding-style` (mypy + ruff).                                      | Gate PR rapide           |
| `branch_ci.yml` | push feature/fix, dispatch     | ubuntu&nbsp;×&nbsp;py&nbsp;3.14                                                | Idem                                                                          | Pour branches de travail |
| `e2e.yml`       | `workflow_dispatch` (env `OC`) | ubuntu +&nbsp;service&nbsp;Redis +&nbsp;Firefox +&nbsp;geckodriver&nbsp;0.35.0 | Run complet de la suite + upload `.screenshots/` `.ocarina_logs/` `.reports/` | Manuel uniquement        |

## vs `ocarina/main_ci.yml`

| Aspect                  | `ocarina/main_ci.yml`                | `ocarina-example/main_ci.yml`                      |
| ----------------------- | ------------------------------------ | -------------------------------------------------- |
| **Tests unitaires**     | Oui (pytest + cram)                  | **Non**                                            |
| **Allure history**      | Oui                                  | Non                                                |
| **GitHub Pages deploy** | Oui (Allure report)                  | Non                                                |
| **Matrice OS**          | Oui (ubuntu + windows)               | Oui (idem)                                         |
| **Matrice Python**      | 3.14 et 3.15, plus 3.16 à la demande | 3.14, plus une version en préparation à la demande |

La CI d'`ocarina` lance ses propres tests. Celle d'`ocarina-example` se contente de relire le code, sans l'exécuter. Ses tests e2e se lancent _à la demande_, avec `e2e.yml`.

## Le service Redis sidecar

```yaml
services:
  redis:
    image: redis:8.8.0
    ports: [6379:6379]
    options: >-
      --health-cmd "redis-cli ping"
      --health-interval 10s
      --health-timeout 5s
      --health-retries 5
```

GitHub Actions démarre un conteneur Redis _à côté_ du job. Accessible sur `localhost:6379`. Healthcheck `redis-cli ping`.

Les tests peuvent donc utiliser Redis pour les locks distribués (`OTP_SEND_LOCK_KEY`) sans avoir à provisionner un Redis externe.

## `environment: OC`

```yaml
e2e:
  runs-on: ubuntu-latest
  environment: OC
```

- Il contient un secret, `IGOR_API_KEY`. L'identifiant et le mot de passe du dashboard, eux, sont écrits en clair dans le workflow&nbsp;: l'Igoristan est un site de démonstration, et tout le monde les connaît.
- Peut requérir une approbation manuelle avant de lancer (utile si on consomme du quota).

La personne qui lance le workflow doit avoir accès à cet environnement.

## Artefacts

```yaml
- name: Upload screenshots
  if: always()
  uses: actions/upload-artifact@v7
  with:
    name: screenshots # ... logs, reports
    path: ${{ github.workspace }}/.screenshots/
    retention-days: 30
    include-hidden-files: true
```

`if: always()` garde ces fichiers même quand le run échoue, et c'est justement là qu'on en a besoin. Il y a trois archives, conservées 30 jours&nbsp;:

1. `.screenshots/`&nbsp;: toutes les captures d'écran.
2. `.ocarina_logs/`&nbsp;: les logs, rangés en `cycle/campaign/suite/test.log`.
3. `.reports/`&nbsp;: sorties des plugins (DOCX + JSON).

## Un cache qui suit `pyproject.toml`

```yaml
- uses: actions/cache@v5
  with:
    path: .venv
    key: venv-${{ runner.os }}-py-${{ hashFiles('pyproject.toml') }}
```

`hashFiles('pyproject.toml')`&nbsp;: quand `pyproject.toml` change, pour une nouvelle dépendance par exemple, la clé du cache change aussi. L'ancien cache n'est plus utilisé, et tout est réinstallé proprement.

## `Setup Firefox`

```yaml
- name: Setup Firefox
  uses: browser-actions/setup-firefox@<commit-sha>
```

Cette action publique installe Firefox, que pilotera le `geckodriver` téléchargé juste avant.

Toutes les actions qui ne viennent pas de GitHub (sans le préfixe `actions/`) sont épinglées par SHA, pour limiter le risque de _Supply Chain Attack_.
