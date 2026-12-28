# The seven leak kinds

### 1. URL leak

Any URL or path string used **as a navigation target** outside `src/constants/urls.py`.

- **Canonical home**: `src/constants/urls.py` (or its sibling files if the project splits by domain).
- **What counts as a leak**: a string literal passed to `driver.get(...)`, used as the source of truth for a navigation, or assigned to a URL-shaped
  variable, anywhere outside `urls.py`.
- **What does NOT count (legitimate inside POMs)**:
  - Selector strings that happen to contain a path: `(By.CSS_SELECTOR, "#sidebar-wrapper a[href='history.php#history']")`. The path is a CSS attribute
    value, not a navigation target.
  - URL-substring assertions in waits: `ec.url_contains("appointment.php")`, `lambda d: "history.php" not in d.current_url`. The POM observes the URL;
    it doesn't define it.
  - Docstring / comment mentions of paths for explanation purposes.
  - Log messages that name a page: `log_error("Navigation to appointment.php failed")`. The path is part of the message, not a navigation directive.
- **Detection** (raw grep; expect false positives, then filter against the "does NOT count" list):
  ```bash
  grep -rn "http://\|https://" src --include="*.py" | grep -v constants/urls.py
  grep -rn "\.php" src --include="*.py" | grep -v constants/urls.py
  ```
  The first grep is high-signal (almost any `http(s)://` outside `urls.py` is a leak). The second is noisy on this kind of codebase and needs the
  filter above.
- **Recommended move** (for real leaks): introduce a named constant in `urls.py`, import it at the leak site.

### 2. Credential leak

Any username / password / token literal outside `src/constants/credentials.py`.

- **Canonical home**: `src/constants/credentials.py` (`DEMO_USERNAME`, `DEMO_PASSWORD`).
- **Leak shape**: a string literal equal to `"John Doe"`, `"ThisIsNotAPassword"`, or any other credential constant's value, anywhere else.
- **Detection**:
  ```bash
  grep -rn "John Doe\|ThisIsNotAPassword" src .github --include="*.py" --include="*.yml" | grep -v constants/credentials.py
  ```
- **Recommended move**: import `DEMO_USERNAME` / `DEMO_PASSWORD` and reference them. The project already corrected this for `valid_login.py` (see
  recent commit); the leak-check stays as a regression guard.
- **Note**: the credentials are intentionally public for this demo SUT — the discipline is about _referencing the constant_, not about secrecy.

### 3. Selector leak (POM internals leaking to scenarios / connectors)

Any adapter locator outside a POM file — Selenium `(By.X, "...")` tuples or Playwright selector strings/locators.

- **Canonical home**: `src/pages/**/*.py` only. Selectors are POM-internal.
- **Leak shape (Selenium)**: `(By.ID, "...")`, `(By.CSS_SELECTOR, "...")`, `(By.XPATH, "...")` outside `src/pages/`. Also raw selector strings
  (`"#submit"`, `"//button[contains(...)]"`) passed to `find_element` directly in scenario / connector files.
- **Leak shape (Playwright)**: selector strings or `page.locator(...)` / `get_by_*(...)` / `driver.submit(lambda page: page.locator(...))` outside
  `src/pages/`.
- **Detection**:
  ```bash
  # Selenium
  grep -rn "By\.ID\|By\.CSS_SELECTOR\|By\.XPATH\|By\.NAME\|By\.CLASS_NAME" src --include="*.py" | grep -v "src/pages/"
  grep -rn "find_element\|find_elements" src --include="*.py" | grep -v "src/pages/"
  # Playwright
  grep -rn "page\.locator\|get_by_\|\.submit(lambda" src --include="*.py" | grep -v "src/pages/"
  ```
- **Recommended move**: introduce a POM method exposing the operation (`page.click_submit()`), call that from the scenario / connector. If the
  selector lives in a component, route through the component (e.g. `Sidebar`).

### 4. Magic-number leak (timeouts, retry counts, limits)

Numeric literals representing timeouts, retry budgets, polling intervals, or limits — outside a named constant.

- **Canonical home**: `src/constants/` (the appropriate file by domain — `transient_errors.py` for retry, a new module if needed).
- **Leak shape**: `time.sleep(2)`, a bare timeout literal (`WebDriverWait(driver, 15)` / `timeout=15000`), `range(10)` (when 10 is a retry budget),
  `if attempts > 3:` inline.
- **Detection**:
  ```bash
  grep -rn "time\.sleep\|WebDriverWait(.*,\s*[0-9]\|timeout=[0-9]" src --include="*.py" | grep -v constants/
  ```
  Manual inspection needed beyond grep — magic numbers are context-sensitive.
- **Recommended move**: name the constant in `src/constants/` with a comment on its _why_ (matches the project's commenting discipline — only WHY,
  never WHAT).

### 5. Configuration leak (env-derived values inline)

Values that should be read from configuration (env var, CI matrix, config file) appearing inline.

- **Canonical home**: `src/constants/` for compile-time defaults; env vars for run-time overrides (e.g. `WAIT_TIMEOUT` in
  `.github/workflows/e2e.yml`).
- **Leak shape**: a fixed wait timeout in a connector that should be `WAIT_TIMEOUT`. A browser name hard-coded in a scenario that should come from the
  matrix.
- **Detection**: case-by-case. Look at any place a CI matrix value is implied but a literal is used.
- **Recommended move**: factor through the configuration layer (env var read at module load), import the resolved value.

### 6. Cross-layer leak (scenarios reaching past POM public surface)

A scenario file touching **private** POM members — single-underscore attributes / methods (`_btn_login`, `_wait_for_form`, `_internal_helper`).

- **Canonical home**: scenarios call connectors and POM **public** methods; POMs encapsulate selectors and internal state under `_*` names. Public
  imports (`from src.pages.login import LoginPage`) are normal and expected — scenarios need POM classes for construction and type hints. The leak is
  _only_ when a scenario reaches **past the public surface** into a private member.
- **What counts as a leak**: `page._btn_login`, `page._wait_for_x()`, `Sidebar._internal_helper(...)` — any access of an `_`-prefixed POM attribute /
  method from outside a POM file.
- **What does NOT count**: importing a POM class, constructing it, calling its public methods.
- **Detection**:
  ```bash
  # Scenarios accessing private POM members (the real leak)
  grep -rnE "[A-Za-z_]+\._[a-z][a-zA-Z_]*" src/tests --include="*.py" \
    | grep -v "^[^:]*:[^:]*:[[:space:]]*#" \
    | grep -v "self\._" \
    | grep -vE ":[[:space:]]*(from|import) "
  ```
  The exclusions remove comments, `self._*` (legitimate inside a POM), and `from ... import ...` lines (which can match directory names like
  `_fragments/`). Refine manually beyond that: filter out matches on objects that aren't POMs (e.g. `logger._foo`, `driver._foo` — those are out of
  this skill's scope).
- **Recommended move**: introduce a POM public method (or a connector method) that exposes the operation properly; rename the private member if it
  should have been public; if the access is intentional and rare, document it inline with a one-line _why_.
- **Note**: the earlier formulation of this rule ("scenarios shouldn't import from `src/pages`") is too aggressive for projects where scenarios
  legitimately construct POMs. The boundary that matters is _public vs private surface_, not _import vs no-import_.

### 7. Domain-string leak (user-facing strings outside their localisation / fixture home)

Strings the SUT renders that the test asserts against, scattered inline rather than centralised.

- **Canonical home**: depends on project shape; commonly `src/constants/messages.py` or per-domain fixture modules.
- **Leak shape**: `"Login failed!"`, `"Make Appointment"`, `"No appointment."` typed inline in multiple scenario files.
- **Detection**:
  ```bash
  # Same string appearing in multiple files — heuristic
  grep -rn "\"[A-Z][a-zA-Z ]\{5,\}\"" src/tests --include="*.py"
  ```
  Inspect occurrences for repeat / divergence.
- **Recommended move**: extract to a named constant if used in >1 place, or if it represents a contract with the SUT's UI.
- **Note**: not every UI string needs extraction — single-use strings are fine inline. The leak is when the _same_ string appears multiple times.
