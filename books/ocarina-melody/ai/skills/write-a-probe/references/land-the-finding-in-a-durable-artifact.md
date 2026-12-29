# Land the finding in a durable artifact

The probe is the _instrument_; the **finding** must live somewhere readers will see later:

| Where the finding goes                          | When                                                                                             |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| A scenario file's docstring / call-site comment | The finding shapes a test's assertion or POM behaviour. Cite path / function / observation.      |
| The gap inventory                               | The finding is a SUT defect, browser-behaviour finding, or test-env artifact.                    |
| The FRD's known-bugs section                    | The finding is user-facing.                                                                      |
| `CLAUDE.md` rule body                           | The finding generalises into a project-wide discipline (rare).                                   |
| A POM call-site comment                         | The finding is a localised "why this code does X" justification. Cite the probe's date + output. |

The finding must include a **source citation** — the source file/line, the rendered selector, the empirical count. Without it, the next reader can't
re-verify in seconds and the finding becomes a stale claim — exactly what `CLAUDE.md` → "Verify SUT behaviour" warns about.
