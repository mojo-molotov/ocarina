---
title: "02.11.07 — Du run au dashboard"
description: "Raconter un run entier dans un fichier JSON avec generate_run_manifest, en faire un site avec generate_dashboard, et ce qu'il faut cacher avant de le publier."
weight: 7
date: 2026-12-29
series: ["opinionated"]
series_order: 7
tags: ["ocarina"]
---

# 02.11.07&nbsp;—&nbsp;Du run au dashboard

> Fichiers source&nbsp;: [`run_manifest.py`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/opinionated/plugins/reports/run_manifest.py), [`dashboard.py`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/opinionated/plugins/reports/dashboard.py), [`run_id.py`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/opinionated/infra/run_id.py) et [`js/packages/dashboard/`](https://github.com/mojo-molotov/ocarina/tree/main/js/packages/dashboard)
>
> Ajouté dans la `1.2.0`.

Le run de cette nuit a échoué, et on veut comprendre pourquoi. Le JSON dit quel test est tombé. Les captures d'écran sont dans un dossier, avec des noms tirés au hasard. Les logs sont dans un autre. Et si le run d'hier est encore là, il faut comparer les dates pour savoir quel fichier appartient à quel run.

Toutes les informations existent, mais rien ne les relie. C'est le travail du **manifeste**&nbsp;: un seul fichier JSON qui raconte tout le run. Le **dashboard** en fait ensuite un site, que toute l'équipe peut lire.

```
  RecordedResult ───────┐
                        ├─► generate_run_manifest ─► <run_id>.json
  EventLogger ─► events ┘                                 │
                                                          ▼
                                                 generate_dashboard ─► le site
```

## Donner un nom au run

Tout commence par un identifiant, créé **une seule fois** au démarrage. Il commence par la date en UTC, donc les runs se rangent tout seuls dans l'ordre, et sa fin est tirée au hasard, pour que deux runs lancés à la même seconde ne se confondent pas.

```python
RUN_ID: Final[str] = create_run_id()   # 20261229T101259Z-08fc1647
EVENTS_FILE: Final[Path] = Path.cwd() / ".reports" / "events" / f"{RUN_ID}.jsonl"
EVENTS: Final[EventsLog] = EventsLog(EVENTS_FILE)


def create_recording_logger(mode: SupportedLogger) -> ILogger:
    return EventLogger(create_matching_logger(mode), events=EVENTS)
```

`create_recording_logger` remplace ensuite `create_matching_logger` dans l'adapter `TestSuite` du projet. Chaque ligne de log est alors enregistrée avec son test, sa tentative et son étape (cf. [`04-loggers.md`](04-loggers.md)).

## Écrire le manifeste, puis le site

Les plugins tournent tous en même temps. Or le dashboard lit le manifeste, qui doit donc être écrit avant. On met les deux dans la même fonction, et c'est elle qu'on donne à `run_plugins`&nbsp;:

```python
def _describe_run(results: TestCycleResults) -> None:
    manifests = Path.cwd() / ".reports" / "runs"
    generate_run_manifest(
        results=results,
        run=RunMetadata(
            run_id=RUN_ID,
            adapter="selenium",
            browser=get_browser(),
            workers=get_max_workers(),
            commit=get_suite_commit(),
            app_version=os.environ.get("APP_VERSION"),
            seed=get_run_seed(),
        ),
        events=EVENTS.events,
        output_dir=manifests,
        logger=create_matching_logger("terminal"),
    )
    generate_dashboard(          # après, puisqu'il lit le manifeste
        manifests_dir=manifests,
        output_dir=Path.cwd() / ".reports" / "dashboard",
        logger=create_matching_logger("terminal"),
    )


run_plugins(
    lambda: generate_docx_proof(...),
    lambda: generate_json_results(...),
    lambda: _describe_run(results),
    exceptions_logger=...,
)
```

## Ce que contient le manifeste

En voici le début, pour un vrai run d'`ocarina-example`&nbsp;:

```json
{
  "schema_version": 1,
  "run": {
    "run_id": "20261229T101259Z-08fc1647",
    "started_at": "2026-12-29T10:13:03.206190+00:00",
    "finished_at": "2026-12-29T10:21:45.344925+00:00",
    "duration_s": 522.139,
    "adapter": "selenium",
    "browser": "firefox",
    "workers": 3,
    ...
  },
  "summary": { "passed": 47, "failed": 0, "skipped": 0, "retried": 1, "flaky": 1 },
  "campaigns": [ ... ]
}
```

`seed` rejoue les choix aléatoires du run, avec `--seed`&nbsp;: les tests copiés, et tout ce qu'un scénario ou un page object tire avec `get_rng()` (`ocarina.infra.run_seed`). Chaque tentative de chaque test a son propre générateur&nbsp;: l'ordre des workers ne change rien. Gardez le même `--workers` et la même sélection de tests. Les choix reviennent, pas forcément le résultat&nbsp;: le timing et l'application testée varient toujours.

`commit` est le commit des tests, que `get_suite_commit` lit dans git, suivi de `-dirty` quand un changement n'est pas commité. `app_version` est la version de l'application testée&nbsp;: vous seul pouvez la connaître. Chacun vaut `null` quand il est inconnu.

Viennent ensuite les campagnes, leurs suites et leurs tests. Pour chaque test, on trouve son résultat et ses tags, mais aussi tout ce qui permet de comprendre un échec&nbsp;:

| Champ               | Ce qu'il raconte                                                 | D'où il vient       |
| ------------------- | ---------------------------------------------------------------- | ------------------- |
| `retries`           | Chaque tentative ratée puis rejouée, avec son erreur et sa cause | Les tentatives      |
| `attempt_logs`      | Le log complet de chaque tentative                               | Les fichiers de log |
| `log`               | Ce qu'a dit chaque étape, tentative après tentative              | `EventLogger`       |
| `warnings`          | Les avertissements, qu'un test réussi ferait oublier             | `EventLogger`       |
| `screenshots`       | Les captures, avec l'étape où elles ont été prises               | `EventLogger`       |
| `watcher_emissions` | Ce que les watchers ont vu, et leurs captures                    | `EventLogger`       |

Une vérification qui compare deux valeurs peut les garder à part de son message&nbsp;: levez `ComparisonError` (`ocarina.custom_errors.test_framework.comparison`), ou une erreur qui en hérite, avec `expected=` et `actual=`. Le test, et chaque tentative rejouée, a alors `expected` et `actual`, et le dashboard les montre côte à côte. Ils valent `null` pour toute autre erreur.

Deux choses à savoir avant de l'utiliser dans un script&nbsp;:

- **Ce qu'on ignore vaut `null`, jamais `0`.** Sans `EventLogger`, `screenshots` vaut `null`&nbsp;: on ne sait pas. Une liste vide veut dire qu'il n'y a pas eu de capture. La nuance compte, parce qu'un graphique qui prendrait `null` pour zéro raconterait n'importe quoi.
- **Les chemins partent du dossier du manifeste.** On peut donc déplacer tout `.reports` sans rien casser, à condition de déplacer les captures avec.

Un second fichier, `latest.json`, indique le dernier manifeste écrit. Un script n'a donc pas à chercher lequel est le plus récent.

## Le dashboard

`@ocarina/dashboard` est un outil Node.js, et [trois démos](https://mojo-molotov.github.io/ocarina/demos/) montrent ce qu'il fait d'un run. Ocarina, lui, reste en Python et n'en a pas besoin&nbsp;: si le dashboard n'est pas installé, `generate_dashboard` écrit un avertissement et le run continue. Il en va de même si le dashboard plante. Un rapport ne fait jamais échouer les tests.

Il s'installe avec `npm install --save-dev @ocarina/dashboard` et demande Node.js 26. `generate_dashboard` ne lance que la version installée dans le projet, dans `node_modules`. Il ne va jamais en chercher une sur Internet pendant un run.

```python
def generate_dashboard(
    *,
    manifests_dir: Path,
    output_dir: Path,
    logger: ILogger,
    options: Sequence[str] = (),
    command: Sequence[str] | None = None,
    timeout: float = 300,
) -> None: ...
```

Le site n'a pas besoin de serveur&nbsp;: on ouvre son `index.html`, et on y voit les résultats, les captures, les tests instables, les navigateurs qui ont planté et les avertissements. Si l'on reconstruit le site dans le même dossier après le run suivant, les anciens runs y restent. Il en garde cinq par défaut, et retient les limites qu'on lui donne.

`options` transmet ces réglages au dashboard&nbsp;:

| Option              | Effet                                                               |
| ------------------- | ------------------------------------------------------------------- |
| `--keep <n>`        | Le nombre de runs à garder, ou `all`                                |
| `--keep-days <n>`   | Retire aussi les runs de plus de `n` jours, sauf le dernier         |
| `--keep-mb <n>`     | Retire aussi les plus anciens runs, pour un site d'au plus `n` Mo   |
| `--theme <fichier>` | Le titre, les couleurs et les polices, dans un fichier JSON         |
| `--note <texte>`    | Une phrase en haut de chaque page                                   |
| `--no-copy-badges`  | Laisse `[COPY 1]` dans les noms, au lieu d'une icône et d'un numéro |

## Avant de publier le site

**Tout ce qu'il y a dans le run se retrouve dans le site**&nbsp;: chaque capture, et les logs complets de chaque tentative. Sur un dépôt public, tout le monde peut donc les lire. Trois choses sont à vérifier.

**Les captures.** Une clé d'API tapée dans un champ s'affiche en clair sur l'image. Playwright sait masquer un champ&nbsp;:

```python
_FIELDS_TO_MASK = "#otp-api-key, #enter-api-key"

page.screenshot(
    path=path,
    full_page=full_page,
    mask=[page.locator(_FIELDS_TO_MASK)],
)
```

Selenium ne sait pas le faire. `ocarina-example` noircit donc le champ juste avant la photo, puis lui rend son apparence. Si le champ n'a pas pu être noirci, il n'y a pas de photo du tout (cf. [`screenshotter.py`](https://github.com/mojo-molotov/ocarina/blob/main/examples/ocarina-example/src/lib/ext/ocarina/adapters/selenium/screenshotter.py)).

Dans les deux cas, il faut masquer la capture de la page entière **et** la capture simple. Ocarina se rabat sur la seconde quand la première échoue, et c'est là que le secret passerait.

**Les messages.** Un `logger.info(f"Connexion avec {password}")` finit dans le manifeste, puis dans le site. Aucun masque ne le rattrapera.

**Les chemins.** Une trace d'erreur Python contient le chemin complet des fichiers, et souvent le nom du compte&nbsp;: `/Users/igor/projets/…`. En CI, ce nom n'apprend rien à personne. Depuis sa propre machine, on réfléchit avant de publier.

Pour la publication elle-même, [`pages.yml`](https://github.com/mojo-molotov/ocarina/blob/main/js/packages/dashboard/examples/pages.yml) est un workflow GitHub Actions tout prêt. Il publie le site même quand des tests ont échoué, car c'est justement là qu'on en a besoin.

GitHub remplace tout le site à chaque publication. Les anciens runs doivent donc être gardés ailleurs. Le workflow les garde sur une branche à part, `dashboard-history`. Cette branche n'a qu'un seul commit, remplacé après chaque run&nbsp;: un run qui quitte le dashboard quitte aussi la branche.
