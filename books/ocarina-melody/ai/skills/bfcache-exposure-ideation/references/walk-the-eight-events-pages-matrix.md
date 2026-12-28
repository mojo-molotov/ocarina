# Walk the eight events × pages matrix

For each (page × event), ask:

- Is this combination plausible (does the page exist in the user's flow before the event)?
- Is the page's content sensitive enough that exposure via Back would matter?
- Has anyone already encoded this? (Check the existing scenario set — the SUT's BFcache work covers logout × history.)
- Is the event applicable to this SUT? (Role switch, consent withdrawal don't apply to single-role / no-consent SUTs — note as "checklist for
  future".)
