# Templates (reach for them; don't write from scratch)

### Template A — single-shot browser probe

For quick browser-level questions — "where does this URL land?", "what's the page title?", "does this server redirect fire?". **Not** for response
headers (Selenium can't read them — Template E) and **not** for "does element X render?" on an SPA (a bare print catches the shell — Template C waits,
Template F auto-waits):

```python
"""Probe: <question>.

Throwaway — delete once the finding lands in <…>.
"""

from __future__ import annotations
import sys
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service

opts = Options()
opts.add_argument("--headless=new")
# (clean chrome prefs as above if any post-login state is involved)
driver = webdriver.Chrome(service=Service(sys.argv[1]), options=opts)

try:
    driver.get("<sut-url>/<path>")
    print("url:", driver.current_url)
    print("title:", driver.title)
    # add the specific observation
finally:
    driver.quit()
```

### Template B — N-attempt determinism probe

For questions like "is this deterministic?", "is X a flake?":

```python
ATTEMPTS = 4
results = []
for i in range(ATTEMPTS):
    # do the thing
    observation = ...
    results.append(observation)
    print(f"attempt {i + 1}: {observation}")
print(f"\n{sum(1 for r in results if r)}/{ATTEMPTS} positive")
```

### Template C — login + post-login probe (use clean Chrome)

For questions about post-authenticated behaviour. Use the project's own demo credentials and selectors — the snippet below mirrors the shape used in
<https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>:

```python
def _login(driver, w):
    driver.get(LOGIN_URL)
    w.until(ec.element_to_be_clickable((By.ID, "txt-username"))).send_keys(USERNAME)
    driver.find_element(By.ID, "txt-password").send_keys(PASSWORD)
    driver.find_element(By.CSS_SELECTOR, "button[type='submit']").click()
    w.until(ec.presence_of_element_located((By.XPATH, "//a[contains(text(),'History')]")))
```

### Template D — cross-browser probe

For questions like "does Chrome and Firefox differ on this?":

Two probes, one per browser, both run, results compared in prose afterwards. Don't fold them into one script — separate scripts keep the per-browser
path clean.

### Template E — server-response probe (raw HTTP)

For what the **server itself** sends — status, headers, `Set-Cookie`, the redirect chain. No JS, no browser. On an SPA this sees the **shell only** —
use it for headers / status / redirects, never for rendered content:

```python
"""Probe: <question about a server response>.

Throwaway — delete once the finding lands in <…>.
"""

from __future__ import annotations

import httpx

URL = "<sut-url>/<path>"

r = httpx.get(URL, follow_redirects=True)
print("final status:", r.status_code)
print("redirect chain:", [f"{h.status_code} {h.url}" for h in r.history])
print("cache-control:", r.headers.get("cache-control"))
print("set-cookie :", r.headers.get_list("set-cookie"))
```

### Template F — SPA content + network probe (Playwright)

For a reactive SPA where the rendered DOM is not in the initial HTML, or when the question is the fetch traffic behind a flow. Playwright auto-waits
for elements and exposes network and console events directly. Install once: `pip install playwright && playwright install chromium`.

```python
"""Probe: <one-sentence question about SPA-rendered content, network, or console>.

Throwaway — delete once the finding lands in <test / comment / gap inventory / FRD>.
"""

from __future__ import annotations

from playwright.sync_api import sync_playwright

URL = "<sut-url>/<path>"


def dump_controls(page) -> list[str]:
    """Snapshot visible interactive controls to detect dynamic affordances."""
    return page.evaluate(
        """() => Array.from(
            document.querySelectorAll('button, a, [role="button"], input, select, textarea')
        )
        .filter(el => el.offsetParent !== null)
        .map(el => `${el.tagName.toLowerCase()}#${el.id}.${el.className} :: ${(el.innerText || el.getAttribute('aria-label') || el.getAttribute('placeholder') || '').trim().slice(0, 60)}`)"""
    )


def dump_element_provenance(page, selector: str) -> list[dict[str, str]]:
    """Print outerHTML and parent chain before attributing matched elements to the SUT."""
    return page.evaluate(
        """(sel) => Array.from(document.querySelectorAll(sel)).map(el => ({
            parent: el.parentElement
                ? `${el.parentElement.tagName.toLowerCase()}.${el.parentElement.className}`
                : '<none>',
            outerHTML: el.outerHTML.slice(0, 400),
        }))""",
        selector,
    )


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page()

    responses: list[str] = []
    failed_requests: list[str] = []
    console_errors: list[str] = []
    page_errors: list[str] = []

    page.on("response", lambda r: responses.append(f"{r.status} {r.request.method} {r.url}"))
    page.on(
        "requestfailed",
        lambda req: failed_requests.append(f"{req.method} {req.url} -> {req.failure}"),
    )
    page.on(
        "console",
        lambda msg: console_errors.append(f"[{msg.type}] {msg.text}")
        if msg.type in {"error", "warning"}
        else None,
    )
    page.on("pageerror", lambda exc: page_errors.append(str(exc)))

    page.goto(URL, wait_until="domcontentloaded")
    # Wait for the real post-hydration content marker before inspecting DOM:
    # page.locator("<exact hydrated selector>").first.wait_for(state="visible")

    before_controls = set(dump_controls(page))
    # ... perform exact interaction ...
    after_controls = set(dump_controls(page))

    print("newly visible controls:", sorted(after_controls - before_controls))
    print("failed requests:", failed_requests)
    print("console errors/warnings:", console_errors)
    print("page errors:", page_errors)
    print("responses:", responses)

    browser.close()
```

- `failed requests` and `console` show what the page hides, such as a request blocked by the site's own Content-Security-Policy.
- `newly visible controls` shows the buttons that appear only after an input.
- Call `dump_element_provenance(page, "<selector>")` before you say that the app created an element.

> ⚠️ Playwright is the right **observation** tool, but it is **not** the production engine. A probe that reproduces a production _interaction path_
> (the synthetic-click question, the dispatcher question) must still use Selenium with the exact production target — see the rules. Reach for
> Playwright when the question is "what does the SUT render / fetch?", not "does our Selenium code's click land?".
