# Reconstruct the per-worker timeline

For each worker, across all replays, build the sequence:

```
worker 1, replay 1:
  T+0.00s  acquire_driver  enter
  T+0.42s  acquire_driver  exit          (clean)
  T+0.43s  login           enter         url=/login cookies=0
  T+2.18s  login           exit          url=/ cookies=1 (SESSION)
  T+2.20s  test_A          (starts)
  T+12.4s  test_A          (passed)
  T+12.4s  teardown        enter         url=/history cookies=1
  T+13.1s  teardown        exit          url=/ cookies=0
  T+13.1s  release         enter
  T+13.2s  release         exit          (clean)
  ...
  T+15.0s  acquire_driver  enter
  T+15.0s  acquire_driver  exit          (clean)
  T+15.1s  login           enter         url=/ cookies=0     <- previous teardown was clean
  T+17.5s  login           exit          url=/ cookies=1
  ...
```

For the skill's surfaced report, render that same timeline as a Mermaid `gantt` — long gaps and wedged workers read at a glance, and `crit` marks each
anomaly (it belongs in that Markdown deliverable only; never commit it into the repo):

```mermaid
gantt
    title Per-worker fixture timeline — replay 1
    dateFormat X
    axisFormat %Ss
    section Worker 1
    acquire driver           :w1a, 0, 1
    login                    :w1l, 2, 2
    test_A                   :w1t, 4, 10
    teardown                 :w1d, 14, 1
    release                  :w1r, 15, 1
    section Worker 2
    acquire driver           :w2a, 0, 1
    login — cookies=1 leaked :crit, w2l, 1, 3
    test_B fails 1st action  :crit, w2t, 4, 2
    section Worker 3
    acquire driver           :w3a, 0, 1
    release                  :w3r, 13, 1
    wedged — 8s gap          :crit, w3g, 14, 8
```

Then look for:

- **Long gaps** between teardown-exit and next acquire-enter — worker stalled.
- **Non-zero cookie count** at login-enter on a fresh acquisition — previous teardown leaked.
- **Wrong URL** at login-enter — previous teardown left the browser elsewhere (BFcache restore? Stuck on a half-redirected page?).
- **Missing exit** for any phase — the worker died mid-fixture; the next test is going to start on a corrupt driver.
- **Repeated enter without exit** — a phase entered, didn't finish, was retried, and the original is dangling.
