### Notions clés

- **Cinq familles de tests** : cram (CLI), scénarios pytest (intégration), plugins mypy (types statiques), snapshots syrupy (sérialisation), Hypothesis (propriétés).
- **L'acteur Playwright, testé à deux niveaux** : `test_playwright_driver_actor.py` simule `sync_playwright` pour exercer le thread propriétaire en CI, sans navigateur (réentrance, `call_timeout`, driver mort, aucune fuite de thread) ; `test_playwright_adapter.py` est un essai rapide sur un vrai navigateur, sauté sans Chromium. La CLI Playwright a aussi ses fichiers cram (`pw_cli_*.t`). `infra/playwright/*` est exclu de la mesure de couverture, comme Selenium, mais sa logique reste testée.
- **`FakeDriver`** : une doublure de `WebDriver` qui enregistre les appels sans ouvrir de navigateur. C'est la fixture centrale des tests du framework.
- **`RecordingPOM`** : une sous-classe de `POMBase` qui note quelles méthodes sont appelées, et dans quel ordre.
- **`pytest-mypy-plugins`** : des tests qui vérifient que mypy accepte ou refuse une annotation. C'est la seule façon de tester statiquement les bornes des génériques et l'exhaustivité des unions.
- **Hypothesis** génère des combinaisons arbitraires d'actions et d'entrées d'invariants, pour éprouver la gestion d'erreurs du railway sur n'importe quelle séquence.
- **Politique de couverture** : Ocarina ne court pas après les 100 %. La politique dit quels chemins sont volontairement non testés (par exemple le cycle de vie d'un driver en conditions réseau réelles).
- **Historique Allure** : chaque CI de `main` produit un rapport, publié sur GitHub Pages avec son historique : `https://mojo-molotov.github.io/ocarina/allure-report/`. Il est fait avec Allure 3 (`allure@3.34.1`, rapport « Awesome »), configuré par `allurerc.mjs` ; l'historique tient dans un seul `history.jsonl`.
- **« De l'extérieur, comme un utilisateur »** : les tests ne regardent jamais la mécanique interne. Aucune assertion sur un attribut privé, aucun mock de l'intérieur du framework : un faux driver minimal, un pool et de petits constructeurs. Ils valident le contrat public, pas l'implémentation.

### Liens avec les autres chapitres

- Le framework testé → Ch 02
- Les notions fonctionnelles éprouvées par Hypothesis → Ch 03
- Le workflow de CI qui lance toutes les familles → Ch 10 (workflows d'`ocarina`)

### Ce que ce chapitre ne couvre pas

Le dépannage pas à pas de Selenium ou de geckodriver. Les résultats d'une exécution précise se trouvent dans le rapport Allure, pas ici.
