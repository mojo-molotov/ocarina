### Notions clés

- **La preuve que « l'IA est le pont »** : Claude Code a écrit 99 % du code. L'humain a écrit `CLAUDE.md` (les consignes de l'IA), le FRD et la stratégie de test. L'IA a produit les scénarios, les POM et les adaptateurs.
- **CURA Healthcare** : un vrai SUT, externe exprès, que l'auteur ne contrôle pas. Une application PHP hébergée sur Heroku, dont la suite doit supporter les démarrages à froid.
- **Documents de référence** : ceux qui ont permis à Claude d'écrire la suite sans intervention humaine à chaque session. `CURA_FRD.md` décrit l'application, `CURA_TEST_STRATEGY.md` dit quoi tester, `CLAUDE.md` fixe les contraintes de l'IA.
- **Classement des écarts** : chaque écart a un code (G-SEC-*, G-DATA-*, G-SPEC-*, B-BROWSER-*, A-ENV-*) et documente un défaut ou une limite du SUT.
- **Tags** : chaque campagne ou suite porte sa partie de l'application (`auth`, `booking`...), chaque test le risque qu'il couvre (`RI-06`). `--tag smoke RI-06` ne lance que ceux-là.
- **Matrice de CI** : Firefox et Chrome sont testés en parallèle. ChromeDriver produit de longues traces sur des avertissements connus ; le workflow les filtre pour garder des logs lisibles.
- **Réveil de Heroku** : l'instance de CURA s'endort quand personne ne s'en sert. Le workflow la contacte avant de lancer les tests.
- **99/1 pour le code, 50/50 pour le jugement** : presque chaque ligne vient de la machine ; le jugement (quoi tester, de quoi se méfier, quand creuser et quand s'arrêter) a été partagé.
- **Quatre choses que ce projet n'est PAS** : il ne génère pas de tests tout seul ; il ne corrige pas d'hallucinations en CI (un échec déclenche `review-report` puis `analyse-*`) ; il ne réécrit pas la spécification (seul `update-frd-and-tests` le fait, avec une ligne de révision) ; il ne lance jamais de tests de sécurité actifs. L'humain garde la main, l'IA produit la machinerie.
- **Sa singularité** : lire les sources PHP pour trouver de vrais défauts (CSRF absent, validation côté client seulement, historique trié par ordre d'envoi), tester des failles de logique métier (réservation dans le passé, rendez-vous en double), et traiter un écart entre navigateurs comme une découverte (le BFCache de Chrome restaure une page `no-store` après la déconnexion). Chaque écart est documenté avec `fichier:ligne` et sa preuve PHP, et porté par un test qui échoue exprès.

### Liens avec les autres chapitres

- Le framework utilisé → Ch 02
- La philosophie de « l'IA est le pont » → Ch 01 (`01-flip-the-problem.md`)
- La suite de référence, pour comparer → Ch 07
- L'usage de l'IA dans Ocarina, décrypté → Ch 12 (`05-real-ai-in-ocarina.md`, `06-typing-ai-rl-probes.md`)
- Les workflows de CI → Ch 10

### Ce que ce chapitre ne couvre pas

Le code source et la logique métier de CURA Healthcare. L'état actuel des écarts (corrigés ou non en amont). Les prompts exacts utilisés pendant l'écriture : seul `CLAUDE.md` est documenté.
