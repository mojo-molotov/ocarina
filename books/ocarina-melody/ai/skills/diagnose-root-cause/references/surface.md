# Surface — the RCA report

```markdown
# Root-cause analysis — <test name> (<date>)

## Failure surface

Test / step / exception / browser / since-when — per Step 1.

## Hypotheses considered

- <prior diagnosis> — **refuted** by <probe 5/5 | source read | ladder result>.
- <hypothesis> — **confirmed**.

## Causal chain

<the Mermaid flowchart>

## Root cause

<one or two sentences, with the empirical evidence: probe count, source file/line, the ladder boundary>.

## Bucket

<one of the five> → <where the finding lands>.

## Recommended motion

<file the gap | fix the test on both browsers | repair the environment | hand off to diagnose-flake-root-cause>.
```
