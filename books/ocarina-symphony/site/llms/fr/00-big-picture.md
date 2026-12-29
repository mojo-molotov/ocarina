### Notions clés

- **Six projets** : `ocarina` (le framework, Python, MIT), `ocarina-example` (la suite de référence), `ocarina-with-ai-example` (la suite coécrite avec une IA), `igoristan` (le SUT public, React/Vike/Tailwind, GitHub Pages), `tests-workers` (le backend OTP sur Vercel Edge), `ocarina-melody` (la documentation publique, VitePress).
- `ocarina` est la seule dépendance d'exécution commune : toutes les suites de tests l'importent, et rien d'autre n'est partagé.
- `igoristan` est chaotique exprès ; c'est le SUT de `ocarina-example`.
- `tests-workers` expose des primitives, les endpoints OTP et Corsicadex. Il ne coordonne rien : coordonner des exécutions parallèles et distribuées revient aux tests, qui se débrouillent avec ce que les endpoints exposent (par exemple l'horodatage de l'OTP, volontairement privé de ses millisecondes).
- Le flux d'exécution global : un appel à la CLI lance le `TestCycle`, qui exécute des `TestCampaign`, puis des `TestSuite`. Les `Test` s'exécutent sur le SUT avec les drivers d'un `DriversPool`, et les résultats passent aux plugins de rapport (DOCX, JSON).

### Liens avec les autres chapitres

- L'intérieur du framework → Ch 02
- La philosophie derrière la conception → Ch 01
- La suite de référence → Ch 07
- La suite écrite avec une IA → Ch 08
- Le SUT public en détail → Ch 05
- Le backend OTP en détail → Ch 06
- Tous les workflows de CI → Ch 10

### Ce que ce chapitre ne couvre pas

Les versions des stacks après la v1.1.10, l'état des environnements en cours d'exécution, l'organisation des secrets, l'état des déploiements.
