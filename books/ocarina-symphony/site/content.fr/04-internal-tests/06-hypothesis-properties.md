---
title: "04.06 — Property-based testing (hypothesis)"
description: "Le property-based testing d'Ocarina avec hypothesis : génération d'inputs et vérification de propriétés universelles sur les prédicats d'invariants."
weight: 6
date: 2026-05-20
series: ["tests-internes"]
series_order: 6
tags: ["invariants"]
---

# 04.06&nbsp;—&nbsp;Property-based testing (`hypothesis`)

> Un seul fichier (`test_invariants_properties.py`), mais le pattern est intéressant&nbsp;: on **génère** des inputs et on vérifie des **propriétés universelles** des prédicats d'invariants.

## Le concept

`hypothesis` génère automatiquement des _cas de test_ qui satisfont des contraintes données, puis vérifie qu'une propriété est vraie pour tous les cas générés. En cas d'échec, _hypothesis_ fait du **shrinking** pour trouver le **plus petit contre-exemple**.

```python
@given(st.integers())
def test_is_positive_agrees_with_gte_zero(n: int) -> None:
    assert _raises(is_positive, n) == (n < 0)
```

`_raises` dit si l'invariant a levé une erreur. Le test tient donc en une phrase&nbsp;: `is_positive` refuse un nombre si, et seulement si, il est négatif. `hypothesis` essaie 100 entiers, et n'en choisit aucun au hasard bête et méchant&nbsp;: il commence volontiers par ceux qui font mal, comme 0 ou les très grands nombres.

## Propriétés testées dans Ocarina

| Ce qui est testé                                                        | Propriété                                                                    |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `is_positive`, `is_not_zero`, `is_equal_to`, `is_less_than_or_equal_to` | Ils sont d'accord avec `>=`, `!=`, `==` et `<=`                              |
| `is_in`                                                                 | Il est d'accord avec l'opérateur `in`                                        |
| `is_str`, `is_none`, `is_not_none`, `is_truthy`                         | Ils sont d'accord avec Python, sur des valeurs de tous les types             |
| `is_empty`, `has_unique_elements`                                       | Ils sont d'accord avec `len` et `set`                                        |
| Une chaîne d'invariants                                                 | Elle rapporte une erreur par invariant qui échoue, ni plus ni moins          |
| `.otherwise()`                                                          | C'est un «&nbsp;ou&nbsp;»&nbsp;: la chaîne est valide si l'un des deux l'est |

Les invariants qui lisent du texte, comme `is_email`, sont testés autrement, avec des exemples choisis à la main dans `test_assertions.py`.

## Pourquoi `hypothesis` plutôt que des tests explicites

| Tests explicites                                          | Hypothesis                                             |
| --------------------------------------------------------- | ------------------------------------------------------ |
| Couvre les cas auxquels on a pensé                        | Couvre les cas auxquels on n'a _pas_ pensé             |
| Si on rate un edge case, le test passe                    | Si un edge case existe, _hypothesis_ tend à le trouver |
| Maintenance&nbsp;: ajouter un edge case = ajouter un test | Maintenance&nbsp;: la propriété est stable             |
| Documente _ce qui marche_                                 | Documente _la propriété mathématique_                  |

## Ce que l'on voit à la fin du run

`make test` ajoute l'option `--hypothesis-show-statistics`, qui résume chaque propriété&nbsp;:

```
tests/scenarios/test_invariants_properties.py::test_is_positive_agrees_with_gte_zero:

  - during generate phase (0.02 seconds):
    - Typical runtimes: < 1ms, of which < 1ms in data generation
    - 100 passing examples, 0 failing examples, 0 invalid examples

  - Stopped because settings.max_examples=100
```

Beaucoup d'exemples invalides&nbsp;? `hypothesis` passe son temps à en fabriquer pour rien, et la stratégie est à revoir. Un temps anormal&nbsp;? Le code testé est lent pour certaines valeurs.

## Quand une propriété est fausse

Imaginons que `is_positive` ait un bug, et qu'il laisse passer les nombres de -10 à -1&nbsp;:

```
Falsifying example: test_is_positive_agrees_with_gte_zero(
    n=-1,
)
```

`hypothesis` a pu tomber d'abord sur -7, mais il ne s'arrête pas là. Il cherche la valeur la plus simple qui échoue encore, et donne `-1`. C'est ce qu'on appelle le _shrinking_, et cela épargne bien des recherches.

Il ne trouve pourtant pas tout. Si le bug ne laisse passer que le nombre -1, les 100 essais peuvent très bien ne jamais tomber dessus. Quand on connaît une valeur piège, on l'écrit donc soi-même dans un test.

## Limites

`hypothesis` ne remplace **pas** les tests fonctionnels&nbsp;; il les complète.

Il est très utile pour les fonctions «&nbsp;_pures_&nbsp;», qui donnent toujours le même résultat pour la même valeur, et dont on sait dire quelque chose de vrai pour toutes les valeurs. Les invariants d'Ocarina sont exactement cela. C'est pourquoi il n'est utilisé que pour eux.

## Fuzzing

`hypothesis` peut aussi faire du _stateful testing_ (`RuleBasedStateMachine`) qui génère des séquences d'actions sur un état mutable. Ce mécanisme n'est **pas utilisé** dans Ocarina.

- Les classes principales (`Test`, `TestSuite`) sont _immutables_ ou stateful de façon strictement contrôlée.
- Le DSL est déclaratif.
