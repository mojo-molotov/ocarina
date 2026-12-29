---
title: "07.04 — Corsicamon scenarios"
description: "The Corsicamon scenarios of ocarina-example: API key entry, a one-in-five draw failure, transient_errors and POM-internal retries."
weight: 4
date: 2026-05-20
series: ["ocarina-example"]
series_order: 4
---

# 07.04&nbsp;—&nbsp;Corsicamon scenarios

> Igoristan's "_Corsican Pokédex_" (the Corsicadex) asks for an API key, then draws three Corsicamons at random. One draw in five fails, on purpose. These scenarios show how to live with it.

## Campaign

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

A second campaign, `Corsicamon (smoke tests)`, runs before this one. It holds a single suite, `API access`.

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

Without an API key, there is no Corsicamon to see. If this test fails, the main campaigns would teach us nothing more, so they are skipped. The other smoke test, `Fail to enter API key`, enters a wrong key and waits for the error message.

The key doesn't appear in the scenario: the POM reads it, with `create_env_getters()`.

## Making a new draw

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

The test checks two things: the draw succeeds, and it empties the "_Enter ID_" field. To empty a field, something must be in it first. That is what the two fragments played before the test are for: enter the API key, then try to add a Corsicamon with an invalid ID.

## Living with one draw in five that fails

When a draw fails, the page offers a button to try again. A user would click it, and so does the POM:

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

Each failed try leaves a warning and a screenshot. The scenario only sees the final result.

After ten tries, the POM raises `UnexpectedResultError`. That error is **not** one of the `transient_errors`: a draw refused ten times in a row is no longer bad luck, and playing the test again would change nothing.

A wait that times out elsewhere on the page is handled differently. `expected_result` turns it into a `TransientError`, and the test is retried: not having seen a message in time doesn't prove that it is missing.

The Melody has a skill for this pattern: `introduce-pom-retries`.

## Unhappy paths

`src/tests/scenarios/corsicamon/add_corsicamon.py`

- Add a Corsicamon with the ID `-1` → the page refuses the ID.
- Add a Corsicamon that is already in the draw → the page says so.

## Back to Igoristan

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

The fragment played before brings the test to the right place, and the one played after checks that we did land on the homepage. Another test makes the same trip without entering the key.
