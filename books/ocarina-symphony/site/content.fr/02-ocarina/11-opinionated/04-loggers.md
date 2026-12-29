---
title: "02.11.04 — Loggers : terminal, fichiers, silence et événements"
description: "Les loggers fournis avec Ocarina : PrintLogger, FileLogger, PrintAndFileLogger, MutedLogger, et EventLogger, qui enregistre tout ce que disent les autres."
weight: 4
date: 2026-05-20
series: ["opinionated"]
series_order: 4
tags: ["ocarina"]
---

# 02.11.04&nbsp;—&nbsp;Loggers&nbsp;: terminal, fichiers, silence et événements

> Dossier source&nbsp;: [`src/ocarina/opinionated/loggers/`](https://github.com/mojo-molotov/ocarina/tree/main/src/ocarina/opinionated/loggers)
>
> `PrintLogger` écrit dans le terminal, `FileLogger` dans des fichiers, `PrintAndFileLogger` dans les deux, et `MutedLogger` nulle part. `create_matching_logger` choisit entre les quatre. Un cinquième, `EventLogger`, s'ajoute par-dessus n'importe lequel pour garder une trace exploitable par un programme.

## `create_matching_logger`

```python
LOGGERS_CHOICES: list[SupportedLogger] = ["mute", "terminal", "file", "terminal+file"]

def create_matching_logger(
    logger_mode: SupportedLogger,
    base_dir: Path = _DEFAULT_LOG_DIR,
) -> ILogger:
    dispatchers: dict[SupportedLogger, Thunk[ILogger]] = {
        "mute": lambda: MutedLogger(),
        "terminal": lambda: PrintLogger().set_prefix(_terminal_prefix),
        "file": lambda: FileLogger(base_dir=base_dir).set_prefix(_file_prefix),
        "terminal+file": lambda: PrintAndFileLogger(
            PrintLogger().set_prefix(_terminal_prefix),
            FileLogger(
                base_dir=base_dir,
                with_flush_effect=False,
                with_fallback_on_print_logger_when_no_taxonomy_effect=False,
            ).set_prefix(_file_prefix),
        ),
    }
    return dispatchers[logger_mode]()
```

C'est ce que choisit `--logger`, avec `terminal+file` par défaut. Dans le terminal, chaque ligne porte la date et le nom du thread, parce que plusieurs tests y écrivent en même temps. Dans un fichier, la date suffit&nbsp;: il n'appartient qu'à un seul test.

Les logs vont dans `.ocarina_logs/`, à la racine du projet. Si le dossier existe déjà, celui d'hier par exemple, Ocarina n'y touche pas et en crée un nouveau à côté, comme `.ocarina_logs_1a2b3c4d/`. `get_default_log_dir()` donne le dossier de ce run-ci. Par convention, ils sont tous dans le `.gitignore`.

## `PrintLogger`

```python
class PrintLogger(ILogger):
    def __init__(self) -> None:
        self._prefix_thunk: Thunk[str] = lambda: ""
        self._domain_taxonomy: tuple[str, ...] = ("",)

    def set_prefix(self, prefix_thunk: Thunk[str]) -> Self:
        self._prefix_thunk = prefix_thunk
        return self

    def set_domain_taxonomy(self, taxonomy: tuple[str, ...]) -> Self:
        self._domain_taxonomy = taxonomy
        return self

    def raw(self, *args, stream=None, **kwargs) -> None:
        if stream is None:
            stream = sys.stdout
        print(*args, file=stream, **kwargs)

    def info(self, msg, *args, exc=None, **kwargs):
        self._print_log("ℹ️ ", msg, *args, exc=exc, stream=sys.stdout)
    # ... id. pour critical / error / warning / debug / success / test_name ...
```

- **État**&nbsp;: `_prefix_thunk` (Thunk) et `_domain_taxonomy` (tuple).
- **Sortie**&nbsp;: `sys.stderr` pour `critical` et `error`, `sys.stdout` pour tout le reste.
- **Format**&nbsp;: `<préfixe> <emoji> <taxonomie> — <message>`. Chaque niveau a son emoji&nbsp;: 💥 `critical`, 🛑 `error`, ⚠️ `warning`, ℹ️ `info`, 🐞 `debug`, 🧪 `test_name` et ✅ `success`.
- **`cleanup()`**&nbsp;: ne fait rien.

## `FileLogger`

```python
@final
class FileLogger(PrintLogger):
    def __init__(
        self, *,
        base_dir: Path,
        with_flush_effect: bool = True,
        with_fallback_on_print_logger_when_no_taxonomy_effect: bool = True,
    ) -> None:
        self._base_dir = base_dir
        self._with_flush_effect = with_flush_effect
        self._with_fallback_on_print_logger_when_no_taxonomy_effect = (
            with_fallback_on_print_logger_when_no_taxonomy_effect
        )
        super().__init__()

    @property
    def _log_file_path(self) -> Path:
        if len(self._domain_taxonomy) == 1:
            folder_path = self._base_dir
            file_name = f"{self._domain_taxonomy[0]}.log"
        else:
            folder_path = self._base_dir.joinpath(*self._domain_taxonomy[:-1])
            file_name = f"{self._domain_taxonomy[-1]}.log"
        folder_path.mkdir(parents=True, exist_ok=True)
        return folder_path / file_name
```

| Taxonomy                                               | Folder                           | File                                        |
| ------------------------------------------------------ | -------------------------------- | ------------------------------------------- |
| `("")`                                                 | &nbsp;—&nbsp;                    | &nbsp;→&nbsp;Fallback PrintLogger si activé |
| `("annoncements",)`                                    | `base_dir`                       | `annoncements.log`                          |
| `("e2e", "Login")`                                     | `base_dir/e2e`                   | `Login.log`                                 |
| `("e2e", "Login", "happy paths", "Login without OTP")` | `base_dir/e2e/Login/happy paths` | `Login without OTP.log`                     |

La **taxonomie devient l'arborescence**. Les rapports DOCX (cf. [`05-plugins-reports.md`](05-plugins-reports.md)) parcourent ces dossiers et fabriquent un `.docx` par cas de test.

## `PrintAndFileLogger`

```python
class PrintAndFileLogger(ILogger):
    # self._print_logger = print_logger
    # self._file_logger = file_logger

    def info(self, msg, *args, **kwargs):
        self._print_logger.info(msg, *args, **kwargs)
        self._file_logger.info(msg, *args, **kwargs)
    # … pareil pour les autres niveaux …
```

Il ne fait rien lui-même&nbsp;: il contient un `PrintLogger` et un `FileLogger`, et transmet chaque appel aux deux. C'est ce qu'utilise `terminal+file`&nbsp;: on suit le run dans le terminal, et les fichiers restent pour les rapports.

## `MutedLogger`

```python
class MutedLogger(ILogger):
    def set_prefix(self, prefix_thunk): return self
    def set_domain_taxonomy(self, taxonomy): return self
    def raw(self, *args, stream=None, **kwargs): pass
    def info(self, msg, *args, exc=None, **kwargs): pass
    # … etc, tout est pass …
    def cleanup(self): pass
```

Il sert dans les tests internes du framework, dont la sortie doit rester lisible, dans `match_page` quand on ne lui donne pas de logger, et dans les benchmarks, où écrire un log fausserait la mesure.

## `EventLogger`&nbsp;: garder ce que les autres effacent

Un test échoue, puis réussit à la tentative suivante. Entre les deux, `cleanup()` a supprimé son fichier de log. Et le terminal, lui, mélange les lignes de tous les workers. Comment un rapport pourrait-il montrer ce qui s'est passé pendant la première tentative&nbsp;?

`EventLogger`, ajouté après la `1.1.14`, enveloppe un autre logger. Il lui transmet chaque appel, donc rien ne change ni dans le terminal, ni dans les fichiers. Et au passage, il note chaque ligne sous forme d'**événement**&nbsp;:

```python
events = EventsLog(Path(".reports") / "events" / f"{run_id}.jsonl")   # un seul pour tout le run

def create_logger() -> ILogger:
    return EventLogger(create_matching_logger("terminal+file"), events=events)
```

Voici l'un des événements d'un vrai run&nbsp;: la première tentative d'un test qui en a demandé trois.

```json
{
  "at": "2026-12-29T10:16:22.321829+00:00",
  "worker": "ThreadPoolExecutor-5_0",
  "taxonomy": [],
  "test": ["e2e", "Random pages", "Level 1", "Random error page render"],
  "attempt": 1,
  "watcher": null,
  "step": 2,
  "kind": "warning",
  "message": "Random error page render -- Test died! Life: 1/9",
  "path": null,
  "error_type": null,
  "error_message": null
}
```

Tout ce qu'un rapport voudrait savoir a son propre champ&nbsp;: quel test, quelle tentative, quelle étape. Il n'a donc plus à le deviner à partir d'une ligne de texte. Dans le fichier, chaque événement tient sur une seule ligne (c'est le format JSONL). Elle est écrite aussitôt, si bien qu'un run interrompu laisse quand même un fichier lisible.

- **Une capture d'écran** est un événement à part, de type `screenshot`, et `path` donne le chemin de l'image.
- **Une ligne écrite par un watcher** a le nom du watcher dans `watcher`. Son `step` vaut `null`, parce qu'un watcher tourne à côté du test et n'a pas d'étape à lui.
- **`cleanup()`** est transmis au logger enveloppé, mais les événements restent.

Le test, la tentative et le watcher viennent de `set_scope` (cf. [`../09-ports.md`](../09-ports.md)).

Ces événements alimentent ensuite le manifeste du run, puis le dashboard (cf. [`07-run-manifest-dashboard.md`](07-run-manifest-dashboard.md)).

## `set_prefix`, `Thunk`, `format_metadata_str`

```python
# src/ocarina/opinionated/loggers/utils/format_metadata_str.py
def _format_metadata_str(*, namespace: str, metadata: str) -> str:
    return "[" + namespace + "::" + metadata + "]"


def format_utc_date_metadata_str() -> str:
    return _format_metadata_str(
        namespace="UTC_DATE",
        metadata=datetime.now(UTC).isoformat(),
    )


def format_current_thread_metadata_str() -> str:
    return _format_metadata_str(namespace="THREAD", metadata=current_thread().name)


def concat_metadata(*formatters: Thunk[str]) -> str:
    ...
```

```
[UTC_DATE::2026-05-18T09:42:31.123456+00:00]
[THREAD::ThreadPoolExecutor-0_2]
```

Le `[UTC_DATE::...]` est **consommé en aval** par `generate_docx_proof`&nbsp;:

```python
_DEFAULT_UTC_DATE_REGEX = re.compile(r"\[UTC_DATE::([^]]+)]")

def _replace_utc_date(line: str, *, utc_date_regex: re.Pattern[str],
                      format_date: Callable[[datetime], str]) -> str:
    def _repl(m: re.Match[str]) -> str:
        with suppress(Exception):
            local_dt = datetime.fromisoformat(m.group(1).replace("Z", "+00:00")).astimezone()
            return format_date(local_dt)
        return m.group(0)
    return utc_date_regex.sub(_repl, line)
```

Dans le DOCX, chaque `[UTC_DATE::...]` devient une date à l'heure locale. Le logger et le plugin doivent donc rester d'accord sur ce format.

`set_prefix`&nbsp;:

```python
exceptions_logger = PrintLogger()
    .set_prefix(
        lambda: concat_metadata(
            format_utc_date_metadata_str,
            format_current_thread_metadata_str,
        )
    )
    .set_domain_taxonomy(("Post-execution plugins",))
```

Chaque log a son préfixe `[UTC_DATE::...][THREAD::...]`, recalculé _paresseusement_ à chaque appel.

## `cleanup()`

```python
def cleanup(self) -> None:
    if self._has_taxonomy():
        log_file_path = self._log_file_path
        if log_file_path.exists():
            if self._with_flush_effect:
                ...                        # affiche le contenu dans le terminal
            with suppress(Exception):
                log_file_path.unlink()
```

`TestFlow` l'appelle avant de rejouer un test (cf. [`../05-orchestration/03-test-flow-retries.md`](../05-orchestration/03-test-flow-retries.md)). Le fichier de la tentative ratée est supprimé, et la suivante en écrit un nouveau, au même endroit.

`with_flush_effect` vaut `True` par défaut&nbsp;: le contenu du fichier est affiché dans le terminal juste avant d'être supprimé. Avec `--logger file`, c'est la seule trace que laisse une tentative ratée dans le terminal. `terminal+file` le désactive, puisque tout y a déjà été affiché.

## Quand la taxonomie est vide

Sans taxonomie, un `FileLogger` ne sait pas dans quel fichier écrire. Par défaut, il écrit alors dans le terminal, plutôt que de perdre le message ou de créer un fichier sans nom. C'est le rôle de `with_fallback_on_print_logger_when_no_taxonomy_effect`. `terminal+file` le désactive aussi, sinon la ligne s'afficherait deux fois.
