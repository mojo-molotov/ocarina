### Notions clés

- **Aucun workflow dans `tests-workers`** : Vercel gère le déploiement, pas GitHub Actions. L'article 07 le décrit, avec un schéma.
- **Matrice multiplateforme** : dans `ocarina`, `main_ci.yml` et `unstable_python_full_build.yml` tournent sur ubuntu et windows, en Python 3.14. Le `main_ci.yml` d'`ocarina-example` a aussi un runner windows ; les autres projets sont sur ubuntu seulement.
- **`unstable_python_full_build.yml`** : un essai mensuel (cron `0 3 1 * *`, le 1er du mois à 03:00 UTC) sur Python 3.15-dev, pour voir les casses avant la sortie d'une nouvelle version de Python.
- **Version de geckodriver figée** : l'`e2e.yml` d'`ocarina-example` télécharge geckodriver 0.35.0. L'`ai_proof_e2e.yml` d'`ocarina-with-ai-example` fige geckodriver 0.36.0 et prend le chromedriver assorti, pour sa matrice Firefox/Chrome. La CI du framework lui-même n'ouvre aucun navigateur (cram et pytest ; l'essai Playwright est sauté sans Chromium).
- **Conteneur Redis** : l'`e2e.yml` d'`ocarina-example` démarre un Redis pour les tests de verrous distribués, à l'adresse `redis://localhost:6379`.
- **Réveil de Heroku** : `ai_proof_e2e.yml` contacte CURA Healthcare avant les tests, à cause des démarrages à froid.
- **Historique Allure** : après chaque CI d'`ocarina`, une action composite (`allure-history`) garde le nouveau rapport et son historique, et `pages.yml` le publie avec les deux livres, sur un seul site GitHub Pages. Le rapport est fait avec Allure 3 (« Awesome », `allure@3.9.0`), configuré par `allurerc.mjs` ; l'historique tient dans un seul `history.jsonl`, sur la branche `allure-history`.
- **Une discipline commune** à tous les workflows : `workflow_dispatch` toujours présent, cache des venv et de `node_modules`, matrices en `fail-fast: false`, envoi de tous les artefacts avec `if: always()`, `environment:` pour les secrets (`OC`, `github-pages`), `concurrency: pages` contre les déploiements simultanés, `defaults.run.shell: bash` pour la parité entre systèmes.
- **Léger sur une PR, lourd à la demande** : un push ou une PR lance lint, types et tests unitaires, rapides ; les tests de bout en bout complets se lancent à la main ; un cron mensuel essaie Python 3.15-dev.

### Liens avec les autres chapitres

- CI du framework → `02-ocarina-workflows.md` (voir Ch 02, Ch 04)
- CI de la suite de référence → `03-example-workflows.md` (voir Ch 07)
- CI de l'exemple IA → `04-ai-workflows.md` (voir Ch 08)
- CI de l'Igoristan → `05-igoristan-workflows.md` (voir Ch 05)
- CI de la Mélodie → `06-ocarina-melody-workflow.md` (voir Ch 09)
- Déploiement Vercel → `07-tests-workers-vercel.md` (voir Ch 06)

### Ce que ce chapitre ne couvre pas

L'organisation et les valeurs des secrets. L'état actuel de la CI, verte ou rouge. Le prix ou les quotas des runners de GitHub Actions.
