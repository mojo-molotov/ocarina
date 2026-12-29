---
sticky: 1
description: Hello it's me, your new best friend!

date: 2026-05-16

head:
  - - meta
    - property: og:image
      content: https://mojo-molotov.github.io/ocarina/melody/assets/content/docs/creatives/mojo-playing-ocarina.png
llmsNote: 'Faire écrire et relire des tests par un agent IA : installation, usage quotidien, ce qui reste entre nos mains, tous les skills.'
---

# Utiliser Ocarina avec l'IA

Un agent comme _Claude Code_ sait écrire un test Ocarina. Il sait aussi inventer, avec le même aplomb, le comportement de l'application qu'il teste.

Le typage d'Ocarina attrape une partie de ses erreurs&nbsp;:&nbsp;une étape appelée sur la mauvaise page ne _compile_ pas. Mais aucun compilateur ne
sait si un formulaire refuse une date passée. Pour ça, le livre fournit deux choses à l'agent&nbsp;:&nbsp;**des règles**, qu'il lit à chaque
conversation, et **des skills**, des procédures écrites qu'il ouvre quand il en a besoin.

Le tout a été construit en testant CURA, l'application de démonstration publique de Katalon.  
[📖 Le projet complet est ici, à garder ouvert à côté.](https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example)

## Un agent qui devine

Pendant ce projet, un commentaire est apparu dans le code de test&nbsp;:

```python
# CSRF token consumed after first booking  # <- [!] Supposé, jamais observé.
```

L'explication était crédible&nbsp;:&nbsp;le code source de CURA, public sur GitHub, ajoute bien un token au formulaire. Les tests se sont donc mis à
se déconnecter puis à se reconnecter entre deux réservations, pour "rafraîchir le token", et le commentaire a été recopié d'un fichier à l'autre.

Mais la version en ligne n'est pas celle de GitHub.  
Voici tous les champs de son formulaire&nbsp;:

```text
facility / hospital_readmission / programs / visit_date / comment
```

**Il n'y a pas de token.**  
Tout ce code contournait un problème imaginaire.

De là vient la règle dont découlent toutes les autres&nbsp;:&nbsp;**ce que l'on affirme sur l'application, on l'a observé.** Lire le code source donne
une piste. Pour la confirmer, l'agent regarde la page en ligne ou écrit une _sonde_, un petit script jetable qui rejoue l'action et affiche ce qui se
passe. Et quand il ne sait pas, il le dit.

## Installation

On commence par cloner le livre à côté de son projet de test&nbsp;:

```bash
git clone https://github.com/mojo-molotov/ocarina.git
```

Ensuite, on ouvre l'agent dans le projet de test, et on lui demande&nbsp;:

> Lis `../ocarina/books/ocarina-melody/ai/skills/setup-environment/SKILL.md` et suis-le.

Il demande s'il faut partir sur Selenium ou Playwright, prépare l'environnement Python, copie les skills (dans le projet ou dans son dossier
personnel, au choix) et assemble les règles. À la fin, le projet contient ceci&nbsp;:

```text
mon-projet/
├── .claude/skills/     # * Les procédures.
├── CLAUDE.md           # * Les règles, adaptées au driver.
├── CLAUDE.local.md     # * Les chemins de sa machine, hors de Git.
└── CLAUDE.profile.md   # * Les limites de la mission, s'il y en a.
```

Avec un autre agent que Claude Code, les règles vont dans `AGENTS.md`.

### Chez un client

Par défaut, les règles sont celles d'une démo publique&nbsp;:&nbsp;l'agent peut lire le code source, sonder l'application en direct et utiliser des
identifiants connus de tous. **Chez un client, c'est rarement le cas.**

On lui demande alors de lancer `profile-environment`. Il pose des questions sur la mission (l'accès au code, les données personnelles, ce qu'il a le
droit de lancer seul) et écrit les réponses dans `CLAUDE.profile.md`. Ce fichier ne peut que **restreindre** les règles. Il ne les assouplit jamais.

## Au quotidien

Il n'y a pas de commande à retenir&nbsp;:&nbsp;on décrit la situation, et l'agent choisit le skill.

### Un test est rouge

> Le dernier run est rouge, regarde pourquoi.

L'agent ouvre le rapport, les logs et les captures d'écran, puis trie les échecs avec `review-report`. Sur CURA, il tombe par exemple sur
celui-ci&nbsp;:

```text
✅  History section loaded
🛑  History not ordered most-recent date first
AssertionError: History ordering: expected '06/05/2027' before '27/12/2026', got indices 1 vs 0
```

Le test a raison&nbsp;:&nbsp;CURA affiche l'historique dans l'ordre des réservations, et non des dates de visite. C'est un défaut connu, et **ce test
est rouge exprès**. Il le restera tant que l'application n'est pas corrigée, donc l'agent n'a pas le droit de le faire passer au vert.

Si l'échec est inattendu, `diagnose-root-cause` prend la suite et cherche la cause, sans croire le diagnostic de la veille sur parole.

### Un test est rouge une fois sur dix

> Ce test échoue de temps en temps, trouve pourquoi.

Le relancer jusqu'à ce qu'il passe ne nous apprend rien. `diagnose-flake-root-cause` mesure donc d'abord son taux d'échec, puis cherche ce qui le fait
varier&nbsp;:&nbsp;le navigateur, le nombre de workers, un autre test qui passe juste avant.

### La spec a changé

> On ne peut plus réserver deux fois le même créneau.

Avec `update-frd-and-tests`, l'agent corrige d'abord les spécifications du projet, puis les tests qui en dépendent. Dans cet ordre, la spec reste la
référence, et les tests ne racontent pas une autre histoire qu'elle.

### On cherche ce qui manque

> Qu'est-ce qu'on ne teste pas encore&nbsp;?

`extend-coverage` part des tests existants et propose les suivants. Pour les idées plus tordues, il y a les skills _black-hat_&nbsp;:&nbsp;réserver
deux fois de suite, revenir en arrière après une déconnexion, enchaîner des étapes valides qui n'ont aucun sens ensemble.

Tout passe par l'interface, comme le ferait un utilisateur. **Pas d'injection, pas de requête forgée**&nbsp;:&nbsp;ces tests-là sont un autre métier.

### On prépare une PR

> Relis cette branche avant que je la pousse.

Les skills `review-*` cherchent chacun un seul type de problème&nbsp;:&nbsp;du code mort, une URL écrite en dur, un commentaire qui ne dit plus la
vérité. `pr-report` rédige ensuite la description.

## Ce qui reste entre nos mains

L'agent propose, et **c'est nous qui décidons**&nbsp;:

- **des données de test.** Choisir une date ou un identifiant, c'est choisir ce que l'on teste. L'agent présente donc ses jeux de données avant de
  lancer quoi que ce soit&nbsp;;
- **de ce qui est corrigé.** Un skill de relecture rend une liste et s'arrête là&nbsp;;
- **de la spec.** L'agent signale une contradiction, mais ne choisit pas qui a raison.

Et l'IA ne tourne pas dans la CI. Un pipeline doit donner deux fois la même réponse, donc on analyse ses échecs sur sa machine, une fois le run
terminé.

## Tous les skills

Leurs noms sont en anglais, comme leur contenu. Onze familles.

### Review (14)

Ils lisent le code ou un rapport et rendent une liste de constats.

- `review-report` trie les échecs d'une exécution.
- `review-spec-gaps` cherche ce que la spec ne dit pas, et en fait des questions.
- `review-dead-code` trouve le code que plus aucun test n'utilise.
- `review-compartmentalisation-leaks` trouve les URLs, sélecteurs et nombres écrits au mauvais endroit.
- `review-hierarchy-naming` repère une suite qui porte le même nom que sa campagne.
- `review-comment-drift` compare les commentaires avec ce que fait le code.
- `review-type-ignore` demande des comptes à chaque `# type: ignore`.
- `review-match-candidates` trouve les `if`/`elif` qui seraient plus clairs avec `match`.
- `review-unverified-transitions` trouve les changements de page que personne ne vérifie.
- `review-submit-dispatchers` trouve les formulaires que l'on envoie toujours au clic, jamais avec la touche Entrée.
- `review-intent-collisions` trouve les tests verts qui ne tiennent que grâce à un bug, et casseront le jour où il sera corrigé.
- `review-suite-stability` relance la suite plusieurs fois et compare les résultats.
- `review-watcher-misuse` vérifie que les watchers ne signalent que des problèmes.
- `review-watcher-emissions` relit ce qu'ils ont signalé, même quand le test est vert.

### Analyse (6)

Ils cherchent la cause d'un échec.

- `diagnose-root-cause` pour un test qui échoue à chaque fois.
- `diagnose-flake-root-cause` pour un test qui échoue de temps en temps.
- `analyse-flakiness`, `analyse-fixture-flakiness`, `analyse-watcher-flakiness` et `analyse-screenshot-flakiness` sont ses expériences&nbsp;:&nbsp;sur
  les erreurs passagères, la préparation des tests, les watchers et les captures d'écran.

### Black-hat (6)

Ils imaginent ce qu'un utilisateur malin, pressé ou têtu ferait avec l'interface.

- `business-logic-vulnerability-ideation` détourne les règles métier.
- `incoherence-attack-ideation` combine des étapes valides en un ensemble absurde.
- `persistence-attack-ideation` insiste sur une action refusée.
- `lateral-resource-ideation` change un identifiant dans la barre d'adresse.
- `bfcache-exposure-ideation` revient en arrière après une déconnexion.
- `permission-appropriateness-audit` se demande si les droits accordés sont les bons.

### Comprehend (5)

Pour arriver sur un projet que l'on ne connaît pas.

- `assess-test-base` dresse l'inventaire des tests.
- `assess-impact` suit tout ce qu'un changement va toucher.
- `assess-ecosystem` cherche dans la documentation publique, avec un budget fixé d'avance.
- `understand-sut-constraints` trouve les limites de l'application qui gênent les tests en parallèle.
- `understand-ocarina` cherche la réponse dans ce livre.

### Pick (3)

- `pick-logs`, `pick-screenshots` et `pick-reports` retrouvent les fichiers du dernier run.

### Author (11)

Ils produisent un document, un jeu de données ou des tests.

- `empiricism` vérifie un comportement avant de l'écrire dans un test.
- `write-a-probe` écrit une sonde, puis la supprime une fois la réponse notée.
- `write-test-strategy` rédige la stratégie de test à partir de la suite.
- `plan-test-effort` donne une première estimation de l'effort de test.
- `assess-product-risks` construit la matrice des risques avec l'équipe, selon la méthode PRISMA.
- `design-pairwise-datasets` réduit les combinaisons quand un formulaire a trop de paramètres.
- `extend-coverage` propose les prochains tests.
- `update-frd-and-tests` répercute un changement de spec.
- `manual-reproduction-guide` explique comment reproduire un bug à la main.
- `manage-backlog` tient à jour `BACKLOG.md`.
- `pr-report` rédige la description d'une PR.

### Refactor (2)

- `refactor-fragmentation` regroupe les étapes que plusieurs scénarios répètent.
- `introduce-pom-retries` ajoute des rejeux à l'intérieur d'un POM.

### State (1)

- `question-state` vérifie l'état de la machine et de l'application avant de croire un résultat.

### Setup (2)

- `setup-environment` installe l'environnement, les skills et les règles.
- `profile-environment` fixe les limites de la mission.

### Audit (1)

- `audit-ai-setup` fait le bilan d'une suite et de ses règles, à lancer de temps en temps.

### Run (1)

- `propose-visual-review` prépare la commande de lancement, avec ou sans navigateur visible. On la lance soi-même.

## Ressources exposées

- https://mojo-molotov.github.io/ocarina/melody/fr/llms.txt
- https://mojo-molotov.github.io/ocarina/melody/fr/llms-full.txt
- https://mojo-molotov.github.io/ocarina/melody/CLAUDE.md
- https://mojo-molotov.github.io/ocarina/melody/CLAUDE.slim.md
- https://mojo-molotov.github.io/ocarina/melody/CLAUDE.selenium.md
- https://mojo-molotov.github.io/ocarina/melody/CLAUDE.playwright.md
- https://mojo-molotov.github.io/ocarina/melody/ocarina-en.pdf
- https://mojo-molotov.github.io/ocarina/melody/ocarina-fr.pdf

<llm-exclude>

---

![Mojo qui joue de l'ocarina](/assets/content/docs/creatives/mojo-playing-ocarina.png)

<p align="center" class="good-work-mojo-msg"><i>Oh wow&nbsp;!<br/>Tu l'as déjà bien bidouillé à ta sauce, lecteur Mojo.</i></p>

---

<p align="center" class="inspiring-quote">"On Earth and Space, he has all the tricks."</p>

<p align="right" class="inspiring-quote-author">―&nbsp;▒▒█𝚃𝙾𝙿 𝚂𝙴𝙲𝚁█𝚃 //&nbsp;𝚂𝙲𝙸 //&nbsp;𝙽▒▒▒▒𝙾𝙵𝙾𝚁𝙽</p>

</llm-exclude>
