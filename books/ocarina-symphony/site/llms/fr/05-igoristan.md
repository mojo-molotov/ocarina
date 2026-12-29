### Notions clés

- **Un chaos voulu** : l'Igoristan n'est pas une application de démo stable. Erreurs aléatoires, chargements instables, tirages de `Math.random()` et fausse double authentification sont des fonctionnalités, pas des bugs : ils forcent le framework à être résilient.
- **Un faux `useAuth`** : l'authentification se passe entièrement côté client, sans vrai backend : un mot de passe fixe, refusé une fois sur dix même quand il est bon. Avec l'OTP, `tests-workers` génère le code (`/api/otp`) et le formulaire le compare à la saisie.
- **10 routes** (dont `random-error`, qui n'a pas de page et mène à la page d'erreur), chacune pour tester un aspect du framework : cas nominaux, aléatoire, envoi de fichiers (sacred upload), API Corsicamon, etc.
- **wireit** : un lanceur de tâches qui connaît leurs dépendances (comme Make, pour JS), à la place des scripts npm. L'article 05 en donne le graphe.
- **Stack** : Vike génère un site statique ; les pages sont du HTML déjà rendu, sans serveur Node.js. Déploiement sur GitHub Pages.
- **Rôle de SUT** : `ocarina-example` teste l'Igoristan. Les deux projets sont conçus ensemble, mais restent séparés.
- **Le chaos est le but** : un site qui marche toujours ne sert à rien pour montrer un framework résilient. La page d'accueil du chapitre associe chaque mécanique d'Ocarina à la page qui l'exerce : `transient_errors` et rejeux (useAuth échoue 10 % du temps, corsicamon une fois sur 5, dsed 30 %), `match_page`/`when` (dsed, madness), `Watcher` (chaotic-form), cache Redis et verrous (OTP de useAuth), envoi de fichiers (sacred-upload), clé d'API côté interface (corsicamon).

### Liens avec les autres chapitres

- La suite qui teste l'Igoristan → Ch 07
- Le backend de coordination de l'OTP → Ch 06
- Les workflows de CI de l'Igoristan → Ch 10

### Ce que ce chapitre ne couvre pas

Le détail du code JS/TS de chaque route : la Symphonie décrit leur structure. Pour l'implémentation complète, lire les sources d'`igoristan`.
