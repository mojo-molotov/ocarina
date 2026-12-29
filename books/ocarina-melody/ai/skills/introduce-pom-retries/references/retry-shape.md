# The retry shape — a separate `_with_retries` wrapper method

Two methods, two responsibilities:

**The base operation method — unchanged, single attempt, self-resetting.** It performs the operation once and is _idempotent_: it resets its own
preconditions every call. `login_without_otp` does `username_input.clear()` then `send_keys(...)`, and the same for the password — so re-invoking it
is always a clean fill, never a doubled one. This is where the "reset between retries" discipline lives: not in the loop, but in a base method written
so that _calling it again is calling it fresh_. Give the base method a `skip_check: bool = False` parameter so the wrapper can ask it to skip its own
success-verification (the wrapper runs its own).

**The wrapper method — `<operation>_with_retries`, the loop.** A separate, additive method. It validates the retry count, calls the base method,
checks for success, and re-attempts on failure (helpers below — `validate` / `is_positive`, `take_screenshot`, `get_timeout`, `suppress` — are the
`ocarina-example` equivalents; use your project's):

```python
def login_without_otp_and_with_retries(
    self, creds: ImmutableCredentials, retries: int, *, logger: ILogger,
) -> DashboardLoginPage:
    """Fill creds and click the login btn (n retries)."""
    validate(retries, name="retries").assert_that(is_positive).execute().raise_if_invalid()

    attempts_count = 1
    while attempts_count <= retries:
        self.login_without_otp(creds)          # base method — self-resetting, clean each call
        with suppress(Exception):
            WebDriverWait(self._driver, get_timeout()).until(
                ec.invisibility_of_element_located(self._password_input)
            )
            break                              # success — the login form is gone
        logger.warning(
            f"Failed to connect to the dashboard, without OTP.\n"
            f"Life: {attempts_count}/{retries}\n"
            f"Current URL: {self._driver.current_url}"
        )
        take_screenshot(driver=self._driver, logger=logger, category="WARNING")
        attempts_count += 1
    else:                                      # every attempt failed
        raise UnexpectedResultError(f"Still refused by the dashboard. After {retries} attempts.")

    s = "s" if attempts_count > 1 else ""
    logger.info(f"Connected to the dashboard, without OTP. After {attempts_count} attempt{s}.")
    return self
```

Properties of the wrapper, each load-bearing:

- **It raises when the attempts run out.** Without the `else` of the `while`, the loop ends and the log announces "Connected… After 11 attempts" for a
  login that never worked. `UnexpectedResultError` is never in `transient_errors`: ten refusals in a row are not bad luck, and starting the whole test
  over would only multiply them. That holds when the count is well above the rate of the flake: check it (rate to the power of the count).
- **It is a separate method, not a parameter.** The base method's signature and every existing call site stay untouched — the wrapper is purely
  additive. A `retries=0` default would still widen the base method's surface and invite callers to thread a count through it.
- **`retries` is validated, not defaulted.** `validate(retries, name="retries").assert_that(is_positive)` — the wrapper exists _to_ retry, so a
  non-positive count is a caller error, not a silent single-attempt.
- **Success is an observed condition, not an absent exception.** `with suppress(Exception): WebDriverWait(...).until(<success condition>); break` —
  the loop stops only when the success condition is _seen_ (the password field gone, the draw-complete message up, …). Real errors from the base
  operation still bubble out of the wrapper.
- **Every failed attempt warns and takes a `WARNING`-category screenshot.** `logger.warning(...)` with `Life: N/retries` and the current URL, plus
  `take_screenshot(..., category="WARNING")`. The warning trail and the shots are the empirical evidence the flake exists — the same evidence the
  two-test split rests on.
- **Re-arming between attempts lives in the wrapper.** When the base method alone cannot get back to a retryable state — a network-error panel whose
  "retry" button must be clicked first — the wrapper does that between attempts (see `make_a_new_draw_with_retries`, which calls a nested
  `_click_retry_button()` before looping). The base method resets _its_ inputs; the wrapper resets anything _around_ the operation.
- **It returns `self`** so it chains in scenarios like any other POM method, and a closing `logger.info("... After N attempt(s).")` records how many
  attempts success took.

### Naming

Suffix the base method's name with `_with_retries` — `enter_api_key` → `enter_api_key_with_retries`, `type_otp` → `type_otp_with_retries`. When the
base name already carries a clause, insert `and` so it still reads — `login_without_otp` → `login_without_otp_and_with_retries`. The name must make
the pair obvious: a reader scanning the POM sees the base operation and its retrying sibling side by side.
