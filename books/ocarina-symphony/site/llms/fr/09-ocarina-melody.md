### Notions clés

- **Adresse de la Mélodie** : `https://mojo-molotov.github.io/ocarina/melody/fr/`
- **`llms.txt` et `llms-full.txt`** : générés au build, en anglais à la racine et en français sous `/fr/`. `llms.txt` suit https://llmstxt.org : un index des pages. `llms-full.txt` contient toute la Mélodie dans un fichier : une habitude répandue, que le standard ne définit pas.
- **52 skills** : des procédures versionnées pour LLM, qui couvrent tout le travail avec Ocarina, du premier scénario au débogage d'un échec de CI. Sources : `https://github.com/mojo-molotov/ocarina/tree/main/books/ocarina-melody/ai/skills` ; chacun est servi à `https://mojo-molotov.github.io/ocarina/melody/skills/<name>/SKILL.md`.
- **`CLAUDE.md`** : les consignes données à l'IA, publiques, pour que chacun puisse les copier dans son projet. `CLAUDE.slim.md` en est la version courte, à charger par défaut. `CLAUDE.selenium.md` et `CLAUDE.playwright.md` ajoutent les règles propres à chaque outil.
- **PDF** : un script Python (`prompts/generate-books/script.py`, Reportlab) construit les PDF anglais et français ; `check.py` les vérifie avant leur publication.
- **La latitude donnée à l'IA (`profile-environment`)** : `setup-environment` installe l'environnement ; `profile-environment` fixe *la latitude que l'humain laisse au LLM* sur un SUT, selon sept dimensions (accès aux sources, essais sur le site réel, sensibilité des données, sorties réseau et confidentialité, plafond des tests de sécurité, autonomie et validations, dépôt/CI/PR). Il produit un `CLAUDE.profile.md`, ajouté à `CLAUDE.md`, qui ne peut que **restreindre** : jamais il n'élargit les réglages par défaut ni la limite de sécurité.
- **Deux langues** : l'anglais à la racine de `docs/`, le français dans `docs/fr/`. Chaque page existe dans les deux.
- **Une doc pour les humains *et* pour les LLM** : sans elle, un LLM *devine* comment marche Ocarina ; avec elle, il *consulte* une documentation écrite pour lui. La page d'accueil du chapitre associe aussi les pages de `docs/` aux titres des chapitres de la Mélodie.

### Liens avec les autres chapitres

- Les ressources publiques citées dans toute la Symphonie → `06-public-resources.md`
- Les skills utilisés dans le Ch 08 (exemple IA) → `03-skills/`
- L'usage de `CLAUDE.md` dans `ocarina-with-ai-example` → Ch 08 (`03-canonical-documents.md`)
- Le workflow de CI qui construit et publie la Mélodie → Ch 10

### Ce que ce chapitre ne couvre pas

Le contenu de la Mélodie : ce chapitre décrit sa structure et ses ressources publiques. Pour l'installation, la prise en main et les premiers scénarios, la Mélodie fait foi ; son `llms-full.txt` contient tout.
