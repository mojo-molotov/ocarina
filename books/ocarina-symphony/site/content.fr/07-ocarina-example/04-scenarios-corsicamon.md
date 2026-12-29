---
title: "07.04 — Scénarios Corsicamon"
description: "Les scénarios Corsicamon de ocarina-example : saisie d'API key, tirage avec un échec sur cinq, transient_errors et retries internes au POM."
weight: 4
date: 2026-05-20
series: ["ocarina-example"]
series_order: 4
---

# 07.04&nbsp;—&nbsp;Scénarios Corsicamon

> Le «&nbsp;_Pokédex corse_&nbsp;» de l'Igoristan (le Corsicadex) demande une clé d'API, puis tire trois Corsicamons au sort. Un tirage sur cinq échoue, exprès. Ces scénarios montrent comment vivre avec.

## Campagne

```python
# src/tests/campaigns/corsicamon.py
def create_igoristan_corsicamon_campaign(
    *, drivers_pool: SeleniumWebDriversPool
) -> TestCampaign:
    return TestCampaign(
        name="Corsicamon",
        suites=[
            create_igoristan_corsicamon_happy_paths_test_suite(
                drivers_pool=drivers_pool
            ),
            create_igoristan_corsicamon_unhappy_paths_test_suite(
                drivers_pool=drivers_pool
            ),
        ],
    )
```

Une seconde campagne, `Corsicamon (smoke tests)`, passe avant celle-ci. Elle contient une seule suite, `API access`.

## Smoke tests

```python
# src/tests/scenarios/corsicamon/enter_api_key.py
def enter_api_key(driver: WebDriver, logger: ILogger):
    on_corsicamon_enter_api_key_page = CorsicamonEnterApiKeyPage(driver=driver)
    ...
    return [
        drive_page(
            act(on_corsicamon_enter_api_key_page, open_corsicamon_enter_api_key_page)...,
            act(on_corsicamon_enter_api_key_page, verify_corsicamon_enter_api_key_page)...,
            act(
                on_corsicamon_enter_api_key_page,
                enter_api_key_with_retries(retries=20, logger=logger),
            )...,
        ),
    ]


test_enter_api_key = create_selenium_test(
    name="Enter API key",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=enter_api_key(driver, logger)
    ),
)
```

Sans clé d'API, on ne voit aucun Corsicamon. Si ce test échoue, les campagnes principales n'apprendraient rien de plus&nbsp;: elles sont ignorées. Le second smoke test, `Fail to enter API key`, entre une mauvaise clé et attend le message d'erreur.

La clé n'apparaît pas dans le scénario&nbsp;: c'est le POM qui la lit, avec `create_env_getters()`.

## Faire un nouveau tirage

```python
# src/tests/scenarios/corsicamon/new_draw.py
def make_a_new_draw(driver: WebDriver, logger: ILogger):
    on_corsicamon_page = CorsicamonPage(driver=driver)
    ...
    return [
        drive_page(
            act(
                on_corsicamon_page,
                make_a_new_draw_with_retries(logger=logger, retries=10),
            )...,
            act(on_corsicamon_page, verify_enter_id_field_is_empty)...,
        ),
    ]


test_make_a_new_draw = create_selenium_test(
    name="Make a new draw",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=make_a_new_draw(driver, logger)
    ),
    pre_test_scenarios_fragments=[
        enter_api_key,
        try_to_add_corsicamon_using_invalid_id,
    ],
)
```

Le test vérifie deux choses&nbsp;: le tirage aboutit, et il vide le champ «&nbsp;_Enter ID_&nbsp;». Pour vider un champ, il faut d'abord l'avoir rempli. C'est le rôle des deux fragments joués avant le test&nbsp;: entrer la clé d'API, puis essayer d'ajouter un Corsicamon avec un identifiant invalide.

## Vivre avec un tirage sur cinq qui échoue

Quand le tirage échoue, la page propose un bouton pour réessayer. Un utilisateur cliquerait dessus, et le POM fait pareil&nbsp;:

```python
# src/pages/corsicamon/main.py
def make_a_new_draw_with_retries(
    self, *, retries: int, logger: ILogger
) -> CorsicamonPage:
    ...
    attempts_count = 1
    self._make_a_new_draw()
    while attempts_count <= retries:
        timeout = 20  # Hard-coded since loaders are slow here.
        with suppress(Exception):
            WebDriverWait(self._driver, timeout).until(
                ec.visibility_of_element_located(self._new_draw_btn)
            )
            break
        ...
        logger.warning(msg)
        take_screenshot(driver=self._driver, logger=logger, category="WARNING")
        _click_retry_button()
        attempts_count += 1
    else:
        msg = f"Still no new draw. After {retries} attempts."
        raise UnexpectedResultError(msg)
    ...
    logger.info(msg)
    return self
```

Chaque essai raté laisse un avertissement et une capture d'écran. Le scénario, lui, ne voit que le résultat final.

Au bout des dix essais, le POM lève `UnexpectedResultError`. Cette erreur ne fait **pas** partie des `transient_errors`&nbsp;: un tirage refusé dix fois de suite n'est plus un hasard, et rejouer le test n'y changerait rien.

Une attente qui expire ailleurs dans la page est traitée autrement. `expected_result` la transforme en `TransientError`, et le test est rejoué&nbsp;: ne pas avoir vu un message à temps ne prouve pas qu'il manque.

Cette façon de faire a son skill dans la Mélodie&nbsp;: `introduce-pom-retries`.

## Unhappy paths

`src/tests/scenarios/corsicamon/add_corsicamon.py`

- Ajouter un Corsicamon avec l'identifiant `-1`&nbsp;→&nbsp;la page refuse l'identifiant.
- Ajouter un Corsicamon déjà présent dans le tirage&nbsp;→&nbsp;la page le signale.

## Revenir à l'Igoristan

```python
# src/tests/scenarios/corsicamon/back_to_igoristan.py
test_go_back_to_igoristan_on_main_screen = create_selenium_test(
    name="Enter the API key then go back to Igoristan",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=go_back_to_igoristan_on_main_screen(driver, logger)
    ),
    pre_test_scenarios_fragments=[enter_api_key],
    post_test_scenarios_fragments=[verify_homepage],
)
```

Le fragment d'avant amène le test au bon endroit, et celui d'après vérifie qu'on est bien arrivé sur la page d'accueil. Un autre test fait le même retour sans avoir entré la clé.
