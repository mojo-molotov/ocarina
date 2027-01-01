---
title: "07.06 — Sacred upload scenarios"
description: "The sacred upload scenarios of ocarina-example: the file drag-and-drop that exercises Ocarina's upload pattern."
weight: 6
date: 2026-05-20
series: ["ocarina-example"]
series_order: 6
---

# 07.06&nbsp;—&nbsp;Sacred upload scenarios

> The `/igoristan/sacred-upload` page lets you drag and drop images. These scenarios show how to **upload files** with Selenium.

## Campaign

```python
# src/tests/campaigns/sacred_upload.py
def create_igoristan_sacred_upload_campaign(
    *, drivers_pool: SeleniumWebDriversPool
) -> TestCampaign:
    return TestCampaign(
        name="Sacred upload",
        suites=[
            create_igoristan_sacred_upload_happy_paths_test_suite(
                drivers_pool=drivers_pool
            ),
            create_igoristan_sacred_upload_unhappy_paths_test_suite(
                drivers_pool=drivers_pool
            ),
        ],
    )
```

## Scenario: upload files

```python
# src/tests/scenarios/sacred_upload/upload_files.py
def upload_some_files(driver: WebDriver, logger: ILogger):
    on_sacred_upload_page = SacredUploadPage(driver=driver)
    ...
    images_amount = randint(1, 10)

    return [
        drive_page(
            act(on_sacred_upload_page, open_sacred_upload_page)...,
            act(on_sacred_upload_page, verify_sacred_upload_page)...,
            act(on_sacred_upload_page, add_images(images_amount=images_amount))...,
            act(on_sacred_upload_page, click_on_upload_btn)...,
            act(on_sacred_upload_page, click_on_amen_btn)...,
            act(on_sacred_upload_page, verify_dropzone_is_empty)...,
        ),
    ]
```

The number of images changes from one run to the next. After the upload, the page asks for a confirmation: we answer "_Amen_", and the drop zone must empty itself.

Two variants go through the other buttons: delete images before uploading, or back out of the confirmation, add an image and start again.

## `<input type="file">`

```python
# src/pages/sacred_upload/sacred_upload.py
def add_images(
    self,
    *,
    images_amount: int,
    failing: bool = False,
    forced_expected_img_amount: int = -1,
) -> SacredUploadPage:
    ...
    file_input = WebDriverWait(self._driver, timeout).until(
        ec.presence_of_element_located(self._images_input)
    )

    self._driver.execute_script("arguments[0].value = '';", file_input)

    selected = "\n".join(
        str(get_rng().choice(img_paths))
        for _ in range(images_amount)
    )

    file_input.send_keys(selected)
    ...
```

Selenium can't drag a file from the desktop, and it doesn't need to. Behind the visible zone, `react-dropzone` keeps a hidden `<input type="file">`. We hand it the paths with `send_keys`, one per line, and it reacts as if the files had been dropped.

- **The field is invisible**, and it works anyway: WebDriver doesn't require a file field to be visible. That is why we wait for its _presence_, and not for its visibility.
- **We empty the field before filling it**, or Selenium would add the new files to the previous ones.
- **We then count the previews**: there must be as many as images dropped.

## Fixtures

```
src/pages/sacred_upload/fixtures/
├── bayu_bayushki_bayu.jpg
├── cozy_bear.jpg
└── napoleon.jpg
```

Fixtures live next to the POM, not next to the scenario. That is a free choice rather than a convention.

## Parameterized connectors

```python
# src/lib/connectors/test_steps/actions/sacred_upload.py
def click_on_delete_img_btn(
    *,
    idx: int,
) -> Callable[[SacredUploadPage], SacredUploadPage]:
    def unwrapped(p: SacredUploadPage) -> SacredUploadPage:
        return p.click_on_delete_img_btn(
            idx=idx,
        )

    return unwrapped
```

Closure (see [`../03-functional/02-closures-ioc.md`](../03-functional/02-closures-ioc.md)).

## `unhappy_paths.py`

- **`try_to_upload_too_much_files_immediately`**: drop 900 images at once (`add_images(images_amount=900, failing=True)`) → the page shows an error.
- **`try_to_upload_too_much_files_after_first_insertion`**: drop one image, then try to add 900 more → the page shows the same error.

## `just_go_back_to_igoristan`

```python
# src/tests/scenarios/sacred_upload/just_go_back_to_igoristan.py
test_sacred_upload_just_go_back_to_igoristan = create_selenium_test(
    name="Use the go back to Igoristan button",
    test_scenario=lambda driver, logger: Scenario(
        test_chain=just_go_back_to_igoristan(driver, logger)
    ),
    post_test_scenarios_fragments=[verify_homepage],
)
```
