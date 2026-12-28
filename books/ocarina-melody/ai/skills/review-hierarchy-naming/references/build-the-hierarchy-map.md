# Build the hierarchy map

```bash
# Find the cycle file
ls src/tests/cycles/

# Extract every campaign factory the cycle wires
grep -nE "create_\w+_campaign\(" src/tests/cycles/*.py

# For each campaign factory, extract its name= literal and the suite factories it calls
grep -nE 'TestCampaign\(|name=' src/tests/campaigns/**/*.py

# For each suite factory, extract its name= literal
grep -nE 'TestSuite\(|name=' src/tests/suites/**/*.py
```

Render the map (in-memory; this is audit scratch, not a deliverable):

```
Cycle: <cycle name>
  Campaign: <campaign name>
    Suite: <suite name>
    Suite: <suite name>
  Campaign: <campaign name>
    Suite: <suite name>
```
