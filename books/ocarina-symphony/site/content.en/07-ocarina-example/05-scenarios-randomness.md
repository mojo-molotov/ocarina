---
title: "07.05 — Randomness scenarios (4 levels)"
description: "The randomness scenarios of ocarina-example: four progressive levels of chaos that stress Ocarina further and further."
weight: 5
date: 2026-05-20
series: ["ocarina-example"]
series_order: 5
tags: ["watcher"]
---

# 07.05&nbsp;—&nbsp;Randomness scenarios (4 levels)

> Four progressive levels of chaos. We start simple, ramp up complexity, stress Ocarina more and more.

## Campaign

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

Each level has its own suite, in `src/tests/suites/randomness.py`.

## Levels

| Level | Mechanic exercised              | Difficulty |
| ----- | ------------------------------- | ---------- |
| 1     | Base DSL (`drive_page`, `act`)  | easy       |
| 2     | `match_page` / `when`           | medium     |
| 3     | `HumanizedDriver` + `Watcher`   | hard       |
| 4     | One `match_page` inside another | hard       |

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

This address answers with a 404, and that is what the test expects. But 30% of the time, it answers with a 500. The `on_failure` hook of `act` then recognizes the title of an error page and raises `HttpErrorPageReachedError`, one of the `transient_errors`: the test is retried (see [`02-adapters.md`](02-adapters.md)).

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

A single test, made of four pieces: the page shows up, all its elements finish loading, we click the link back, and the homepage is there.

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

1. The page shows a fake blue screen 30% of the time, and "_IDS bypassed_" otherwise.
2. `match_page` tries the matchers in order, and follows the branch of the first one that says yes.
3. Each branch verifies its own page.

Notes:

- The matchers are methods of `DSEDPageMatchers`, a small class of its own. They answer yes or no, whereas a `verify` raises an error (Melody: matcher ≠ verify).
- `match_page` here is the project-adapted version (with `raised_exceptions=transient_errors`).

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

Same idea, with two other pages: "_CORS errors_" and "_This is Bastia_". The matchers read the `h1`, and never wait more than 5 seconds.

## Level 3&nbsp;—&nbsp;Chaotic Form (with `HumanizedDriver` + `Watcher`)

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

1. **`HumanizedDriver`** wraps the Selenium driver to simulate human typing (see [`07-humanized-driver.md`](07-humanized-driver.md)).
2. **`wpm=125`** (words per minute), **`typo_rate=0.14`** (14% typos), etc.
3. **`retries=10`**: the form sometimes refuses to be sent. The POM then clicks the button again.
4. **`watchers=[...]`**: runs a background daemon during the test.
5. **`catch_me_if_you_can_cb`**: catches parasite `.catch-me-if-you-can` elements (see [`09-watcher-catch-me.md`](09-watcher-catch-me.md)).
6. **`poll_interval=0.8`**: polls every 800 ms.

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

A stroll through the limbo of Igoristan, whose route nobody knows in advance. It starts from the Madness page, and chance does the rest:

- **CORS** → the Corsicadex page → the homepage;
- **This is Bastia** → the DSED → the homepage, or the blue screen, which is a dead end.

Every route is described in the scenario, so the test passes whichever one is drawn.

## `HumanizedDriver` instantiated from the outside

```python
test_scenario=lambda driver, logger: Scenario(
    test_chain=_send_chaotic_form(HumanizedDriver(driver, ...), logger),
    ...
)
```

- The real `driver` comes from the pool.
- Wrap it in `HumanizedDriver(driver, ...)`.
- Pass the wrapper to the scenario.
- All POMs receive the wrapper.

`pom._driver = humanized_driver`. When the POM calls `self._driver.find_element(...).send_keys(...)`, `humanized` intercepts and types slowly with typos.
