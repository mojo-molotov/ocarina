### Notions clés

- **`Thunk[T]`** : un callable sans argument qui renvoie `T`. La brique de base de l'évaluation paresseuse dans Ocarina.
- **`Result[T]`** est une union discriminée (`Ok[T] | Fail`), pas une exception. `Fail` n'est pas générique : le canal d'erreur est toujours `Exception` (choix KISS assumé). Le filtrage passe par des `TypeGuard`.
- **Des closures pour l'inversion de contrôle** : au lieu d'un conteneur d'injection ou d'un service locator, Ocarina capture ses dépendances dans des closures, à la construction. `create_just_log_error(logger=...)(msg)(exc)` en est une.
- **Fold left** : `chain_actions` est un `functools.reduce` sur des thunks, qui fait passer le `Result[T]` accumulé et s'arrête au premier `Fail`.
- **PEP 695** : Ocarina exige Python 3.14+ et utilise la nouvelle syntaxe des alias de types. Le chapitre explique la conception des génériques.
- **Unions fermées** : `@final` sur `Ok` et `Fail`, plus un `match` exhaustif : le vérificateur de types garantit que chaque cas est traité.
- **Pourquoi un chapitre dédié** : le code d'Ocarina est petit, mais il contient beaucoup de patrons fonctionnels ; ce chapitre les nomme, les justifie et dit où ils se trouvent.

### Liens avec les autres chapitres

- Les types décrits ici se trouvent dans le Ch 02 (intérieur du framework)
- Les tests de ces patrons → Ch 04 (propriétés Hypothesis, plugins mypy)
- Leur usage en pratique → Ch 07 (scénarios de `ocarina-example`)

### Ce que ce chapitre ne couvre pas

La théorie générale de la programmation fonctionnelle au-delà de ce qu'Ocarina applique. La filiation avec Haskell, F# et OCaml est dans le Ch 12 (article sur le λ-calcul). Ni théorie des catégories, ni monades comme objets mathématiques.
