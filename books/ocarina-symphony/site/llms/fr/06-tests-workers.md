### Notions clés

- **Trois endpoints** : `/api/otp`, `/api/otp-history`, `/api/corsicadex`. C'est tout le backend.
- **À quoi sert l'OTP** : la fausse authentification de l'Igoristan demande un code TOTP. Des tests parallèles ne peuvent pas partager directement une graine TOTP sans se gêner. Chaque test appelle donc `/api/otp` pour obtenir le code du moment, stocké dans Redis avec un horodatage. `/api/otp-history` permet de vérifier que le bon code a servi.
- **Corsicadex** : une table statique, façon Pokédex, d'entrées sur la Corse, utilisée par une route de l'Igoristan. Une simple lecture, sans état.
- **Vercel Edge** : les fonctions tournent dans des isolats V8 (`runtime: "edge"`), pas dans Node.js. Cela limite les API disponibles, d'où Upstash (Redis par REST, compatible edge) au lieu d'un client Redis classique.
- **Autorisation** : chaque endpoint vérifie une clé d'API partagée, que les tests envoient en en-tête ou en paramètre.
- **Pas de CI GitHub** : `tests-workers` n'a aucun workflow GitHub Actions. Vercel déploie à chaque push sur `main`.
- **Minuscule exprès** : environ 7 fichiers TypeScript (3 endpoints, 2 dans `lib/`, 1 dans `consts/`), plus `package.json` et `vercel.json`, « déployables en 30 secondes » à la main (`pnpm install` → `vercel env add` → `vercel deploy`). C'est le seul projet de l'écosystème sous licence **ISC** (et non MIT), celle du modèle par défaut de Vercel.

### Liens avec les autres chapitres

- Le SUT qui consomme l'OTP → Ch 05 (Igoristan, `03-use-auth.md`)
- La suite qui appelle `tests-workers` → Ch 07 (`08-caches-locks.md`, scénario OTP)
- Le déploiement Vercel → Ch 10 (`07-tests-workers-vercel.md`)

### Ce que ce chapitre ne couvre pas

L'état des clés Redis, les codes OTP du moment, les variables d'environnement de Vercel. L'état réel d'un environnement n'est jamais documenté dans la Symphonie.
