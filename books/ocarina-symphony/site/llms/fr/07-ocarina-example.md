### Notions clés

- **Les adaptateurs** : les types du cœur d'Ocarina sont abstraits. `ocarina-example` les enveloppe avec les réglages du projet (options du navigateur, lecture de l'environnement, rapports). Chaque nouveau projet recopie cette couche.
- **Familles de scénarios** : login (authentification), Corsicamon (jeu adossé à une API), aléatoire (4 niveaux de chaos), sacred upload (fichiers). Chaque famille couvre les cas nominaux, les échecs et les cas limites.
- **`HumanizedDriver`** : un proxy de `WebDriver` qui tape comme une personne : lentement, avec des hésitations, des fautes de frappe et des corrections. Il n'intercepte que `find_element*` ; tout le reste va au vrai driver.
- **Caches et verrous** : `dogpile.cache.memory` pour le cache de premier niveau (jetons de session, codes OTP), et des verrous Redis distribués pour que des tests simultanés ne génèrent pas plusieurs codes OTP.
- **`EnvGetters`** : un accès typé aux variables d'environnement. Deux paramètres de type `Literal` énumèrent les clés autorisées : une clé non déclarée est une erreur de type.
- **`catch_me_if_you_can`** : l'exemple de référence du `Watcher`. Il enregistre un callback paresseux, déclenché quand le formulaire chaotique atteint un état observable.
- **Ce que laisse un run** : `run.py` donne un identifiant au run et enregistre les événements des loggers. Un plugin écrit ensuite le manifeste, puis le dashboard qui le lit, à côté des rapports DOCX et JSON.
- **CI** : `e2e.yml` démarre un conteneur Redis, télécharge geckodriver et lance toute la campagne sur le vrai site de l'Igoristan. Les captures, les logs et les rapports sont gardés 30 jours.
- **La référence** : la Mélodie désigne `ocarina-example` comme *la* référence ; tout « comment faire X ? » commence par « regarde comment c'est fait ici ». La page d'accueil du chapitre montre le bootstrap de `main.py` et la composition du `TestCycle` : mode `wait-for-all-smoke-tests`, 2 campagnes smoke (globale et corsicamon), 4 campagnes principales (login, aléatoire, sacred upload, corsicamon).

### Liens avec les autres chapitres

- Le framework utilisé → Ch 02
- Le SUT testé → Ch 05 (Igoristan)
- Le backend OTP appelé → Ch 06 (`tests-workers`)
- Le détail des workflows de CI → Ch 10
- L'équivalent écrit par une IA → Ch 08

### Ce que ce chapitre ne couvre pas

L'implémentation des routes de l'Igoristan (voir le Ch 05 ou les sources). Les procédures de dépannage propres à Selenium.
