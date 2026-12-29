---
title: "04.04 — Tests du typage statique (pytest-mypy-plugins)"
description: "Les tests du typage statique d'Ocarina via pytest-mypy-plugins : vérifier que ce qui devrait être une erreur mypy en est bien une."
weight: 4
date: 2026-05-20
series: ["tests-internes"]
series_order: 4
tags: ["typage"]
---

# 04.04&nbsp;—&nbsp;Tests du _typage statique_ (`pytest-mypy-plugins`)

> Quatre fichiers `test_types.yml` qui testent _le comportement du checker_. C'est une dimension de tests **unique** à Ocarina dans son genre&nbsp;: on s'assure que ce qui _devrait_ être une erreur _mypy_ en est bien une.

## Listing

```
tests/
├── dsl/
│   ├── invariants/test_types.yml
│   └── testing_with_railway/test_types.yml
└── opinionated/
    ├── cli/test_types.yml
    ├── infra/test_types.yml
    └── plugins/reports/...   (snapshots — pas YAML)
```

## YAML

```yaml
- case: compatible_predicate_types
  description: Predicates should accept values of compatible types
  main: |
    from ocarina.dsl.invariants.validate import validate
    from ocarina.dsl.invariants.assertions import is_email, is_positive

    validate(1234).assert_that(is_positive)
    validate("a@a.com").assert_that(is_email)
```

Sans `out:`&nbsp;→&nbsp;on attend que `mypy` passe **sans erreur** sur le code donné.

```yaml
- case: incompatible_predicate_type
  description: Predicates should reject values of incompatible types
  regex: true
  main: |
    from ocarina.dsl.invariants.validate import validate
    from ocarina.dsl.invariants.assertions import is_email, is_positive

    validate(1234).assert_that(is_email)
    validate(1234).assert_that(is_positive).assert_that(is_email)
  out: |
    main:4: error: .* incompatible type .*
    main:5: error: .* incompatible type .*
```

Avec `out:`, on attend une erreur, sur une ligne précise. `regex: true` évite de recopier le message entier, qui change un peu d'une version de _mypy_ à l'autre.

## Les invariants

```yaml
- case: generics_preserved_through_chain
  description: Generic type parameter T should be preserved across validation chain
  regex: true
  main: |
    from ocarina.dsl.invariants.validate import validate
    from ocarina.dsl.invariants.assertions import is_positive, is_not_zero

    result = validate(42).assert_that(is_positive)
    reveal_type(result)  # N: Revealed type is .*ValidationAssertBlock\[.*int.*\]

- case: then_allows_type_change
  description: .then() should allow switching to a different type in the validation chain
  main: |
    from ocarina.dsl.invariants.validate import validate
    from ocarina.dsl.invariants.assertions import is_positive, is_email

    validate(42).assert_that(is_positive).then("email@test.com").assert_that(is_email)
```

Le commentaire `# N:` dit ce que _mypy_ doit répondre à cette ligne&nbsp;: ici, que la chaîne porte toujours sur un `int`. C'est une autre façon d'écrire le `out:`, au plus près du code.

## La chaîne d'actions

```yaml
- case: execute_on_action_start_not_allowed
  description: .execute() is not available on ActionStart (missing handlers)
  regex: true
  main: |
    from ocarina.dsl.testing_with_railway.internals.action_chain import ActionStart
    from ocarina.railway.result import Ok

    ActionStart(lambda: Ok(42)).execute()
  out: |
    main:4: error: .* has no attribute "execute".*

- case: chain_actions_mixed_types_rejected
  # mypy limitation: mixed types cause inference failure rather than a clean incompatible type error.
  description: chain_actions rejects ActionSuccess of incompatible types
  regex: true
  main: |
    from ocarina.dsl.testing_with_railway.internals.action_chain import ActionStart
    from ocarina.dsl.testing_with_railway.chain_actions import chain_actions
    from ocarina.railway.result import Ok

    a_int = ActionStart(lambda: Ok(1)).failure(lambda e: None).success(lambda: None)
    a_str = ActionStart(lambda: Ok("x")).failure(lambda e: None).success(lambda: None)
    chain_actions(a_int, a_str)
  out: |
    main:7: error: .*[Cc]annot infer.*
```

Le premier cas vérifie qu'on ne peut pas exécuter une action sans avoir dit quoi faire en cas d'échec et en cas de succès. Le second vérifie qu'on ne peut pas mélanger deux types dans la même chaîne. _mypy_ le refuse, mais avec un message un peu vague, et le commentaire dans le test prévient le prochain lecteur.

## Pourquoi tester le typage

### 1. La sécurité du DSL **dépend** du typage

La machine à états `ActionStart → ActionFailure → ActionSuccess → ActionChain` est sécurisée _par le typage_. Si une régression dans le code du DSL casse cette propriété, il faut le voir. Un test runtime ne suffit pas&nbsp;: il faut un test sur le checker.

### 2. Les `reveal_type` documentent les inférences

Quand on lit `reveal_type(result)` dans un test YAML, on comprend précisément ce que _mypy_ infère. Ces tests **documentent** les inférences attendues.

### 3. Refactor-safety

Si un contributeur refactor `validate` et casse la conservation du `T`, le test type yml le détecte. Pas besoin de relire chaque scénario utilisateur pour s'apercevoir que le checker laisse passer des choses qu'il devrait refuser.

## Invocation par pytest

```
pytest tests/dsl/invariants/test_types.yml
```

Le plugin `pytest-mypy-plugins` charge le YAML, exécute chaque `case`&nbsp;:

1. Crée un fichier Python avec le contenu de `main`.
2. Lance _mypy_ dessus.
3. Compare la sortie au champ `out` (ou attend rien si `out` absent).
4. PASS/FAIL en conséquence.

## `regex: true`

Avec `regex: true`, le message attendu est une expression régulière. C'est ce qui permet d'écrire `.*int.*` plus haut, et d'accepter toutes les façons qu'a _mypy_ de nommer un entier&nbsp;: `int`, `builtins.int`, etc. Le test ne casse donc pas à chaque nouvelle version de _mypy_.

## DSL testé dynamiquement et statiquement

Toute modification à `validate.py`, `assertions.py`, `validation_chain.py`, `action_chain.py`, `chain_actions.py`, `match_page.py`, `create_act.py` doit faire passer&nbsp;:

- Les tests scénarios pytest (~comportement).
- Les cram tests (CLI).
- **Les tests YAML mypy** (~typage).

C'est ce qui rend le DSL **stable**&nbsp;: on ne peut pas le casser, à _aucun_ niveau, sans qu'un test échoue et le signale.

## L'absence côté `pyproject.toml`

```toml
[tool.coverage.run]
omit = [
    ...
    "src/ocarina/custom_types/*",
    "src/ocarina/ports/*",
    "src/ocarina/opinionated/cli/phantoms.py",
    ...
]
```

Ces fichiers _shape_ ne sont pas dans la couverture de pytest (la détection se passe sur du code exécuté dynamiquement, cet outil de coverage ne prend pas en compte les tests statiques).

La couverture est ici apportée **par les tests `pytest-mypy-plugins` (YAML).**
