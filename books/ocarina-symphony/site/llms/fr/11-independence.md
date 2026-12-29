### Notions clés

- **Une « grammaire souveraine »** : Ocarina a son propre vocabulaire (`Test`, `TestSuite`, `TestCampaign`, `TestCycle`, `Scenario`, `act`, `validate`), et non des fixtures pytest, des assertions unittest ou un DSL tiers. Changer de lanceur ne casse pas les tests.
- **« Auditable en un après-midi »** : tout le framework fait ~5 050 SLOC (comptées sur l'AST, sans lignes vides, commentaires ni docstrings ; ~10 170 lignes brutes dans `src/`), avec une seule dépendance à l'exécution (`python-docx`) et environ 2 entrées de SBOM. Un développeur compétent peut tout lire et tout comprendre en une journée. C'est une contrainte de conception, pas un hasard.
- **Contre le No-Code** : ces outils cachent le code au point de rendre tout audit impossible, et mettent l'utilisateur à la merci de l'éditeur. Ocarina refuse explicitement cette direction.
- **Refus d'`async`/`await`** : documenté. Selenium est synchrone ; `async` alourdirait la lecture des tests sans rien apporter. Ce refus est définitif.
- **Refus d'être un plugin pytest** : Ocarina orchestre seul. Passer par pytest imposerait ses conventions et son cycle de vie, à l'opposé d'une grammaire souveraine.
- **Refus des contributions « stylées »** : celles qui ajoutent de la complexité pour l'esthétique (abstractions astucieuses, métaprogrammation) sont refusées. KISS s'applique aussi aux contributions.
- **Une indépendance à trois dimensions** : envers les éditeurs (ni plateforme propriétaire, ni SaaS, ni API tierce obligatoire), envers les écosystèmes (ni plugin pytest, ni DSL externe, ni gros framework à apprendre), et envers les « experts » qui imposent leurs vœux pieux (composition plutôt qu'héritage, adaptateurs du projet plutôt qu'enveloppes opaques, code auditable).
- **La promesse concrète** : un consultant peut arriver chez un client avec Ocarina en poche, *presque* sans demander la permission : `pip install` (ou une copie à la main), écrire les adaptateurs, lancer.

### Liens avec les autres chapitres

- La philosophie qui motive l'indépendance → Ch 01
- Les refus en pratique → Ch 02 (ni async, ni intégration pytest)
- La position politique → Ch 01 (`04-political-stance.md`)
- Le contexte de l'industrie → Ch 12 (`03-saas-arr-fraud.md`, `01-ocarina-in-testing-industry.md`)

### Ce que ce chapitre ne couvre pas

L'indépendance vue par les autres frameworks (le Ch 12 les compare brièvement). Les guides de migration depuis Playwright ou Cypress, qui n'existent nulle part dans la Symphonie.
