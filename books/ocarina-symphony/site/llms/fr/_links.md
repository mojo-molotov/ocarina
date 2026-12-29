## Skills

Pour toute question sur l'écosystème, **commencez par `answer`** : c'est le point d'entrée, qui enchaîne les quatre autres. Ne chargez l'un d'eux directement que si la question ne demande que cette étape. Les skills sont rédigés en anglais.

- [answer](https://mojo-molotov.github.io/ocarina/symphony/skills/answer/SKILL.md): Point d'entrée. Tout le parcours : trouver le chapitre, lire à la bonne profondeur, répondre, dire ce qui manque.
- [navigate](https://mojo-molotov.github.io/ocarina/symphony/skills/navigate/SKILL.md): Associe une question au bon chapitre et aux bons articles.
- [fetch](https://mojo-molotov.github.io/ocarina/symphony/skills/fetch/SKILL.md): Lit à la bonne profondeur (copie locale, clone ou web), avec des limites strictes pour ne pas trop charger.
- [locate](https://mojo-molotov.github.io/ocarina/symphony/skills/locate/SKILL.md): Retrouve l'article qui documente une classe, une méthode, un type, une option de la CLI, un endpoint ou une erreur.
- [synthesize](https://mojo-molotov.github.io/ocarina/symphony/skills/synthesize/SKILL.md): Relie plusieurs chapitres entre eux, sans sortir de la Symphonie.

## Voir aussi

- [La Mélodie d'Ocarina](https://mojo-molotov.github.io/ocarina/melody/fr/llms.txt): Comment utiliser Ocarina : installation, premiers scénarios, tests instables, agents IA et leurs skills.
- [`ocarina` sur GitHub](https://github.com/mojo-molotov/ocarina): Le code source du framework (DSL, orchestration, infra) : ~5 050 SLOC (~10 170 lignes brutes dans `src/`), une seule dépendance à l'exécution, licence MIT.
- [`ocarina-example` sur GitHub](https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-example): La suite de bout en bout de référence, qui teste l'Igoristan.
- [`ocarina-with-ai-example` sur GitHub](https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example): La suite qui teste CURA, coécrite avec Claude Code.
- [`ocarina-with-playwright-example` sur GitHub](https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-playwright-example): La même démarche avec Playwright à la place de Selenium.
- [`@ocarina/dashboard` sur GitHub](https://github.com/mojo-molotov/ocarina/tree/main/js/packages/dashboard): Le site statique fait à partir des manifestes d'exécution.
- [`igoristan` sur GitHub](https://github.com/mojo-molotov/igoristan): Le site public volontairement chaotique (GitHub Pages).
- [`tests-workers` sur GitHub](https://github.com/mojo-molotov/tests-workers): Le backend Vercel Edge (OTP, Corsicadex).
- [La Mélodie sur GitHub](https://github.com/mojo-molotov/ocarina/tree/main/books/ocarina-melody): Les sources du site de documentation et ses skills.

## Optional

- [Rapport Allure](https://mojo-molotov.github.io/ocarina/allure-report/): L'historique des tests du framework lui-même.
- [Les sources de la Symphonie](https://github.com/mojo-molotov/ocarina/tree/main/books/ocarina-symphony): `git clone https://github.com/mojo-molotov/ocarina.git` ; les articles sont dans `site/content.fr/` et `site/content.en/`.
