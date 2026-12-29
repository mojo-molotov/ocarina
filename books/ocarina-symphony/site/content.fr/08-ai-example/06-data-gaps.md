---
title: "08.06 — Gaps data (G-DATA-1, G-DATA-2)"
description: "Les deux gaps d'intégrité des données de CURA, dont l'absence de validation serveur de la date de visite, documentés par ocarina-with-ai-example."
weight: 6
date: 2026-05-20
series: ["ai-example"]
series_order: 6
---

# 08.06&nbsp;—&nbsp;Gaps data (G-DATA-1, G-DATA-2)

> Deux gaps majeurs sur l'intégrité des données.

## G-DATA-1&nbsp;—&nbsp;Pas de validation serveur de `visit_date`

### Source

```php
// appointment.php
array_diff_key($_POST, array(
    "facility" => "",
    "hospital_readmission" => "",
    "programs" => "",
    "visit_date" => "",
    "comment" => ""
))
```

Cette ligne fait juste une vérification de _présence des clés_.  
Elle ne valide **jamais** la valeur de `visit_date`.

### Symptôme

1. **Empty visit_date**&nbsp;: d'après ce code, une date vide passerait aussi. Seul l'attribut HTML5 `required` l'empêche, dans le navigateur.
2. **Past visit_date**&nbsp;:&nbsp;si on envoie une réservation antidatée&nbsp;→&nbsp;prise de RDV acceptée.
3. La réservation est bien ajoutée à l'historique telle quelle.

### Tests associés

| Test                                       | Manière                                                                                      |
| ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `Appointment - Past date booking accepted` | Envoie une demande de RDV pour hier&nbsp;→&nbsp;s'attend à être rejeté par le système (FAIL) |

Ce test **échoue intentionnellement**&nbsp;: il documente le gap.

La date vide n'a pas de test. Un utilisateur ne peut pas l'envoyer, et cette suite ne modifie pas la page pour y arriver.

### «&nbsp;_Past date booking_&nbsp;»

```python
# src/tests/scenarios/appointment/past_date_booking.py
"""Past-date booking accepted — no temporal validation (§9.7 gap).

Flow:
  open appointment form → fill (facility, program, comment, date = yesterday) → submit
  → verify NOT confirmed
  (intentional FAIL — CURA accepts past dates, §9.7 gap)

A healthcare scheduling system must not accept bookings for dates that have
already passed. CURA performs no temporal validation: yesterday's date is
accepted and a confirmation is returned. The test asserts rejection and fails
when the confirmation appears.

Pre-fragments: login_as_demo_user
Post-fragments: (none)
"""

def _scenario_past_date_booking(driver: WebDriver, logger: ILogger) -> TestChain:
    ...
    chain = (
        drive_page(
            act(on_appointment, open_appointment_page)...,
            act(
                on_appointment,
                fill_appointment(
                    facility=HONGKONG,
                    program=MEDICARE,
                    visit_date=in_days(-1),
                    comment="Past date booking test: yesterday",
                ),
            )...,
            act(on_appointment, submit_appointment)...,
        ),
        drive_page(
            act(
                on_confirmation,
                verify_booking_rejected(
                    gap=PastDateBookingAcceptedError,
                    message="CURA confirmed a booking for yesterday",
                ),
            )
            .failure(log_error("Past-date booking accepted — no temporal validation"))
            .success(log_and_screenshot("Past-date booking correctly rejected")),
        ),
    )

    return chain
```

Le scénario décrit ce que CURA **devrait** faire&nbsp;: refuser. Tant qu'il accepte, `verify_booking_rejected` lève `PastDateBookingAcceptedError`, et le test échoue.

### `verify_rejected`

```python
# src/pages/confirmation.py
def verify_rejected(
    self, *, gap: type[KnownGapError], message: str
) -> ConfirmationPage:
    try:
        WebDriverWait(self._driver, _REJECTION_WINDOW).until(
            ec.url_contains(APPOINTMENT_PHP_URL)
        )
    except TimeoutException:
        return self
    raise gap(message)
```

1. **On attend la page de confirmation, en espérant ne pas la voir.** Si elle arrive, le défaut est prouvé. Si le délai passe sans elle, CURA a refusé, et le test réussit.
2. **`_REJECTION_WINDOW`**&nbsp;: fixe, à 10 secondes, _indépendant de `--wait-timeout`_.
3. **`gap`**&nbsp;: une exception qui porte le nom du défaut. Toutes héritent de `KnownGapError`, qui n'est jamais dans les `transient_errors`&nbsp;: le test échoue une fois, sans être rejoué.

## G-DATA-2&nbsp;—&nbsp;Pas de contrainte d'unicité ni de vérification de conflit

### Source

```php
// appointment.php
array_push($_SESSION['history'], $_POST);
```

`array_push` _inconditionnel_.

Aucune vérification&nbsp;:

1. Pas de check&nbsp;: «&nbsp;_cet utilisateur a-t-il déjà un RDV pour cette date&nbsp;?_&nbsp;».
2. Pas de check&nbsp;: «&nbsp;_ces deux RDV sont-ils géographiquement compatibles&nbsp;?_&nbsp;» (Hongkong + Tokyo le même jour, au même nom).

### Symptômes

- **Duplicate**&nbsp;: deux RDV identiques&nbsp;→&nbsp;les deux sont pris et apparaissent dans l'historique.
- **Overlap**&nbsp;: deux RDV le même jour mais à des lieux très éloignés (Hongkong + Tokyo)&nbsp;→&nbsp;les deux sont pris.

### Tests associés

| Test                                      | Manière                                               | FAIL&nbsp;?         |
| ----------------------------------------- | ----------------------------------------------------- | ------------------- |
| `Appointments - Duplicate booking`        | Réserve A, puis réserve A encore                      | FAIL (CURA accepte) |
| `Appointments - Overlapping appointments` | Réserve Hongkong/2025-05-18, réserve Tokyo/2025-05-18 | FAIL (CURA accepte) |

Pour ces tests, on _re-utilise_ le pattern G-DATA-1&nbsp;:

1. Réserve un premier RDV (accepté).
2. Réserve un second insensé (devrait être rejeté).
3. `verify_booking_rejected` sur le second.

Si le second RDV est accepté aussi&nbsp;→&nbsp;fail (gap confirmé).

Tous ces gap tests attendent dix secondes au plus, quoi qu'on passe en ligne de commande. Si quelqu'un augmente `--wait-timeout` à 30 pour stabiliser un autre test, un rendez-vous bien refusé ne coûtera pas trente secondes d'attente.

`CURA_TEST_STRATEGY.md`&nbsp;:

> Its window is fixed (10 s, `_REJECTION_WINDOW`) and is intentionally **independent of `--wait-timeout`**: raising the global wait for driver stability must not lengthen every gap test.

## `saturation_booking`

> Example: `saturation_booking.py`&nbsp;—&nbsp;5 consecutive bookings on different dates in one session, all accepted; documents the absence of a rate limit.

C'est un test _exploratoire_ (pas un gap test). Il **passe** parce qu'il documente le comportement actuel (CURA accepte 5 prises de RDV rapides). Si CURA un jour ajoutait un rate-limit qui rejette le 5e, ce test casserait&nbsp;→&nbsp;on _réviserait_ le test pour refléter la nouvelle réalité.

## Pédagogie

| Concept                                                                                                   | Test                                |
| --------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Comment exprimer un gap test                                                                              | `past_date_booking.py`              |
| Comment gérer un timeout indépendant                                                                      | `_REJECTION_WINDOW`                 |
| Comment distinguer une exception «&nbsp;_SUT défaillant_&nbsp;» d'un «&nbsp;_comportement attendu_&nbsp;» | `KnownGapError` vs `TransientError` |
| Comment documenter un comportement observé sans gap assertion                                             | `saturation_booking.py`             |
