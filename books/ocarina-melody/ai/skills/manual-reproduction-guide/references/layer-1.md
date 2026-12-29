# Layer 1 — step-by-step reproduction

What every step needs:

- **What to do** — click, type, press, navigate. Use UI-visible labels (`"Make Appointment"`, `"Login"`, the hamburger icon `☰`), not internal IDs.
- **What to observe** — the URL bar, the page heading, the visible text, a button label. Specific enough that the user knows whether they've
  reproduced it or stumbled into something else.
- **The URL** at each navigation step — verbatim, including the fragment.

Standard template (mirror the shape used in §B-BROWSER-1's manual recipe):

```markdown
## Manual reproduction

1. **Open** `<browser>`, navigate to `<URL>`.
2. **Log in** — username `<DEMO_USERNAME from src/constants/credentials.py>`, password `<DEMO_PASSWORD>`. (Both public.)
   - You land on `<URL>`, the form's header reads `<…>`.
3. **Navigate** to `<URL>`. You see `<concrete observation: a heading, a list, an empty-state message>`.
4. **Click** `<button label>` / **press** `<key>` / **type** `<input>` into the `<field label>` field.
5. **Observe** — URL bar reads `<URL>`, the page heading is `<…>`, …
6. … (continue, one observable per line)
```

Always include the URL at the top of each navigation step — that's the one observation a screen-share can't accidentally mislead you about.

Demo credentials are intentionally exposed in `src/constants/credentials.py` (the SUT is a public demo). Cite the constants, don't hardcode the
values, so the guide stays in sync if those ever change.
