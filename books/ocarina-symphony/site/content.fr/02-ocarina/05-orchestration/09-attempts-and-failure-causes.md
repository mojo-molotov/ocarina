---
title: "02.05.09 — Un test, plusieurs tentatives : pourquoi ça n'a pas marché du premier coup"
description: "Ce qu'Ocarina retient de chaque tentative d'un test, et comment il distingue un navigateur mort d'un test flaky."
weight: 9
date: 2026-12-29
series: ["orchestration"]
series_order: 9
tags: ["ocarina", "selenium"]
---

# 02.05.09&nbsp;—&nbsp;Un test, plusieurs tentatives&nbsp;: pourquoi ça n'a pas marché du premier coup

> Fichiers source&nbsp;: [`src/ocarina/dsl/testing/attempts.py`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/dsl/testing/attempts.py) et [`src/ocarina/dsl/testing/classify_failure.py`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/dsl/testing/classify_failure.py)
>
> Ajoutés après la `1.1.14`.

## Derrière un succès, il y a parfois deux échecs

Un test est affiché comme réussi. A-t-il réussi du premier coup&nbsp;? Pas forcément&nbsp;: `TestFlow` l'a peut-être rejoué plusieurs fois avant d'obtenir ce succès (cf. [`03-test-flow-retries.md`](03-test-flow-retries.md)).

C'est ce qui est arrivé à ce test d'`ocarina-example`. Il ouvre une page de l'Igoristan où il s'attend à trouver une erreur 404. Mais de temps en temps, et c'est fait exprès, le site affiche une erreur 500 à la place. Voici ce que le terminal en dit à la fin du run&nbsp;:

```
  › Random error page render
    » PASSED
      ↻ Attempt 1: HttpErrorPageReachedError (app_or_test)
      ↻ Attempt 2: HttpErrorPageReachedError (app_or_test)

...

Test results:
47 PASSED
1 RETRIED, 1 FLAKY
```

Le test est tombé deux fois sur l'erreur 500, puis il a réussi à la troisième tentative. Avec la `1.1.14`, ce résumé s'arrêtait à `PASSED`. Pour découvrir les deux échecs, il fallait remonter tout le terminal, à la recherche des lignes `Test died! Life: 1/9`.

Désormais, chaque tentative ratée est affichée sous son test, avec son erreur. Le mot entre parenthèses donne la **cause** de l'échec. Il répond à la première question qu'on se pose devant un test rejoué&nbsp;: est-ce que le navigateur a planté, ou est-ce que l'application a mal répondu&nbsp;?

## Ce qu'on garde d'une tentative

À la fin de chaque tentative, `TestFlow` note ce qui vient de se passer dans un `Attempt`&nbsp;:

```python
@final
@dataclass(frozen=True, slots=True, kw_only=True)
class Attempt:
    index: int
    started_at: datetime
    finished_at: datetime
    error: Exception | None = None
    cause: FailureCause | None = None
    log_excerpt: str | None = None
    log: str | None = None
```

| Champ         | Ce qu'on y trouve                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------------------- |
| `index`       | Le numéro de la tentative, à partir de 1.                                                                     |
| `started_at`  | L'heure de début, au fuseau horaire UTC. Le temps passé à attendre qu'un driver se libère n'est pas compté.   |
| `finished_at` | L'heure de fin, au fuseau horaire UTC, une fois le `teardown` terminé.                                        |
| `error`       | L'erreur qui a fait échouer la tentative, ou `None` si elle a réussi.                                         |
| `cause`       | `"infra_crash"` ou `"app_or_test"`, ou `None` si la tentative a réussi.                                       |
| `log`         | Tout ce que la tentative a écrit dans le log, _tracebacks_ compris.                                           |
| `log_excerpt` | Les 50 dernières lignes de ce log, seulement si le test a été rejoué ensuite. Pratique pour un rapport court. |

Le fichier de log est effacé avant chaque rejeu. `TestFlow` le relit donc juste avant, pour en garder une copie. Encore faut-il que le logger sache relire ce qu'il a écrit&nbsp;: le `FileLogger` sait le faire, mais pas le `PrintLogger`. Avec ce dernier, `log` reste à `None`, et le test se déroule normalement.

Pour récupérer les tentatives d'un résultat, on passe par `attempts_of`&nbsp;:

```python
for attempt in attempts_of(result):
    if attempt.error is not None:
        print(attempt.index, type(attempt.error).__name__, attempt.cause)

# 1 HttpErrorPageReachedError app_or_test
# 2 HttpErrorPageReachedError app_or_test
```

Un test déclaré avec `skipped=True` n'a aucune tentative, puisqu'il n'a jamais démarré. En revanche, un test _skippé_ parce que son `setup` a échoué à chaque fois a gardé toutes les siennes. C'est là qu'on ira chercher ce qui cloche dans le `setup`.

## Est-ce le navigateur qui a planté&nbsp;?

Il n'y a que deux causes possibles&nbsp;:

```python
type FailureCause = Literal["infra_crash", "app_or_test"]
```

- **`infra_crash`**&nbsp;: le navigateur ou son driver est mort, ou n'a jamais démarré. Le test n'a rien pu vérifier, et l'application n'y est sans doute pour rien.
- **`app_or_test`**&nbsp;: tout le reste. Une page trop lente, une erreur 500, un sélecteur qui ne trouve plus rien, un bug dans le test.

C'est `classify_failure` qui tranche&nbsp;:

```python
_ALWAYS_INFRA = (DriverDiedError, WarmupTimeoutError)


def classify_failure(
    exc: BaseException, *, is_infra_crash: IsInfraCrash | None = None
) -> FailureCause:
    for error in _with_causes(exc):
        if isinstance(error, _ALWAYS_INFRA):
            return "infra_crash"
        if is_infra_crash is not None and is_infra_crash(error):
            return "infra_crash"
    return "app_or_test"
```

`_with_causes` donne l'erreur reçue, puis celle dont elle vient, et ainsi de suite en remontant les `raise ... from`. À chaque erreur, on se pose deux questions. Est-ce l'une des deux erreurs qu'Ocarina lève lui-même quand un driver meurt ou ne démarre pas&nbsp;? Sinon, est-ce que l'adapter, qui connaît bien Selenium ou Playwright, y reconnaît un crash&nbsp;?

### Quand on oublie le `from`

Pourquoi remonter les `raise ... from`&nbsp;? Parce qu'un POM lève souvent sa propre erreur à la place de celle du navigateur. Si l'on oublie le `from`, le crash passe inaperçu.

On a fait l'essai avec un vrai Chromium, en faisant planter l'onglet à la première tentative&nbsp;:

```python
# * Bien : on relie notre erreur à celle de Playwright
try:
    driver.submit(open_checkout)
except Error as exc:
    raise CheckoutError("checkout page not reached") from exc

# ↻ Attempt 1: CheckoutError (infra_crash)
```

```python
# * Mal : l'erreur de Playwright est perdue en route
try:
    driver.submit(open_checkout)
except Error:
    raise CheckoutError("checkout page not reached")  # <- [!]

# ↻ Attempt 1: CheckoutError (app_or_test)
```

Le crash est le même. Mais dans le second cas, le test est compté comme _flaky_, et quelqu'un va perdre du temps à chercher dans l'application un problème qui n'y est pas.

Même sans `from`, Python garde pourtant une trace de l'erreur d'origine, dans `__context__`. Mais il remplit ce champ tout seul, dès qu'une erreur survient pendant qu'on en traite une autre, et les deux n'ont parfois rien à voir. Ocarina ne s'y fie donc pas. Avec `from`, au contraire, c'est l'auteur du code qui affirme que l'une vient de l'autre.

## Reconnaître un navigateur mort

Un navigateur qui meurt ne prévient pas. On s'en aperçoit à la commande suivante, et l'erreur obtenue dépend de l'outil et de ce qui est mort exactement. Voici ce qu'on obtient en tuant un vrai Firefox piloté par Selenium&nbsp;:

| Ce qu'on tue  | Commande suivante                                               | Celle d'après               |
| ------------- | --------------------------------------------------------------- | --------------------------- |
| Firefox       | `WebDriverException: Failed to decode response from marionette` | `InvalidSessionIdException` |
| `geckodriver` | `MaxRetryError`, qui ne vient pas de Selenium, mais d'`urllib3` | `MaxRetryError`             |

Chaque adapter a donc sa propre fonction pour s'y retrouver.

### Selenium

[`is_selenium_infra_crash`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/infra/selenium/is_infra_crash.py) regarde d'abord le type de l'erreur. Certains types ne laissent aucun doute&nbsp;: `InvalidSessionIdException`, `NoSuchDriverException`, `SessionNotCreatedException`, et les deux erreurs d'`urllib3` qu'on reçoit quand le driver ne répond plus, `MaxRetryError` et `ProtocolError`.

Mais il arrive qu'un crash prenne la forme d'une simple `WebDriverException`, comme dans la première ligne du tableau. Il ne reste alors que le message, où l'on cherche des formules connues&nbsp;: `tab crashed`, `chrome not reachable`, `failed to decode response from marionette`…

### Playwright

[`is_playwright_infra_crash`](https://github.com/mojo-molotov/ocarina/blob/main/src/ocarina/infra/playwright/is_infra_crash.py) n'a que le message, car Playwright ne propose aucune classe publique pour les crashs. Et il n'en lit que la première ligne&nbsp;:

```python
headline = exc.message.partition("\n")[0].lower()
return any(needle in headline for needle in _CRASH_MESSAGES)
```

Les lignes suivantes racontent ce que Playwright était en train de faire, et peuvent citer le contenu de la page. Si l'application affiche «&nbsp;_Target crashed_&nbsp;» quelque part, il ne faut pas que ce texte passe pour un crash.

### Un timeout n'est pas un crash

Les deux fonctions écartent les timeouts. Quand une attente expire, le navigateur est bien là, et c'est la page qui n'est pas celle qu'on attendait. La cause est donc `app_or_test`.

## Dans le doute, `app_or_test`

Il y a toujours des cas où l'on ne peut pas savoir. On en a croisé un pendant l'essai avec Chromium&nbsp;: la commande qui faisait planter l'onglet répondait seulement `net::ERR_ABORTED`. Rien là-dedans ne parle d'un crash, donc la cause retenue était `app_or_test`. C'est la commande suivante qui a fini par répondre `Page crashed`.

Quand il hésite, Ocarina choisit toujours `app_or_test`, parce que les deux erreurs possibles ne coûtent pas la même chose&nbsp;:

- **Un crash pris pour un test flaky**&nbsp;: on ouvre le log, on voit que le navigateur est mort, on passe à autre chose. On a perdu quelques minutes.
- **Un test flaky pris pour un crash**&nbsp;: personne n'ouvre le log, puisque c'est «&nbsp;_encore le navigateur_&nbsp;». Le vrai problème reste là, et personne ne le cherche.

## La cause ne décide jamais du rejeu

On pourrait croire qu'un `infra_crash` est rejoué d'office. Ce n'est pas le cas&nbsp;: la cause sert à **trier** les échecs, une fois qu'ils ont eu lieu. Pour savoir s'il faut rejouer, Ocarina s'en tient aux règles habituelles, c'est-à-dire un `setup` qui échoue, un `DriverDiedError`, ou une erreur qui figure dans les `transient_errors` de la suite.

On a fait planter un onglet de la même façon, mais dans une suite sans `transient_errors`. Le test échoue dès la première tentative et n'est pas rejoué, alors que la cause est bien `infra_crash`. Pour qu'un crash soit rejoué, son erreur doit donc figurer dans la liste. Avec Playwright, `Error` suffit. Avec Selenium, `WebDriverException` couvre la mort du navigateur, mais pas celle de `geckodriver`&nbsp;: il faut y ajouter le `MaxRetryError` d'`urllib3`.

## Rejoué ou flaky&nbsp;?

Le résumé compte les deux séparément, `1 RETRIED, 1 FLAKY`, parce qu'un test rejoué n'est pas forcément _flaky_&nbsp;:

```python
def is_retried(attempts: Sequence[Attempt]) -> bool:
    return len(attempts) > 1


def is_flaky(attempts: Sequence[Attempt]) -> bool:
    if not any(attempt.cause == "app_or_test" for attempt in attempts[:-1]):
        return False
    if attempts[-1].error is None:
        return True
    errors = {type(a.error) for a in attempts if a.cause == "app_or_test"}
    return len(errors) > 1
```

Un test est _rejoué_ dès qu'il lui a fallu plus d'une tentative, quelle qu'en soit la raison. Il est _flaky_ quand l'application ou le test n'a pas toujours donné la même réponse&nbsp;:

| Tentatives                                           | Rejoué | Flaky | Pourquoi                                                             |
| ---------------------------------------------------- | :----: | :---: | -------------------------------------------------------------------- |
| succès                                               |  non   |  non  | Rien à signaler.                                                     |
| erreur&nbsp;500&nbsp;→&nbsp;succès                   |  oui   |  oui  | Même test, deux réponses différentes.                                |
| crash&nbsp;→&nbsp;succès                             |  oui   |  non  | Le navigateur est tombé, l'application n'a rien fait de mal.         |
| crash&nbsp;→&nbsp;erreur&nbsp;500&nbsp;→&nbsp;succès |  oui   |  oui  | Le crash ne compte pas, mais l'erreur 500, si.                       |
| erreur&nbsp;500&nbsp;→&nbsp;page trop lente          |  oui   |  oui  | Le test échoue à chaque fois, mais pas pour la même raison.          |
| erreur&nbsp;500 à chaque tentative                   |  oui   |  non  | L'erreur est toujours la même, donc le résultat n'a rien d'instable. |

Quand la même erreur revient à chaque tentative, comme à la dernière ligne, rejouer le test ne change rien au diagnostic&nbsp;: il y a clairement un bug à corriger.

Pour décider si deux erreurs sont les mêmes, Ocarina compare leurs classes, pas leurs messages. Un message contient souvent une heure ou un identifiant, et il change alors à chaque tentative.

## Avec un autre outil que Selenium ou Playwright

Si l'on branche Ocarina sur un autre outil, on donne à la pool sa propre fonction&nbsp;:

```python
drivers_pool = WebDriversPool(
    create_driver=create_my_driver,
    max_size=3,
    is_infra_crash=lambda exc: isinstance(exc, MyToolCrashedError),
)
```

Sans elle, seuls `DriverDiedError` et `WarmupTimeoutError` comptent comme des crashs, et tout le reste est classé `app_or_test`.
