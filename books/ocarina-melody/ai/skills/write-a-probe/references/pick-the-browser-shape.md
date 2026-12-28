# Pick the browser shape

For Chrome, **mirror your project's `create_drivers_pool.py`** — disable the consumer password manager, otherwise post-login probes hit the breach
modal and the result is the modal's behaviour, not the SUT's:

```python
opts = Options()
opts.add_argument("--headless=new")
opts.add_argument("--window-size=1400,900")
opts.add_experimental_option(
    "prefs",
    {
        "credentials_enable_service": False,
        "profile.password_manager_enabled": False,
        "profile.password_manager_leak_detection": False,
    },
)
opts.add_argument("--disable-features=PasswordLeakDetection")
```

For Firefox, geckodriver with no special options (Firefox doesn't have the modal problem).

If the probe is an **observation probe** running on Playwright, launch `chromium` headless with a fresh context — Playwright contexts are isolated and
profile-free, so the password-manager breach modal (a Selenium-Chrome-profile artefact) doesn't arise, and no prefs are needed.
