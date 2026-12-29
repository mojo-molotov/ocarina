# Enumerate the load-bearing assumptions

For the example: the assertion rests on at least four assumptions about the SUT's behaviour:

1. After a fresh login, navigating to `/history` lands you on a page (no redirect).
2. That page contains a `#history` landmark element.
3. The page displays specific text indicating empty state (what text exactly?).
4. The page displays a button (with what label? what `href`?).

Each one is a _claim about the SUT_. None of them is OK to write into an assertion until verified.
