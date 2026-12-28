# Examples

### Good `match` candidate (would surface as **High**)

```python
# current
if platform.system() == "Windows":
    return _create_win_store()
elif platform.system() == "Darwin":
    return _create_macos_store()
elif platform.system() == "Linux":
    return _create_linux_store()
else:
    raise RuntimeError(f"Unsupported platform: {platform.system()}")
```

Same expression evaluated multiple times; three literal-string branches; closed domain. The `match` rewrite reads better and evaluates the expression
once:

```python
match platform.system():
    case "Windows":
        return _create_win_store()
    case "Darwin":
        return _create_macos_store()
    case "Linux":
        return _create_linux_store()
    case other:
        msg = f"Unsupported platform: {other}"
        raise RuntimeError(msg)
```

### `isinstance` chain (would surface as **High**)

```python
# current
if isinstance(result, Success):
    handle_success(result.value)
elif isinstance(result, Failure):
    handle_failure(result.error)
elif isinstance(result, Pending):
    handle_pending(result.eta)
```

Type-based dispatch is the canonical `match` case:

```python
match result:
    case Success(value=v):
        handle_success(v)
    case Failure(error=e):
        handle_failure(e)
    case Pending(eta=t):
        handle_pending(t)
```

### NOT a candidate (must **not** surface)

```python
# keep this as is
if cb.is_selected():
    return self
elif cb.is_enabled():
    cb.click()
    return self
else:
    raise RuntimeError("checkbox disabled")
```

Different methods per branch; not a single expression dispatched on. A `match` rewrite would force an artificial discriminator and obscure the intent.

### Borderline (would surface as **Maybe**, with the trade-off called out)

```python
if browser == "chrome":
    options = ChromeOptions(); ...
elif browser == "firefox":
    options = FirefoxOptions(); ...
```

Only two branches — `if/else` is fine. Surface only if a third meaningful branch lands (`edge`/`safari`) and tips it into `match` territory.
