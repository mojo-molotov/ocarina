<p align="center">
  <img src="https://github.com/mojo-molotov/ocarina/blob/main/ocarina-logo.png?raw=true" alt="Ocarina" width="904"/>
</p>

# Ocarina

Browser tests in Python, with Selenium or Playwright. [What's new in 1.3.0](https://github.com/mojo-molotov/ocarina/blob/main/CHANGELOG.md#130-2027-01-01)

```python
drive_page(
    act(on_login_page, open_login_page)
    .failure(log_error("Failed to open the login page"))
    .success(log_success("Opened the login page")),
    act(on_login_page, login_with_credentials(USERNAME, PASSWORD))
    .failure(log_error("Failed to log in"))
    .success(log_and_screenshot("Logged in")),
)
```

Each step says what happens when it works and when it doesn't. When one fails, the next ones don't run, and the report tells you which one it was.

## What you get

- **Tests in order.** A test belongs to a suite, a suite to a campaign, a campaign to a cycle. The smoke tests go first: when they fail, the rest doesn't start.
- **Parallel runs**, with a fresh browser for each attempt at a test.
- **Retries you can see.** A test that needed a second attempt says so, with the error of the first one. A browser that crashed isn't a flaky test: the report tells them apart.
- **Proof.** A Word document per test, with its screenshots. JSON for your own tools, and an optional [dashboard](https://github.com/mojo-molotov/ocarina/tree/main/js/packages/dashboard), with [live demos](https://mojo-molotov.github.io/ocarina/demos/).
- **Its own runner.** Ocarina isn't a pytest plugin.

## Install

You need Python 3.14 or later.

```bash
pip install ocarina selenium
```

Selenium also needs the driver of your browser, such as `geckodriver`. With Playwright:

```bash
pip install ocarina playwright
playwright install
```

## Learn

- [The Melody of Ocarina](https://mojo-molotov.github.io/ocarina/melody/) teaches you to use it. Start here.
- [The Symphony of Ocarina](https://mojo-molotov.github.io/ocarina/symphony/) explains how it is built, and why.
- [Reference](https://github.com/mojo-molotov/ocarina/blob/main/REFERENCE.md): the command line, the reports, Playwright's particularities.

Both books, the demos and the test report are on [one page](https://mojo-molotov.github.io/ocarina/).

Three complete projects to copy from:

- [ocarina-example](https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-example): Selenium, on a site that breaks on purpose.
- [ocarina-with-playwright-example](https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-playwright-example): the same tests, with Playwright.
- [ocarina-with-ai-example](https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example): a suite written with an AI, and the defects it found.

## Work on Ocarina

```bash
make install
make test
make check-coding-style
```

[CONTRIBUTING.md](https://github.com/mojo-molotov/ocarina/blob/main/CONTRIBUTING.md) says where things are. The tests of Ocarina itself have their [report](https://mojo-molotov.github.io/ocarina/allure-report/).

## License

MIT, Igor Casanova.
