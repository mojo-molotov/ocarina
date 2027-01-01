---
title: "07.06 — Scénarios sacred upload"
description: "Les scénarios sacred upload de ocarina-example : le glisser-déposer de fichier qui exerce le pattern d'upload côté Ocarina."
weight: 6
date: 2026-05-20
series: ["ocarina-example"]
series_order: 6
---

# 07.06&nbsp;—&nbsp;Scénarios sacred upload

> La page `/igoristan/sacred-upload` permet de glisser-déposer des images. Ces scénarios montrent comment **envoyer des fichiers** avec Selenium.

## Campagne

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

## Scénario&nbsp;: envoyer des fichiers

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

Le nombre d'images change à chaque exécution. Après l'envoi, la page demande une confirmation&nbsp;: on répond «&nbsp;_Amen_&nbsp;», et la zone de dépôt doit se vider.

Deux variantes passent par les autres boutons&nbsp;: supprimer des images avant l'envoi, ou renoncer à la confirmation, puis ajouter une image et recommencer.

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

Selenium ne sait pas glisser un fichier depuis le bureau, et il n'en a pas besoin. Derrière la zone visible, `react-dropzone` garde un `<input type="file">` caché. On lui donne les chemins avec `send_keys`, un par ligne, et il réagit comme si on avait déposé les fichiers.

- **Le champ est invisible**, et ça marche quand même&nbsp;: pour un champ de fichier, WebDriver ne demande pas qu'il soit visible. C'est pour ça qu'on attend sa _présence_, et non sa visibilité.
- **On vide le champ avant de le remplir**, sinon Selenium ajouterait les nouveaux fichiers aux précédents.
- **On compte ensuite les aperçus**&nbsp;: il doit y en avoir autant que d'images déposées.

## Fixtures

```
src/pages/sacred_upload/fixtures/
├── bayu_bayushki_bayu.jpg
├── cozy_bear.jpg
└── napoleon.jpg
```

Les fixtures sont rangées avec le POM, et non avec le scénario.  
Ce n'est pas vraiment une convention, c'est un choix libre.

## Connectors paramétrés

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

Closure (cf. [`../03-functional/02-closures-ioc.md`](../03-functional/02-closures-ioc.md)).

## `unhappy_paths.py`

- **`try_to_upload_too_much_files_immediately`**&nbsp;: on droppe 900 images d'un coup (`add_images(images_amount=900, failing=True)`)&nbsp;→&nbsp;la page affiche une erreur.
- **`try_to_upload_too_much_files_after_first_insertion`**&nbsp;: on droppe une image, puis on tente d'en ajouter 900 de plus&nbsp;→&nbsp;la page affiche la même erreur.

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
