# Pre-flight

Confirm the source artifacts exist:

```bash
ls src/tests/cycles/                        # the cycle file(s)
ls src/tests/campaigns/                     # campaign factories
ls src/tests/suites/                        # suite factories
ls src/tests/scenarios/                     # every test the doc will cite
ls src/constants/transient_errors.py 2>/dev/null  # for §7 flake categorisation
ls IDENTIFIED_GAPS.md 2>/dev/null           # gap inventory
ls .github/workflows/*e2e*.yml 2>/dev/null  # CI matrix
```

If any is missing, ask the user where it lives or whether to skip that section. Don't fabricate.

If `assess-test-base` has not been run recently, run it first — it produces the inventory you'll reference in §5/§6.
