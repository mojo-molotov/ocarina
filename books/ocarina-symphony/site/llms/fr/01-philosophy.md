### Notions clés

- **« Retourner le problème »** : au lieu d'un DSL pour que des profils non techniques écrivent des tests, Ocarina donne du code structuré et typé, pour que l'IA écrive des tests que ces profils savent lire.
- **Le vocabulaire ISTQB** est un choix politique assumé : c'est la grammaire commune du métier du test, pas une convention de pytest ou d'unittest.
- **KISS comme filtre** : chaque fonctionnalité, raccourci ou DSL refusé l'a été en appliquant KISS. Résultat : ~5 050 SLOC (comptées sur l'AST, sans lignes vides, commentaires ni docstrings ; ~10 170 lignes brutes dans `src/`) et une seule dépendance à l'exécution (`python-docx`).
- **Position politique** : Ocarina refuse le SaaS, `async`/`await` (ce n'est pas un problème de test), le No-Code (il enferme les tests dans une plateforme) et les dépendances à la mode. Le projet a un seul mainteneur, et aucune entreprise derrière lui.
- **Des partis pris assumés** : la philosophie n'est pas un préambule décoratif, c'est le filtre qui a écarté chaque fonctionnalité, DSL et raccourci. Ocarina refuse de plaire à tout le monde.

### Liens avec les autres chapitres

- La hiérarchie ISTQB dans le code → Ch 02 (orchestration)
- Le ROP, mise en œuvre de « retourner le problème » → Ch 02 (railway)
- La position politique appliquée → Ch 11 (indépendance, refus explicites)
- La preuve que l'IA peut servir de pont → Ch 08

### Ce que ce chapitre ne couvre pas

Le chapitre d'accueil de la Mélodie (« Ocarina, c'est quoi ? ») n'est pas repris ici : pour l'installation et la prise en main, lire la Mélodie.
