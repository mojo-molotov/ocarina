# Smoke-check the runner

Selenium example:

```bash
python -u src/main.py \
  --driver-path <path/to/chromedriver> \
  --browser chrome \
  --workers 2 \
  --wait-timeout 10 \
  --logger terminal \
  --only <one-smoke-test-id>
```

Playwright example (no driver path; browsers fetched by `playwright install`):

```bash
python -u src/main.py \
  --browser chromium \
  --workers 2 \
  --wait-timeout 10 \
  --logger terminal \
  --only <one-smoke-test-id>
```

`python src/main.py`, not `python -m src.main` — `src/` is the source root directory, not a package; script form correctly puts `src/` on
`sys.path[0]` so intra-suite imports read `from constants.urls import …`, never `from src.constants.urls import …`. CI uses the script form; match it.

If this exits clean, setup is done. If it doesn't, the failure mode tells you which step regressed (unknown CLI key → Step 5 adapter mismatch; driver
path → Step 6; import error → Step 2; lint/type complaint with the wrong strictness → Step 8; lint pre-commit complaint → Step 9).
