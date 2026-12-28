# Inventory the SUT-side constraints

Walk the FRD, the SUT's public docs (per `assess-ecosystem`), and the existing gap inventory for clues:

```bash
grep -rn -i "limit\|cap\|max\|quota\|rate\|throttle\|concurrent\|session\|otp" .
gh api repos/<sut-org>/<sut-repo>/contents/<relevant php> --jq '.content' | base64 -d
```

For each constraint candidate, capture: **what bound, where it's enforced, where it's documented (if anywhere), whether the project's current
parallelism load has approached it**.
