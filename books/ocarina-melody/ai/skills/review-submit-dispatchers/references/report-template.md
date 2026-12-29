# Report

Use this exact template:

````markdown
# Submit-dispatcher audit — <target>

## High — canonical commit hardcoded to one path

- <pom>:<method>:<line> — currently drives only `<path>`. Misses: `<other paths>`.

  Current:

  ```python
  <method body>
  ```

Proposed dispatcher:

```python
<the dispatcher dict + public method>
```

Why it matters: <one or two sentences — what regression a missing path would hide>

## Maybe — borderline commit

- <same shape; explicitly note the trade-off>

## Summary

- High: N | Maybe: N
- Verdict: <add dispatchers to N methods | nothing to change | …>
````

Print the report; do not write it to a file unless the user asks. Also update the test-strategy doc §4's dispatcher table when the user accepts a
change — but never as part of the audit; that's the follow-up edit.
