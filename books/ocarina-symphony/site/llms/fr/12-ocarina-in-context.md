### Notions clés

- **Une filiation académique** : Church → Moggi → Wadler → Wlaschin → Ocarina. Le ROP repose sur des mathématiques formelles, il n'a pas été inventé ici.
- **L'IA vue comme de l'apprentissage par renforcement** : l'analogie explique pourquoi le typage strict et le vocabulaire ISTQB d'Ocarina rendent la coécriture avec une IA efficace. Les contraintes sont le signal de récompense.
- **Le virage IA des concurrents** (décembre 2026) : Cypress propose `cy.prompt()`, des skills officiels, `cypress tap`, Cloud MCP et un `llms.txt` ; Playwright a des agents planner, generator et healer, un serveur MCP et une CLI ; Robot Framework recommande la CLI RobotCode et des skills de la communauté. L'outillage IA d'Ocarina n'est donc plus unique. Ce qui le distingue encore, c'est sa conception : une petite grammaire strictement typée, le vocabulaire ISTQB, et aucun service dont dépendre.
- **La parallélisation de Cypress** : intégrée au lanceur depuis la 16.7 (`--workers`, `--shard`), sans Cypress Cloud. Ne pas affirmer qu'elle exige un abonnement.
- **Le refus du SaaS** a un argument économique : les fraudes à l'ARR et le modèle d'extraction LP/VC y sont documentés. Le modèle d'Ocarina, MIT et don, est une prise de position contre cela.
- **Pourquoi ce chapitre ?** La technique d'Ocarina (ROP, types, paresse, composition) est cohérente parce qu'une *éthique* l'anime : c'est elle qui a écarté chaque fonctionnalité, DSL et raccourci. Lire `02-ocarina/*` sans ce chapitre, c'est comprendre l'instrument sans entendre la partition.

### Liens avec les autres chapitres

- La philosophie traduite en code → Ch 01, Ch 02, Ch 11
- La filiation fonctionnelle dans le code → Ch 02 (railway, ROP), Ch 03
- L'intégration de l'IA → Ch 08, Ch 01 (`01-flip-the-problem.md`)

### Ce que ce chapitre ne couvre pas

Les sources primaires au-delà de celles que cite la Symphonie.
