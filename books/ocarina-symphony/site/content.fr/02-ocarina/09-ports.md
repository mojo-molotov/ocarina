---
title: "02.09 — Ports : ILogger, ITakeScreenshot, et ce qu'un logger peut faire en plus"
description: "Les deux ports dont Ocarina a besoin pour tourner, ILogger et ITakeScreenshot, et les deux capacités qu'un logger est libre d'avoir ou non."
weight: 9
date: 2026-05-20
series: ["ocarina"]
series_order: 9
---

# 02.09&nbsp;—&nbsp;Ports&nbsp;: `ILogger`, `ITakeScreenshot`, et ce qu'un logger peut faire en plus

> Dossier source&nbsp;: [`src/ocarina/ports/`](https://github.com/mojo-molotov/ocarina/tree/main/src/ocarina/ports)
>
> Pour tourner, Ocarina n'a besoin que de deux ports. Le reste (`WebDriversPool`, `Screenshotter`, etc.) vit dans `infra/`, pas dans `ports/`. Un _port_ dit de quoi le DSL a besoin, et l'_infra_ contient les _adapters_ qui le lui apportent.
>
> Le dossier contient aussi deux capacités facultatives pour les loggers, `IReadableLog` et `IScopedLogger`, ajoutées après la `1.1.14`.

## `ILogger`

```python
class ILogger(ABC):
    @abstractmethod
    def set_prefix(self, prefix_thunk: Thunk[str]) -> Self: ...

    @abstractmethod
    def set_domain_taxonomy(self, taxonomy: tuple[str, ...]) -> Self: ...

    @abstractmethod
    def raw(self, *args: object, stream: SupportsWrite[str] | None = None, **kwargs: object) -> None: ...

    @abstractmethod
    def critical(self, msg: str, *args, exc: Exception | None = None, **kwargs) -> None: ...

    @abstractmethod
    def error(self, msg: str, *args, exc: Exception | None = None, **kwargs) -> None: ...

    @abstractmethod
    def warning(self, msg: str, *args, exc: Exception | None = None, **kwargs) -> None: ...

    @abstractmethod
    def info(self, msg: str, *args, exc: Exception | None = None, **kwargs) -> None: ...

    @abstractmethod
    def debug(self, msg: str, *args, exc: Exception | None = None, **kwargs) -> None: ...

    @abstractmethod
    def test_name(self, msg: str, *args, exc: Exception | None = None, **kwargs) -> None: ...

    @abstractmethod
    def success(self, msg: str, *args, exc: Exception | None = None, **kwargs) -> None: ...

    @abstractmethod
    def exception(self, msg: str, *args, exc: Exception | None = None, **kwargs) -> None: ...

    @abstractmethod
    def cleanup(self) -> None: ...
```

| Méthode                                     | Sémantique                                                                                                                              |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `set_prefix(thunk)`                         | Préfixe **paresseux** appliqué à chaque log (pour timestamps, threads…). Retourne `Self`, pour enchaîner les appels.                    |
| `set_domain_taxonomy(taxonomy)`             | Définit la hiérarchie de domaine (`(cycle, campaign, suite, test)`). C'est de là que le `FileLogger` tire son arborescence de fichiers. |
| `raw(*args, stream=None)`                   | Écriture brute, sans format (utilisé par les plugins de rapport).                                                                       |
| `critical / error / warning / info / debug` | Niveaux standards. Chaque méthode accepte `exc=` pour passer une exception et la formatter.                                             |
| `test_name(msg)`                            | Niveau custom&nbsp;: annonce le test en cours (`logger.test_name(test.name)`).                                                          |
| `success(msg)`                              | Niveau custom&nbsp;: assertion réussie (utilisé par les `.success(...)` handlers).                                                      |
| `exception(msg, exc=)`                      | Logue une exception avec traceback complet.                                                                                             |
| `cleanup()`                                 | Remet le log à zéro avant un rejeu. Le `FileLogger` supprime son fichier.                                                               |

## Trois choses qui ne sont _pas_ dans `ILogger`

- **Pas de `set_level()`**&nbsp;: le niveau est géré par l'implémentation (ex. `MutedLogger` filtre tout).
- **Pas de `add_handler()`**&nbsp;: contrairement au `logging.Logger` de la bibliothèque standard. Pour combiner deux loggers, on en écrit un troisième qui les contient, comme `PrintAndFileLogger`.
- **Pas de `child(name)`**&nbsp;: la taxonomy est passée _en bloc_ avec `set_domain_taxonomy`.

## `set_prefix(thunk)`

```python
logger.set_prefix(lambda: f"[{datetime.now().isoformat()}]")
```

Une simple `str` serait calculée une fois pour toutes, _au moment du `set_prefix`_. Avec un `Thunk`, le préfixe est recalculé _à chaque ligne de log_, ce qu'il faut pour afficher l'heure.

```python
exceptions_logger = PrintLogger().set_prefix(
    lambda: concat_metadata(
        format_utc_date_metadata_str,
        format_current_thread_metadata_str,
    )
)
```

Le préfixe résultant ressemble à `[UTC_DATE::2026-05-18T09:42:31.123456+00:00][THREAD::ThreadPoolExecutor-0_2]`.

Le `[UTC_DATE::...]` est consommé _en aval_ par le plugin DOCX, qui le remplace par la date locale formatée (`[05/18/2026 | 11h42:31.123456]`). Le format est donc un **contrat** entre le logger et le plugin de génération.

## `set_domain_taxonomy(taxonomy)`

```python
logger.set_domain_taxonomy(("e2e", "Dashboard login", "Login happy paths", "Login - without OTP"))
```

Conséquence côté `FileLogger`&nbsp;: crée `e2e/Dashboard login/Login happy paths/Login - without OTP.log` sous `base_dir`. Cf. [`11-opinionated/04-loggers.md`](11-opinionated/04-loggers.md)

## `ITakeScreenshot[Driver]`

```python
# src/ocarina/ports/itake_screenshot.py
type ITakeScreenshot[Driver] = Callable[[Driver, ILogger, str], None]
```

- **Un simple alias de type**&nbsp;: n'importe quelle fonction qui prend un driver, un logger et une catégorie convient. Il n'y a rien à hériter.
- **Generic sur `Driver`**&nbsp;: `ITakeScreenshot[WebDriver]` est `(WebDriver, ILogger, str) -> None`.
- **Pas de retour**&nbsp;: prendre une capture est un effet de bord. Si elle échoue, le test continue.

```python
def take_screenshot(driver: WebDriver, logger: ILogger, category: str) -> None:
    create_selenium_screenshotter(driver, logger).take_screenshot(prefix=category)
```

→ Cf. [`10-infra/03-screenshotter.md`](10-infra/03-screenshotter.md) pour la mécanique interne.

## Ce qu'un logger peut faire en plus

Quand un test est rejoué, `TestFlow` voudrait garder le log de la tentative ratée avant qu'il soit effacé. Il faut donc que le logger sache relire ce qu'il a écrit. Mais comment le demander&nbsp;?

On aurait pu ajouter une méthode à `ILogger`. Seulement, tous les loggers déjà écrits par les utilisateurs auraient cessé de fonctionner, puisqu'il leur aurait manqué cette méthode. Et certains ne pourraient pas l'écrire&nbsp;: un `PrintLogger` ne peut pas relire le terminal.

Ces capacités sont donc **facultatives**, et vivent dans deux petits protocoles à part&nbsp;:

```python
# src/ocarina/ports/ireadable_log.py
@runtime_checkable
class IReadableLog(Protocol):
    def read_log(self) -> str: ...


# src/ocarina/ports/iscoped_logger.py
@final
@dataclass(frozen=True, slots=True, kw_only=True)
class LogScope:
    test: tuple[str, ...]        # (cycle, campaign, suite, test_name)
    attempt: int                 # 1 pour la première tentative
    watcher: str | None = None   # None quand c'est le test lui-même qui écrit


@runtime_checkable
class IScopedLogger(Protocol):
    def set_scope(self, scope: LogScope) -> None: ...
```

| Protocole       | Ce que le logger sait faire                                           | À quoi ça sert                                                                                                                                     | Qui l'a                                           |
| --------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `IReadableLog`  | Relire ce qu'il a écrit depuis le dernier `cleanup`                   | Garder le log de chaque tentative (cf. [`05-orchestration/09-attempts-and-failure-causes.md`](05-orchestration/09-attempts-and-failure-causes.md)) | `FileLogger`, `PrintAndFileLogger`, `EventLogger` |
| `IScopedLogger` | Retenir pour quel test, quelle tentative et quel watcher il travaille | Rattacher chaque ligne à sa tentative, sans avoir à le deviner                                                                                     | `EventLogger`                                     |

Ocarina demande au logger s'il a la capacité, et s'en passe s'il ne l'a pas&nbsp;:

```python
def _read_log(logger: ILogger) -> str:
    if not isinstance(logger, IReadableLog):
        return ""
    try:
        return logger.read_log()
    except OSError, UnicodeError:
        return ""
```

C'est `@runtime_checkable` qui rend ce `isinstance` possible. Un logger maison n'a donc rien à déclarer, ni rien à hériter&nbsp;: dès qu'il a une méthode `read_log`, Ocarina s'en sert.

Quant au `except`, il est là parce que ces lignes ne servent qu'au rapport. Un fichier de log illisible ne doit pas faire échouer un test.

## Pourquoi ces deux ports et pas d'autres&nbsp;?

Pourquoi pas un `IDriversPool`&nbsp;? Un `ITestExecutor`&nbsp;? Un `IInvariant`&nbsp;?

**Le pattern d'extension d'Ocarina n'est pas l'héritage**, c'est la **composition par adapters typés**. Les classes du DSL (`TestSuite`, `TestExecutor`, `TestFlow`, `WebDriversPool`) sont _concrètes_ et acceptent des _dépendances_ via leur `__init__`&nbsp;; on remplace le comportement en passant d'autres _instances_.

Seules deux abstractions _méritaient_ d'être des ports&nbsp;:

- `ILogger`, parce qu'Ocarina en fournit plusieurs implémentations (`Print`, `File`, `PrintAndFile`, `Muted`, `Event`) et qu'on peut écrire la sienne.
- `ITakeScreenshot[Driver]`, parce qu'il est appelé _partout_ et qu'on veut pouvoir le remplacer&nbsp;: par un mock dans un test, ou en CI par une version qui envoie les images sur S3.

Tout le reste est _composé_, pas hérité.

## `cleanup()`

Rappel ([`05-orchestration/03-test-flow-retries.md`](05-orchestration/03-test-flow-retries.md))&nbsp;:

```python
if will_retry:
    logger_with_taxonomy.cleanup()           # ◄── ICI
    time.sleep(attempt)
    continue
```

Le `FileLogger` supprime son fichier, et la tentative suivante repart de zéro. Par défaut, il en affiche d'abord le contenu dans le terminal. Avec `terminal+file`, il s'en abstient, puisque tout y a déjà été affiché.

Pour le `PrintLogger`, `cleanup()` ne fait rien. L'`EventLogger` transmet l'appel au logger qu'il enveloppe, mais garde ses propres événements.

## Pourquoi pas un `with`&nbsp;?

Un `with logger: ...` fermerait le logger à la sortie du bloc. Or le même logger sert à _toutes_ les tentatives d'un test. Entre deux tentatives, il ne faut pas le fermer, seulement le remettre à zéro.
