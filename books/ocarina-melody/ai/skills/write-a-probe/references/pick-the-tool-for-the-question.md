# Pick the tool for the question

Any probe that **reproduces a production interaction path** must use the **suite's production adapter** — Selenium or Playwright, whichever the suite
is wired on (the exact-target rule binds to the production engine; a Selenium reproduction of a Playwright path, or vice versa, proves nothing about
prod). Check `CLAUDE.local.md`'s adapter line / grep the suite (`create_selenium_test` vs `create_playwright_test`). A probe that **observes** rather
than reproduces is free to use whatever sees the answer most directly. Match the instrument to the concern:

| The question is about…                                                   | Instrument                                                                                                         |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| A production interaction path — does this exact click / Enter step work? | **The production adapter** (Selenium: Templates A/C/D; Playwright: Template F), exact prod locator + wait + action |
| Server response — status, headers, `Set-Cookie`, the redirect chain      | **Raw HTTP** — `httpx` / `requests` / `curl -v` (Template E)                                                       |
| Does element X render on a reactive SPA, and with what content           | **Selenium + `WebDriverWait`** (mirror prod) or **Playwright** (Template F)                                        |
| XHR/fetch traffic — order, payloads, timing, a client-side route change  | **CDP Network domain** or **Playwright** `page.on("response")` (Template F)                                        |
| When an SPA page is actually settled                                     | **Playwright** `wait_for_load_state("networkidle")` or a content marker                                            |
| JS console errors / uncaught exceptions during a flow                    | **CDP** Runtime/Log or **Playwright** `page.on("console" / "pageerror")`                                           |

Selenium 4 itself speaks CDP (`driver.execute_cdp_cmd(...)`), so a Selenium interaction probe that also needs a header override or a quick network
peek doesn't always need a second engine — but when network or timing observation is the _whole point_, Playwright is cleaner. Puppeteer covers the
same ground; Playwright is preferred here for its first-class Python binding that drops into the repo's venv. Whatever the engine, name it in the
probe docstring so the next reader re-verifies with the same instrument.
