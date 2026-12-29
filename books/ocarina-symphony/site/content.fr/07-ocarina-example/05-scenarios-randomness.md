---
title: "07.05 — Scénarios randomness (4 levels)"
description: "Les scénarios randomness de ocarina-example : quatre niveaux de chaos progressifs qui stressent de plus en plus Ocarina."
weight: 5
date: 2026-05-20
series: ["ocarina-example"]
series_order: 5
tags: ["watcher"]
---

# 07.05&nbsp;—&nbsp;Scénarios randomness (4 levels)

> Quatre niveaux de chaos progressifs. On commence simple, on monte en complexité, on stresse de plus en plus Ocarina.

## Campagne

```python
# src/tests/campaigns/randomness.py
def create_igoristan_randomness_campaign(
    *, drivers_pool: SeleniumWebDriversPool
) -> TestCampaign:
    return TestCampaign(
        name="Random pages",
        suites=[
            create_igoristan_randomness_level_1_test_suite(drivers_pool=drivers_pool),
            create_igoristan_randomness_level_2_test_suite(drivers_pool=drivers_pool),
            create_igoristan_randomness_level_3_test_suite(drivers_pool=drivers_pool),
            create_igoristan_randomness_level_4_test_suite(drivers_pool=drivers_pool),
        ],
    )
```

Chaque niveau a sa suite, dans `src/tests/suites/randomness.py`.

## Levels

| Level | Mécanique exercée                        | Difficulté |
| ----- | ---------------------------------------- | ---------- |
| 1     | DSL de base (`drive_page`, `act`)        | facile     |
| 2     | `match_page` /&nbsp;`when`               | moyen      |
| 3     | `HumanizedDriver` + `Watcher`            | difficile  |
| 4     | Des `match_page` les uns dans les autres | difficile  |

## Level 1&nbsp;—&nbsp;Random Error Page

```python
# src/tests/scenarios/randomness/level_1/random_error_page.py
def random_error_render(driver: WebDriver, logger: ILogger):
    on_random_error_page = RandomErrorPage(driver=driver)
    ...
    return [
        drive_page(
            act(on_random_error_page, open_random_error_page)...,
            act(on_random_error_page, verify_random_error_page)...,
        ),
    ]
```

Cette adresse répond par une 404, et c'est ce que le test attend. Mais dans 30% des cas, elle répond par une 500. Le hook `on_failure` d'`act` reconnaît alors le titre d'une page d'erreur et lève `HttpErrorPageReachedError`, une des `transient_errors`&nbsp;: le test est rejoué (cf. [`02-adapters.md`](02-adapters.md)).

## Level 1&nbsp;—&nbsp;Random Loaders

```python
# src/tests/scenarios/randomness/level_1/random_loaders_page.py
test_random_loaders_page_full_load_and_back_to_homepage = create_selenium_test(
    name="Random Loaders page full load + use the go back to Igoristan button",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=click_go_back_btn(driver, logger)
    ),
    pre_test_scenarios_fragments=[
        _random_loaders_first_render,
        _random_loaders_full_load_happy_path,
    ],
    post_test_scenarios_fragments=[verify_homepage],
)
```

Un seul test, composé de quatre morceaux&nbsp;: la page s'affiche, tous ses éléments finissent de charger, on clique sur le lien de retour, et la page d'accueil est là.

## Level 2&nbsp;—&nbsp;DSED (Donkey Sausage Eater Detector)

```python
# src/tests/scenarios/randomness/level_2/dsed.py
def dsed_page_render(driver: WebDriver, logger: ILogger):
    ...
    check_that_dsed_result = DSEDPageMatchers(driver=driver)
    ...
    return [
        open_random_page,
        match_page(
            branches=[
                when(
                    check_that_dsed_result.is_bsod_page,
                    name="is_bsod_page",
                    then=[control_bsod_page],
                ),
                when(
                    check_that_dsed_result.is_ids_bypassed_page,
                    name="is_ids_bypassed_page",
                    then=[control_ids_bypassed_page],
                ),
            ],
            logger=create_matching_logger("terminal"),
        ),
    ]
```

1. La page affiche un faux écran bleu dans 30% des cas, et «&nbsp;_IDS bypassed_&nbsp;» le reste du temps.
2. `match_page` essaie les _matchers_ dans l'ordre, et suit la branche du premier qui répond oui.
3. Chaque branche vérifie sa page.

Notes&nbsp;:

- Les _matchers_ sont des méthodes de `DSEDPageMatchers`, une petite classe à part. Ils répondent oui ou non, alors qu'un `verify` lève une erreur (cf. Mélodie&nbsp;: matcher ≠ verify).
- `match_page` ici est le **`match_page` adapté côté projet** (avec `raised_exceptions=transient_errors`).

## Level 2&nbsp;—&nbsp;Madness

```python
# src/tests/scenarios/randomness/level_2/madness.py
match_page(
    branches=[
        when(
            check_that_madness.is_cors_page,
            name="is_cors_page",
            then=[control_cors_page],
        ),
        when(
            check_that_madness.is_bastia_page,
            name="is_bastia_page",
            then=[control_bastia_page],
        ),
    ],
    logger=create_matching_logger("terminal"),
)
```

Le même principe, avec deux autres pages&nbsp;: «&nbsp;_CORS errors_&nbsp;» et «&nbsp;_This is Bastia_&nbsp;». Les _matchers_ lisent le titre `h1`, et n'attendent jamais plus de 5 secondes.

## Level 3&nbsp;—&nbsp;Chaotic Form (avec `HumanizedDriver` + `Watcher`)

```python
# src/tests/scenarios/randomness/level_3/chaotic_form.py
def _send_chaotic_form(driver: WebDriver, logger: ILogger):
    on_chaotic_form_page = ChaoticFormPage(driver=driver)
    ...
    return [
        drive_page(
            act(on_chaotic_form_page, open_chaotic_form_page)...,
            act(on_chaotic_form_page, verify_chaotic_form_page)...,
            act(
                on_chaotic_form_page,
                fill_chaotic_form_and_send_it_with_retries(
                    retries=10,
                    logger=logger,
                    cinto_height=1,
                    corsican_city="Hello world. I have no idea of what I do!",
                    ...
                ),
            )...,
        ),
    ]


test_send_chaotic_form = create_selenium_test(
    name="Send the chaotic form",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=_send_chaotic_form(
            HumanizedDriver(
                driver,
                wpm=125,
                typo_rate=0.14,
                hesitation_rate=0.02,
                burst_rate=0.35,
                late_correction_rate=0.6,
            ),
            logger,
        ),
        watchers=[
            create_selenium_watcher(
                callback=catch_me_if_you_can_cb,
                name="catch-me-if-you-can",
                poll_interval=0.8,
            ),
        ],
    ),
)
```

1. **`HumanizedDriver`** wrappe le `driver` Selenium pour simuler une saisie humaine (cf. [`07-humanized-driver.md`](07-humanized-driver.md)).
2. **`wpm=125`** (mots/minute), **`typo_rate=0.14`** (14% de typos), etc.
3. **`retries=10`**&nbsp;: le formulaire refuse parfois l'envoi. Le POM clique alors de nouveau sur le bouton.
4. **`watchers=[...]`**&nbsp;: un watcher tourne en _daemon_ pendant le test.
5. **`catch_me_if_you_can_cb`**&nbsp;: détecte les éléments `.catch-me-if-you-can` parasites (cf. [`09-watcher-catch-me.md`](09-watcher-catch-me.md)).
6. **`poll_interval=0.8`**&nbsp;: poll toutes les 800 ms.

## Level 4&nbsp;—&nbsp;Walkthrough

```python
# src/tests/scenarios/randomness/level_4/walkthrough.py
return [
    open_madness_random_page,
    match_page(
        branches=[
            when(
                check_that_madness.is_cors_page,
                name="is_cors_page",
                then=go_from_cors_page_to_homepage,
            ),
            when(
                check_that_madness.is_bastia_page,
                name="is_bastia_page",
                then=[
                    go_from_this_is_bastia_page_to_random_dsed_page,
                    match_page(
                        branches=[
                            when(
                                check_that_dsed_result.is_bsod_page,
                                name="is_bsod_page",
                                then=[bsod_dead_end],
                            ),
                            when(
                                check_that_dsed_result.is_ids_bypassed_page,
                                name="is_ids_bypassed_page",
                                then=go_from_ids_bypassed_page_to_homepage,
                            ),
                        ],
                        logger=create_matching_logger("terminal"),
                    ),
                ],
            ),
        ],
        logger=create_matching_logger("terminal"),
    ),
]
```

Une promenade dans les limbes de l'Igoristan, dont personne ne connaît le trajet à l'avance. Elle part de la page Madness, et le hasard fait le reste&nbsp;:

- **CORS**&nbsp;→&nbsp;la page du Corsicadex&nbsp;→&nbsp;la page d'accueil&nbsp;;
- **This is Bastia**&nbsp;→&nbsp;le DSED&nbsp;→&nbsp;la page d'accueil, ou l'écran bleu, qui est un cul-de-sac.

Chaque trajet est décrit dans le scénario, donc le test réussit quel que soit le chemin tiré au sort.

## `HumanizedDriver` instancié depuis l'extérieur

```python
test_scenario=lambda driver, logger: Scenario(
    test_chain=_send_chaotic_form(HumanizedDriver(driver, ...), logger),
    ...
)
```

- Le _vrai_ `driver` arrive depuis la pool.
- On le _wrappe_ dans `HumanizedDriver(driver, ...)`.
- On passe le wrapper au scénario.
- Tous les POMs reçoivent le wrapper.

Ici&nbsp;: `pom._driver = humanized_driver`.  
Quand le POM fait `self._driver.find_element(...).send_keys(...)`, c'est le `humanized` qui intercepte et fait la saisie lente avec typos.
