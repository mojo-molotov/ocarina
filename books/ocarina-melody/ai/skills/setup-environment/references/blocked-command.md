# When a command stays blocked — hand off to the user's shell

1. **Stop and say you are blocked.** Say what failed, quote the exact stdout / stderr, and list the competing hypotheses (partial download, wrong venv
   or `PATH`, OS restriction). Do not present an OS policy as the cause until it is verified.
2. **Ask which shell the user has open**: Bash, Zsh, PowerShell, Command Prompt (`cmd`), Git Bash or WSL. Never assume it from the OS.
3. **Hand over a few commands for that shell.** The user reviews each one and runs it in their own terminal, whose `PATH`, venv and permissions often
   differ from the agent's. Say which output lines to look for and paste back, so you can check that the command really did something.
4. **Never ask to weaken the OS's security** (Defender exclusions, SmartScreen, Gatekeeper, execution policy) while an installation or `PATH` fault is
   still possible: a clean install and launch from the user's own shell comes first.

**Repairing a Playwright browser: run the full `playwright install` from the activated venv, never `playwright install --force <browser>`.** On a
Windows machine, the forced form exited `0` after refreshing only the small `winldd` helper: Firefox stayed broken, and "reinstalling changed nothing"
was read as an OS block. Read the output, whatever the exit code: a `Downloading <browser> <version>` line must name the broken browser. If nothing
was downloaded, nothing was repaired.

The commands for each shell, and what to do when nothing is downloaded, are in `references/user-shell-hand-off.md`.
