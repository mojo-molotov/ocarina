# Build the scaffolding

Standard preamble for probes that need a login first:

```python
"""Probe: <one-sentence question>.

<2–4 sentence problem statement: what triggered this probe, what claim is
load-bearing, what evidence the probe is going to produce.>

Throwaway — delete once the finding lands in <test / comment / gap inventory / FRD>.
"""

from __future__ import annotations

import sys

from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as ec
from selenium.webdriver.support.wait import WebDriverWait

SITE = "<your-sut-url>"
LOGIN_URL = f"{SITE}/<login-path>"
# Import other URLs / selectors *exactly* as the production code uses them.
CHROMEDRIVER = sys.argv[1] if len(sys.argv) > 1 else "chromedriver"
ATTEMPTS = 4   # default; determinism check
```

If the probe needs to verify something with multiple attempts (deterministic? intermittent?), default to 4 attempts. Single-shot questions can run
once.
