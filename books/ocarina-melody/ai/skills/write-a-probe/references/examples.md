# Worked example

From a real session in <https://github.com/mojo-molotov/ocarina/tree/main/examples/ocarina-with-ai-example>:

Question: "Was the historic `# jQuery dispatch race` comment on the sidebar's `logout()` correct, or was it the Chrome password-breach modal
misdiagnosed?"

Probe (`<gitignored>/probe_sidebar_logout.py`): builds clean Chrome (password manager off, mirroring `create_drivers_pool.py`) **and** plain Chrome
(default options) as a contrast, logs in with the demo creds, drives the **exact** locators the production code uses (`#menu-toggle` then
`#sidebar-wrapper a[href='authenticate.php?logout']`) with the **exact** wait condition (`element_to_be_clickable`), 5 attempts each.

Finding: clean Chrome 5/5 (works); plain Chrome breaks at varying post-credential points. Conclusion: the historic comment was wrong; the "race" was
the breach modal swallowing the click. Finding landed in the gap inventory (resolved-artifact section) and in `Sidebar.logout_via_sidebar`'s
docstring. Probe deleted.
