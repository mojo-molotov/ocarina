# ocarina-with-playwright-example

[ocarina-example](https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-example), with Playwright instead of Selenium.

The scenarios, the suites and the campaigns are the same. Only the layer that touches the browser changed:

|                    | Selenium                            | Playwright                                              |
| ------------------ | ----------------------------------- | ------------------------------------------------------- |
| A click            | `driver.find_element(...).click()`  | `driver.submit(lambda page: page.locator(...).click())` |
| A test             | `create_selenium_test`              | `create_playwright_test`                                |
| The browser driver | A file to download, `--driver-path` | Installed by Playwright                                 |

Why `driver.submit`? Playwright only answers to the thread that started it, and Ocarina runs tests on several. So each browser has its own thread, and the pages send it their work.

## Run it

You need Python 3.14 and Redis, which keeps the parallel workers from asking for the same one-time code.

> These examples follow the Ocarina of this repository, ahead of the last version on PyPI. Until the next one is out, once the environment below is installed and active, also run `pip install --force-reinstall --no-deps "ocarina @ git+https://github.com/mojo-molotov/ocarina"`. With 1.1.14 from PyPI, the tests stop at startup.

```bash
docker run -d -p 6379:6379 redis:8

make install                   # also installs Chromium
source .venv/bin/activate      # Windows: .venv\Scripts\activate
cp .env.example .env           # then fill it in

python -u src/main.py --browser chromium --workers 3
```

`firefox` and `webkit` work too, after `make playwright-install PLAYWRIGHT_BROWSER=firefox`.

`IGOR_API_KEY` opens the service that gives the one-time codes. To have your own, host [tests-workers](https://github.com/mojo-molotov/tests-workers) on Vercel. The tests that log in with a code need it, and so do the Corsicamon ones.

**Keep videos and traces to yourself.** `--video-dir` and `--trace-dir` record the API key while it is typed. The screenshots hide it.

## License

MIT, Igor Casanova.

---

Built by [@mojo-molotov](https://github.com/mojo-molotov)  
Fueled by figatellu and Квас.
