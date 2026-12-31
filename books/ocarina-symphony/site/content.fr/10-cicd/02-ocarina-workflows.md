---
title: "10.02 — Workflows ocarina (framework)"
description: "Les huit workflows CI du dépôt ocarina : tester le framework, les exemples et les livres, puis publier une version sans rien oublier."
weight: 2
date: 2026-05-20
series: ["ci-cd"]
series_order: 2
---

# 10.02&nbsp;—&nbsp;Workflows `ocarina` (framework)

> Huit workflows dans un seul dépôt, qui contient le framework, le dashboard, les trois exemples et les deux livres.

Tout tester à chaque commit prendrait un temps fou, pour rien&nbsp;: corriger une faute dans un livre ne peut pas casser le framework. Chaque workflow ne regarde donc que ce qui le concerne.

| Workflow                                                                                                                               | Quand                                           | Ce qu'il fait                                                                                               |
| -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [`branch_ci.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/branch_ci.yml)                                   | Push sur `feature/**` et `fix/**`               | Le style, les tests et la couverture, sur Ubuntu                                                            |
| [`main_ci.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/main_ci.yml)                                       | Push et pull request vers `main`                | Les mêmes tests, sur Ubuntu et Windows, avec deux versions de Python                                        |
| [`js_ci.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/js_ci.yml)                                           | Quand `js/` change                              | Le format et les tests du dashboard                                                                         |
| [`examples.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/examples.yml)                                     | Quand Ocarina ou un exemple change              | Vérifie que les trois exemples marchent avec cet Ocarina                                                    |
| [`books.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/books.yml)                                           | Quand `books/` change                           | Vérifie et construit les deux livres (cf. [`06-ocarina-melody-workflow.md`](06-ocarina-melody-workflow.md)) |
| [`pages.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/pages.yml)                                           | Appelé par `main_ci` et `release`, ou à la main | Publie le site (cf. [`06-ocarina-melody-workflow.md`](06-ocarina-melody-workflow.md))                       |
| [`release.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/release.yml)                                       | À la main                                       | Prépare une version, puis la publie                                                                         |
| [`unstable_python_full_build.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/unstable_python_full_build.yml) | Le 1er du mois                                  | Les tests sur la prochaine version de Python                                                                |

## `main_ci.yml`&nbsp;: avant d'entrer dans `main`

### Quelles versions de Python&nbsp;?

```yaml
setup:
  runs-on: ubuntu-latest
  outputs:
    python_matrix: ${{ steps.versions.outputs.python_matrix }}
    python_unstable: ${{ steps.versions.outputs.python_unstable }}
  steps:
    - id: versions
      env:
        PYTHON_VERSIONS_INPUT: ${{ github.event.inputs.python_versions }}
      run: |
        echo "python_unstable=3.16-dev" >> $GITHUB_OUTPUT
        if [[ "$PYTHON_VERSIONS_INPUT" == *unstable* ]]; then
          echo 'python_matrix=["3.14","3.15","3.16-dev"]' >> $GITHUB_OUTPUT
        else
          echo 'python_matrix=["3.14","3.15"]' >> $GITHUB_OUTPUT
        fi

test:
  name: Python ${{ matrix.python-version }} on ${{ matrix.os }}
  needs: setup
  continue-on-error: ${{ matrix.python-version == needs.setup.outputs.python_unstable }}
  strategy:
    fail-fast: false
    matrix:
      os: [ubuntu-latest, windows-latest]
      python-version: ${{ fromJSON(needs.setup.outputs.python_matrix) }}
```

Un premier job, `setup`, choisit les versions, et les suivants s'en servent. Quand une nouvelle version de Python sort, il n'y a donc qu'un endroit à modifier.

- **Python 3.14 et 3.15** sont testés à chaque fois, sur Ubuntu et Windows. Cela fait quatre jobs.
- **Python 3.16**, encore en préparation, s'ajoute quand on lance le workflow à la main et qu'on le demande. S'il échoue, `continue-on-error` évite de bloquer le reste.

Avec `fail-fast: false`, un job qui échoue n'arrête pas les autres. On sait ainsi si le problème touche tout le monde, ou seulement Windows.

### L'installation

```yaml
- name: Install
  uses: ./.github/actions/install
  with:
    python-version: ${{ matrix.python-version }}
    only-binary: ${{ matrix.python-version == needs.setup.outputs.python_unstable }}
```

Les trois workflows qui lancent les tests partagent cette [action](https://github.com/mojo-molotov/ocarina/blob/main/.github/actions/install/action.yml). Elle installe les versions exactes de `uv.lock` avec [uv](https://docs.astral.sh/uv/). Ce sont les paquets téléchargés qui sont gardés en cache, pas le `.venv`&nbsp;: uv le refait en quelques secondes, il ne peut donc pas être périmé.

Pour la version en préparation, `only-binary` n'accepte que des paquets déjà compilés. On n'est pas là pour compiler du Rust en CI.

Viennent ensuite `make check-coding-style`, puis `make test`, qui lance les Cram Tests et pytest. `PYTHONUTF8=1` force l'encodage UTF-8, ce qui évite des surprises sous Windows.

### Le rapport Allure et le site

Sur `main`, chaque job envoie ses résultats, même quand les tests échouent. Le job `allure-history` les rassemble et les ajoute à l'historique (cf. [`../04-internal-tests/08-allure-history.md`](../04-internal-tests/08-allure-history.md)). Rien de tout cela ne se passe sur les pull requests, pour deux raisons&nbsp;: des changements qui ne seront peut-être jamais fusionnés n'ont rien à faire dans l'historique, et ce job a le droit d'écrire dans le dépôt, qu'on ne donne pas au code d'un inconnu.

Une fois sur `main`, il ne reste plus qu'à publier&nbsp;:

```yaml
pages:
  name: Site
  needs: allure-history
  uses: ./.github/workflows/pages.yml
```

Le rapport se lit sur https://mojo-molotov.github.io/ocarina/allure-report/

## `branch_ci.yml`&nbsp;: une réponse rapide

Sur une branche de travail, on veut savoir vite si l'on a cassé quelque chose. Ce workflow se contente donc d'Ubuntu et de Python 3.14. Il ne publie rien.

Il affiche aussi la couverture des tests dans le résumé du run, même quand un test échoue. Aucun seuil n'est fixé&nbsp;: c'est une information, pas une condition. La colonne «&nbsp;complexité&nbsp;» est masquée, parce que coverage.py ne la calcule pas. Elle vaudrait toujours 0, et ferait croire à un code d'une simplicité miraculeuse.

## `examples.yml`&nbsp;: les exemples suivent Ocarina

On copie les exemples pour démarrer un projet. Un exemple en retard sur le framework serait donc la pire des documentations&nbsp;: du code qui a l'air officiel et qui ne marche pas.

Pour chaque exemple, sur Ubuntu et Windows, le workflow fait ce que ferait quelqu'un qui le découvre. Il le copie hors du dépôt, l'installe avec l'Ocarina du commit, puis le vérifie&nbsp;: mypy, ruff, les hooks pre-commit, et `main.py --help`, qui suffit à charger tous les imports. La même commande fonctionne sur sa machine&nbsp;:

```bash
bash tooling/check-example.sh ocarina-example .
```

Aucun navigateur n'est ouvert. Les vrais tests visitent des sites en ligne, et un site en panne ne doit pas bloquer une pull request. On les lance donc à la main, en cochant la case `browsers`.

## `js_ci.yml`&nbsp;: le dashboard

Le dashboard, rangé dans `js/`, est un paquet npm. Son format, son code et ses tests sont vérifiés avec Node.js 26, sur Ubuntu et Windows. `oxlint` relit le code&nbsp;: il repère par exemple une vérification que personne n'attend, et qui passerait sans avoir tourné. `npm ci --ignore-scripts` installe les dépendances sans exécuter leurs scripts d'installation, qui sont l'une des portes d'entrée préférées des _Supply Chain Attacks_.

## `release.yml`&nbsp;: publier sans rien oublier

Le paquet Python et les exemples partagent une version. Le dashboard a la sienne, qui ne change que lorsqu'il change. À la main, il faudrait mettre à jour chaque numéro au bon endroit, publier sur PyPI et sur npm, poser un tag, puis mettre les livres en ligne. Il suffirait d'en oublier un.

Le workflow s'en charge, mais **il ne part jamais tout seul**. On le lance à la main, sur `main`, jusqu'à trois fois&nbsp;:

1. **`rehearse`** fabrique et vérifie tout, sans rien publier. C'est la répétition générale.
2. **`release`, avec un numéro de version**, écrit ce numéro dans Ocarina, dans les exemples et dans les pages de ce livre qui citent la version actuelle, puis pousse une branche. Une personne ouvre la pull request, écrit ce qui a changé et la fusionne.
3. **`release`, sans numéro**, publie.

Le dashboard ne part sur npm que si sa version n'y est pas encore. Sinon, les étapes npm sont sautées. S'il a changé sans changer de version, rien n'est publié.

npm passe en premier, car on peut encore y refuser une version. Sur PyPI, rien ne s'annule. Avant chacun des deux, le run s'arrête jusqu'à ce qu'une personne **approuve sur GitHub**.

Sur npm, le workflow ne fait que **mettre en attente** la nouvelle version&nbsp;: personne ne peut encore l'installer. Une personne l'approuve sur npm, avec une double authentification, et la publication attend ce feu vert avant de poser le tag. Un workflow détourné ne pourrait donc pas publier tout seul sur npm.

```
  plan ─► pack ─┬─► verify         ─┐
                ├─► verify-npm     ─┼─► npm ─► pypi ─► npm-approved ─► tag ─► pages ─► published ─► installed
                └─► verify-books   ─┘
```

Les fichiers sont fabriqués une seule fois, par `pack`. Ce sont exactement ceux-là qui sont vérifiés, puis publiés&nbsp;: les trois exemples sont installés avec, sur Ubuntu et Windows, et les livres sont reconstruits. Rien ne part avant que tout soit bon.

Les outils qui les fabriquent viennent d'`uv.lock`, chacun avec sa version exacte et son empreinte&nbsp;: une nouvelle version de l'un d'eux, piratée ou simplement cassée, ne peut pas se glisser dans une release.

Une fois que tout est en ligne, deux jobs vérifient de l'extérieur. `published` compare ce que PyPI et npm servent avec les fichiers vérifiés. `installed` fait ce que fait un utilisateur&nbsp;: il installe un exemple et le dashboard depuis là, et les essaie.

Si une publication s'arrête à mi-chemin, on relance les jobs en échec du même run. Il reprend avec les mêmes fichiers, et saute ce que PyPI et npm ont déjà reçu.

Côté sécurité, il n'y a **aucun mot de passe à voler**. Le job prouve son identité à PyPI et à npm avec un jeton qui ne vaut que pour ce run (`id-token: write`). Il n'y a donc ni clé enregistrée dans GitHub, ni clé qui traîne sur une machine.

## Une fois par mois, la prochaine version de Python

`unstable_python_full_build.yml` se lance le premier de chaque mois, à 3&nbsp;h du matin au fuseau horaire UTC. Les tests tournent alors sur Python 3.16, encore en préparation. On découvre ainsi les problèmes des mois avant la sortie, au lieu de les subir le jour même.

Ce workflow est à part, et ne bloque personne&nbsp;: une version en préparation peut casser pour des raisons qui n'ont rien à voir avec Ocarina. Une fois par mois suffit. Plus souvent, on userait surtout du temps de CI.

Il ne publie aucun rapport&nbsp;: le site montre les tests sur les versions stables de Python. Le résultat se lit dans le journal du run.
