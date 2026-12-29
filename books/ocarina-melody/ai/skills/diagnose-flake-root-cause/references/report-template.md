# Surface — the flake-RCA report

```markdown
# Flake root-cause analysis — <test name> (<date>)

## Failure rate

Baseline: <k/N> isolated, <k/N> under <workers>. <N> runs total.

## Signature

The red correlates with: <covariate>. Flat against: <covariates ruled out>.

## Experiments run

- `analyse-<x>` → <what it showed>.

## Confirmation

Rate with the trigger condition: <k/N>. Rate without it: <k/N>.

## Causal chain

<the Mermaid flowchart, rooted at the trigger condition>

## Root cause

<one or two sentences, stated with the rates — never with a single run>.

## Bucket(s)

<one or two of the five> → <where the finding lands>.

## Recommended motion

<fix the isolation | the right wait condition | reclassify the error | file the environment gap | introduce-pom-retries two-test split>.
```
