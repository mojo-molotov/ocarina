# Hand-off to the user's shell — commands per shell

Ask which shell the user has open, then give **only** the matching block. The user reads each command before running it, in their own terminal, from
the suite's root.

## Check, then repair the Playwright browsers

**Bash, Zsh, WSL:**

```bash
source .venv/bin/activate
which python
playwright install --dry-run   # changes nothing: lists each browser and its "Install location"
playwright install
```

**Git Bash on Windows:** the same, but the venv is activated with `source .venv/Scripts/activate`.

**Windows PowerShell:**

```powershell
.\.venv\Scripts\Activate.ps1
Get-Command python
$env:PYTHONIOENCODING = "utf-8"
$env:PYTHONUTF8 = "1"
playwright install --dry-run   # changes nothing: lists each browser and its "Install location"
playwright install
```

**Command Prompt (`cmd`):**

```bat
.venv\Scripts\activate.bat
where python
playwright install --dry-run
playwright install
```

If PowerShell refuses to run `Activate.ps1`, use `cmd` instead. Do not ask the user to lower their execution policy.

## What to ask the user to paste back

- The path of `python`: it must be inside `.venv`.
- Every `Downloading <browser> <version>` line, or the fact that there was none.
- The full error, if there is one.

## When `playwright install` prints nothing

It exited `0`, but it repaired nothing: Playwright skips any browser whose folder holds an `INSTALLATION_COMPLETE` marker, even when other files in it
are damaged.

1. Find the "Install location" of the broken browser in the `--dry-run` output.
2. Ask the user to delete **that one folder** (`firefox-<revision>`, for example), after reading the path. Other projects on the machine may share it;
   they download it again when they need it.
3. Run the full `playwright install` again, and check that a `Downloading` line names that browser.
