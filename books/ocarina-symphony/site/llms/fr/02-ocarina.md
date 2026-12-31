### Notions clés

- **Railway Oriented Programming (ROP)** : chaque opération renvoie `Result[T] = Ok[T] | Fail`. En temps normal, une erreur est une valeur, jamais une exception. `Fail` porte une `Exception` et n'est pas générique : le canal d'erreur n'est pas typé, exprès (KISS). La chaîne s'arrête au premier `Fail`, sans rien lever.
- **`ActionChain`** : un builder sur une liste de thunks. Sa machine à états empêche les mauvais usages dès l'analyse statique.
- **Invariants** : `validate(value, name=...).assert_that(predicate).execute().raise_if_invalid()`. L'exécution est différée, et le résultat reste inerte tant que `.raise_if_invalid()` n'est pas appelé.
- **Hiérarchie ISTQB** : `Test` < `TestSuite` < `TestCampaign` < `TestCycle`. Chaque niveau a un contrat défini.
- **Ports** : le cœur dépend d'`ILogger` et d'`ITakeScreenshot`. Deux `Protocol` facultatifs les complètent : `IReadableLog` (un logger dont on relit le journal) et `IScopedLogger` (un logger à qui l'on dit quel test et quelle tentative il raconte).
- **Deux backends derrière les ports** : depuis la v1.1.3, le framework livre **deux** adaptateurs, Selenium et Playwright, côte à côte dans `custom_types/`, `dsl/testing/`, `infra/`, `pom/` et `opinionated/cli/` (chacun a un sous-paquet `selenium/` et un `playwright/`). Le DSL pur et l'orchestration ignorent le backend ; seuls `infra/<backend>/` et `pom/<backend>/` connaissent le vrai driver. Ajouter Puppeteer ou un faux driver demande le même exercice.
- **Une seule dépendance à l'exécution** : `python-docx`, pour le plugin de rapport `generate_docx_proof`. Selenium et Playwright sont des dépendances de développement ou optionnelles. Ni lanceur de tests, ni bibliothèque d'assertions, ni framework de fixtures.
- **Le plugin DOCX parallélise (v1.1.9)** : `generate_docx_proof(..., max_workers=N)` répartit les cas de test (log, `Document` et chemin de sortie propres à chacun) sur un `ThreadPoolExecutor` limité au nombre de cas ; seul le `logger` est partagé. Avec `max_workers <= 1` (par défaut), le chemin séquentiel d'origine ne change pas : ni pool, ni thread. Mesuré sur la CI e2e de `ocarina-with-playwright-example`, pour 50 DOCX : la phase des plugins passe d'environ 3,3 s à environ 1,8 s.
- **DOCX plus robuste, dates au choix (v1.1.10)** : `generate_docx_proof(..., format_date=...)` prend un `Callable[[datetime], str]`, qui reçoit la date en heure locale et renvoie tout le texte entre crochets (par défaut `[%m/%d/%Y | %Hh%M:%S.%f]`). Quand un chemin est trop long, le nom raccourci est réservé de façon atomique (`O_CREAT | O_EXCL`) et libéré en cas d'échec. Le logger annonce `Generated 1/2 DOCX` en cas d'échec partiel, et `every DOCX generation failed` si rien n'est écrit. L'unicité des noms est vérifiée avec `unicodedata.normalize("NFC", name).casefold()`.
- **L'acteur Playwright (thread propriétaire)** : l'API synchrone de Playwright est liée à son thread, donc `PlaywrightDriver` possède un thread **daemon** et y envoie chaque appel avec `submit()`. `call_timeout` est un plafond de vie, pas une limite par opération : il transforme un driver bloqué en `DriverDiedError` (`is_dead` ≠ `is_closed`). Un thread daemon fait main remplace `ThreadPoolExecutor(max_workers=1)`, dont le `join` à la sortie resterait bloqué sur un pipe mort. Le Watcher peut lire par `submit`, mais ne doit faire qu'observer.
- **Tentatives (depuis la v1.2.0)** : `attempts_of(result)` rend les `Attempt` d'un test, avec les heures, l'erreur, la cause et le journal de chacune. `FailureCause` vaut `"infra_crash"` (le navigateur ou son driver est mort) ou `"app_or_test"` (tout le reste). `is_retried` et `is_flaky` résument une suite de tentatives.
- **Tags (depuis la v1.2.0)** : `tags=` sur un test, une suite ou une campagne ; `--tag` ne lance que les tests qui les portent. Un filtre qui ne laisse aucun test lève `NoTestSelectedError`.
- **De l'exécution au dashboard (depuis la v1.2.0)** : `generate_run_manifest` écrit un fichier JSON par exécution, `EventLogger` une ligne JSON par événement, et `generate_dashboard` appelle `@ocarina/dashboard` (Node.js 26 ou plus) pour en faire un site statique.
- **`mypy --strict`** : tout le framework est typé. Les erreurs de type se voient à l'analyse statique.
- **Ordre de lecture** : le chapitre part de la couche la plus profonde (le type `Result[T]`) et remonte jusqu'à la plus visible (`bootstrap`, la fonction qui démarre tout). Il se lit dans ce sens.

### Liens avec les autres chapitres

- Les patrons fonctionnels sous la conception → Ch 03
- Les tests du framework lui-même → Ch 04
- L'usage de référence, dans une vraie suite → Ch 07
- La suite écrite par une IA → Ch 08
- La philosophie qui motive la conception → Ch 01

### Ce que ce chapitre ne couvre pas

Les helpers privés, les utilitaires de test internes hors des familles documentées, les API dépréciées, les API dont le nom commence par `_`. Le dépannage à l'exécution (geckodriver, erreurs de session Selenium) n'est pas documenté.
