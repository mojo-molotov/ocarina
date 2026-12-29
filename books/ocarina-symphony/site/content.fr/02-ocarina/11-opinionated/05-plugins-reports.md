---
title: "02.11.05 — Plugins de rapport"
description: "Les plugins de rapport opt-in d'Ocarina : pretty_print_results, results_to_json, generate_docx_proof et timing, exécutables en séquence ou en parallèle."
weight: 5
date: 2026-05-20
series: ["opinionated"]
series_order: 5
tags: ["ocarina"]
---

# 02.11.05&nbsp;—&nbsp;Plugins de rapport

> Dossier source&nbsp;: [`src/ocarina/opinionated/plugins/reports/`](https://github.com/mojo-molotov/ocarina/tree/main/src/ocarina/opinionated/plugins/reports)
>
> `pretty_print_results`, `results_to_json`, `generate_docx_proof` et `timing`. On prend ceux qu'on veut, et `run_plugins` les lance tous en même temps. Le manifeste du run et le dashboard ont leur propre page&nbsp;: [`07-run-manifest-dashboard.md`](07-run-manifest-dashboard.md).

## `pretty_print_results`

```python
# src/ocarina/opinionated/plugins/reports/pretty_print_results.py
def pretty_print_results(results: TestCycleResults, *, with_colors: bool = False) -> None:
    """Display the full test results."""
```

```
Campaign
• Suite
  › Test case 1
    » PASSED
      ↻ Attempt 1: HttpErrorPageReachedError (app_or_test)
  › Test case 2
    » FAILED
      → Error message
        ⫸ At step 3
  › Test case 3
    » SKIPPED

Test results:
1 FAILED | 1 PASSED | 1 SKIPPED
1 RETRIED, 1 FLAKY
```

| Aspect         | Détail                                                                               |
| -------------- | ------------------------------------------------------------------------------------ |
| **Hiérarchie** | La campagne, puis la suite `•`, le test `›` et son résultat `»`                      |
| **Niveaux**    | `PASSED` en vert, `FAILED` en rouge, `SKIPPED` sans couleur, avec `with_colors=True` |
| **Erreur**     | Le message, et l'étape où le test a échoué («&nbsp;_At step 3_&nbsp;»)               |
| **Tentatives** | Une ligne `↻` par tentative ratée puis rejouée, avec son erreur et sa cause          |
| **Résumé**     | Les totaux, en bas. La ligne `RETRIED, FLAKY` n'apparaît que s'il y a eu des rejeux  |

## `results_to_json`

```python
def generate_json_results(*, results: TestCycleResults, output_dir: Path, logger: ILogger) -> None:
    """Write test results to a JSON file in results_dir."""
    output_dir.mkdir(parents=True, exist_ok=True)
    max_stem_length = 8
    max_attempts = 500
    for _ in range(max_attempts):
        filename = f"{uuid.uuid4().hex[:max_stem_length]}.json"
        file_path = output_dir / filename
        if not file_path.exists():
            break
    else:
        raise RuntimeError(f"Can't generate unique JSON filename in: {output_dir}.")
```

```json
{
  "Campaign": {
    "Suite": {
      "test_case": [
        {"status": "success" | "fail", "error": "...", ...timeline},
        steps_count,
        test_id
      ]
    }
  }
}
```

```python
def _result_to_serializable(v: Any) -> dict[str, str]:
    if is_ok(v):
        return {"status": "success"}
    if is_fail(v):
        return {"status": "fail", "error": str(v.error)}
    raise TypeError(f"Expected Ok or Fail instances, but got: {type(v)}")
```

Un test _skippé_ s'écrit `[null, -1, test_id]`. Pour tous les autres, les versions qui suivent la `1.1.14` ajoutent le déroulement du test. Voici celui d'un vrai run, où le test a réussi à la troisième tentative&nbsp;:

```json
{
  "status": "success",
  "started_at": "2026-12-29T10:16:06.914248+00:00",
  "finished_at": "2026-12-29T10:16:44.832744+00:00",
  "duration_s": 37.918,
  "retried": true,
  "flaky": true,
  "retries": [
    {
      "attempt": 1,
      "started_at": "2026-12-29T10:16:06.914248+00:00",
      "finished_at": "2026-12-29T10:16:22.630386+00:00",
      "cause": "app_or_test",
      "error_type": "HttpErrorPageReachedError",
      "error_message": "HTTP error page: 500 | Igoristan",
      "log_excerpt": "..."
    },
    ...
  ]
}
```

Ces champs s'ajoutent aux anciens, sans rien déplacer&nbsp;: un script qui lisait `status` et `error` marche toujours. `retried` dit qu'il a fallu plusieurs tentatives, et `flaky` que c'est la faute de l'application ou du test, pas seulement d'un navigateur qui a planté (cf. [`../05-orchestration/09-attempts-and-failure-causes.md`](../05-orchestration/09-attempts-and-failure-causes.md)).

Le nom du fichier est tiré au hasard, sur 8 caractères hexadécimaux. Il y a plus de quatre milliards de possibilités, et si le fichier existe quand même, on en tire un autre.

## `generate_docx_proof`

```python
def generate_docx_proof(
    *,
    logs_root: Path,
    output_root: Path,
    logger: ILogger,
    screenshot_needle: str = _DEFAULT_SCREENSHOT_NEEDLE,
    utc_date_regex: re.Pattern[str] = _DEFAULT_UTC_DATE_REGEX,
    format_date: Callable[[datetime], str] = _default_format_date,
    auto_create_unique_directory: bool = True,
    max_workers: int = 1,
) -> None:
    """Transform text log files from automated tests into formatted Word documents,
    including screenshots."""
```

1. **Crée un sous-répertoire unique** sous `output_root` (UUID hex 4 chars).
2. **Parcourt l'arbre de logs** (`logs_root/campaign/suite/test.log`).
3. **Pour chaque `.log`**&nbsp;: crée un `.docx`.
4. **Dans chaque `.docx`**&nbsp;:
   - Heading 1&nbsp;: nom de campagne.
   - Heading 2&nbsp;: nom de suite.
   - Heading 3&nbsp;: nom de cas.
   - Body&nbsp;: lignes des logs, avec dates UTC adaptées à l'heure locale.
   - Quand la ligne contient `"Screenshot: <path>"`&nbsp;: insère l'image.

### Génération parallélisée (depuis 1.1.9)

Chaque cas constitue une opération disque indépendante&nbsp;: il lit son log,
construit son `Document` et écrit dans un fichier de sortie qui lui est propre.
Les cas se parallélisent donc sans accroc. Depuis Ocarina `1.1.9`, la
génération peut être parallélisée à la demande, via `max_workers`&nbsp;:

- **`max_workers <= 1` (par défaut)**&nbsp;: le traitement séquentiel d'origine,
  inchangé — aucune liste matérialisée, aucun pool, aucun thread.
- **`max_workers > 1`**&nbsp;: les cas sont répartis sur un `ThreadPoolExecutor`
  dont le nombre de workers est borné au nombre de cas. Le seul objet partagé
  est le `logger`, dont les écritures peuvent s'entrelacer — sans conséquence
  pour un reporter best-effort.

Le gain est réel mais se prête mal à un multiplicateur unique&nbsp;: il dépend
du nombre de cas, de la taille des logs et du poids des images. Sur la CI e2e
d'`ocarina-with-playwright-example` (50 DOCX), l'activer divise presque par
deux la durée de génération.

```python
_DEFAULT_UTC_DATE_REGEX = re.compile(r"\[UTC_DATE::([^]]+)]")

def _default_format_date(local_dt: datetime) -> str:
    return local_dt.strftime("[%m/%d/%Y | %Hh%M:%S.%f]")

def _replace_utc_date(line: str, *, utc_date_regex, format_date) -> str:
    def _repl(m: re.Match[str]) -> str:
        with suppress(Exception):
            local_dt = datetime.fromisoformat(m.group(1).replace("Z", "+00:00")).astimezone()
            return format_date(local_dt)
        return m.group(0)
    return utc_date_regex.sub(_repl, line)
```

→ `[UTC_DATE::2026-05-18T09:42:31.123456+00:00]` devient `[05/18/2026 | 11h42:31.123456]` (heure locale).

### Formateur de date personnalisé (depuis 1.1.10)

Le format américain par défaut ci-dessus (`_default_format_date`) n'est plus
figé dans le code. Depuis Ocarina `1.1.10`, `generate_docx_proof` accepte un
callable `format_date`&nbsp;: il reçoit la date du marqueur **déjà ramenée à
l'heure locale** et renvoie le texte de remplacement complet, crochets compris.
C'est donc à l'utilisateur de décider de la mise en forme.

```python
generate_docx_proof(
    logs_root=...,
    output_root=...,
    logger=...,
    format_date=lambda dt: dt.strftime("FR[%d/%m/%Y à %Hh%M:%S]"),
)
```

→ le même marqueur s'affiche désormais `FR[18/05/2026 à 11h42:31]`. Sans
argument, le format par défaut demeure l'affichage américain&nbsp;: le code
appelant existant n'a rien à changer.

### Génération plus prudente (depuis 1.1.10)

`1.1.10` met aussi la génération à l'abri des courses entre workers et la rend
plus honnête sur les échecs partiels&nbsp;:

- **Réservation atomique du chemin**&nbsp;: le repli sur un nom raccourci (quand
  un nom est trop long) ne procède plus en deux temps (vérifier l'existence puis
  créer). Le fichier est réservé en un seul appel système —
  `os.open(new_path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o644)` — si bien que
  deux workers parallélisés ne peuvent plus revendiquer en même temps le même
  nom dérivé d'un UUID. Une tentative qui échoue supprime au passage son fichier
  témoin via `docx_path.unlink()`.
- **Statistiques de génération**&nbsp;: le compteur interne devient un
  `_GenerationStats(attempted, succeeded)` plutôt qu'un simple `int`, ce qui
  permet de distinguer les cas découverts des fichiers réellement écrits. Le
  reporter affiche alors le ratio — `Generated 1/2 DOCX` en cas d'échec partiel
  — et signale `every DOCX generation failed` au lieu du trompeur `no test case
found` lorsque rien n'a été écrit.
- **Unicité des noms insensible à la casse**&nbsp;: les noms de campagne, de
  suite et de cas de test sont désormais comparés via la clé
  `unicodedata.normalize("NFC", name).casefold()`, si bien que `Login` et
  `login` sont reconnus comme un doublon, comme il se doit (`names must be unique
(case-insensitive)`). Les noms d'origine restent intacts dans le modèle&nbsp;:
  seule la clé de comparaison subit le `casefold`.

### Détection des screenshots

```python
_DEFAULT_SCREENSHOT_NEEDLE = "Screenshot: "
```

Quand une ligne contient ce repère, le plugin lit le chemin qui le suit et insère l'image dans le document. Si un nom de fichier est trop long, il est remplacé par un nom plus court.

## `timing`

```python
from contextlib import contextmanager

@contextmanager
def timing(*, prefix: str = "Duration:", seconds_label: str = "seconds"):
    start = time.perf_counter()
    interrupted = False
    try:
        yield
    except (KeyboardInterrupt, WarmupTimeoutError):
        interrupted = True
        raise
    finally:
        if not interrupted:
            end = time.perf_counter()
            elapsed = end - start
            human_readable = format_elapsed(elapsed)
            p = f"{prefix} " if prefix else ""
            print(f"\n{p}{human_readable} ({elapsed:.2f} {seconds_label})")
```

```python
with timing(prefix="Tests duration:"):
    bootstrap(...)
```

→ À la sortie du `with`&nbsp;:

> Tests duration: 5 minutes and 23 seconds (323.45 seconds)

Notes&nbsp;:

- **`interrupted = True`** si `KeyboardInterrupt` ou `WarmupTimeoutError`&nbsp;: la durée d'un run interrompu n'apprendrait rien, donc elle n'est pas affichée.
- **`format_elapsed`**&nbsp;: écrit la durée comme on la dirait (`5 minutes and 23 seconds`).

## `format_elapsed`

```python
def format_elapsed(seconds: float) -> str:
    secs = int(seconds)
    days, secs = divmod(secs, 86400)
    hours, secs = divmod(secs, 3600)
    minutes, secs = divmod(secs, 60)

    parts = []
    if days: parts.append(f"{days} day{'s' if days > 1 else ''}")
    if hours: parts.append(f"{hours} hour{'s' if hours > 1 else ''}")
    if minutes: parts.append(f"{minutes} minute{'s' if minutes > 1 else ''}")
    if secs or not parts:
        parts.append(f"{secs} second{'s' if secs > 1 else ''}")

    if len(parts) > 1:
        return ", ".join(parts[:-1]) + " and " + parts[-1]
    return parts[0]
```

Le singulier et le pluriel sont gérés, et les parties sont séparées par des virgules, puis un «&nbsp;_and_&nbsp;»&nbsp;: «&nbsp;_2 hours, 5 minutes and 3 seconds_&nbsp;».

## Lancer tous les plugins avec `run_plugins`

```python
def run_plugins(*plugins: Effect, exceptions_logger: ILogger) -> None:
    if not plugins:
        return

    def _run_plugin(plugin: Effect, exceptions_logger: ILogger) -> None:
        try:
            plugin()
        except Exception as exc:
            exceptions_logger.exception("The plugin failed.", exc=exc)

    if len(plugins) == 1:
        _run_plugin(plugins[0], exceptions_logger)
        return

    with ThreadPoolExecutor(max_workers=len(plugins)) as executor:
        futures = [executor.submit(_run_plugin, plugin, exceptions_logger) for plugin in plugins]
        for f in futures:
            f.result()
```

- **Un seul plugin** est lancé directement, sans créer de thread.
- **Plusieurs plugins** ont chacun leur thread, et tournent en même temps.
- **Un plugin qui plante n'arrête pas les autres**&nbsp;: `_run_plugin` attrape l'exception et l'écrit avec `exceptions_logger`.

Si un plugin a besoin du résultat d'un autre, il faut donc les mettre dans la même fonction, l'un après l'autre. C'est le cas du dashboard, qui lit le manifeste (cf. [`07-run-manifest-dashboard.md`](07-run-manifest-dashboard.md)).

Le plus lent est `generate_docx_proof`, qui relit tous les logs, fabrique les documents Word et y insère les images. À côté, `generate_json_results` est presque instantané. Comme ils tournent en même temps, on attend seulement le plus lent, et non la somme des deux. Et depuis la `1.1.9`, `generate_docx_proof` peut lui-même répartir son travail (voir plus haut).

## Pourquoi `run_plugins` prend `results` _en argument_

```python
def bootstrap[T](
    *,
    test_cycle: TestCycle[T],
    run_plugins: Callable[[TestCycleResults], None],
    post_exec: Callable[[TestCycleResults], None] | None = None,
    saturate_workers: bool = True,
) -> None:
    results = test_cycle.run_all(saturate_workers=saturate_workers)
    run_plugins(results)
    if post_exec:
        post_exec(results)
```

L'utilisateur fournit un `run_plugins: Callable[[TestCycleResults], None]`&nbsp;:

```python
run_plugins=lambda results: run_plugins(
    lambda: generate_docx_proof(logs_root=..., output_root=..., logger=...),
    lambda: generate_json_results(results=results, output_dir=..., logger=...),
    exceptions_logger=...,
),
```

Le même nom désigne ici deux choses&nbsp;: à gauche, le paramètre de `bootstrap`, qui reçoit `results`&nbsp;; à droite, la fonction du framework, qui lance les plugins.

`generate_docx_proof` n'a pas besoin de `results`, puisqu'il lit les logs sur le disque. `generate_json_results`, si. Grâce à la lambda, chaque plugin prend ce dont il a besoin.
