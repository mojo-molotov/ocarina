# Inventory URL-addressable resources

```bash
grep -rn -i "_URL\|url\|path\|route\|endpoint" src/constants
grep -rn "REQ-" the FRD | grep -i "url\|page\|resource"
```

Build the list of URLs the SUT exposes — including those embedded in code as constants, mentioned in the FRD's form table, or visible in routing
configs. For each URL, note: does it contain an ID? What kind (numeric, slug, UUID, date)? Are there query parameters or fragments?

As a concrete example (see <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>): the URL surface is short — `LOGIN_URL`, `HOME_URL`,
`HISTORY_URL`, the appointment form URL, the profile URL. Most have **no exposed IDs** (session-scoped). The audit's output will be brief; the first
finding is therefore _"the SUT exposes few resource IDs in URLs — the attack surface is narrow by construction"_. The lens stays ready for future URL
additions.
