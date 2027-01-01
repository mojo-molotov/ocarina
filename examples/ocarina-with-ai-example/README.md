# ocarina-with-ai-example

A test suite for [CURA](https://katalon-demo-cura.herokuapp.com/), the demo site of a medical clinic. An AI wrote almost all of it:

|              | Claude Code | Human |
| ------------ | ----------- | ----- |
| Code         | 99%         | 1%    |
| Intelligence | 50%         | 50%   |

The code was the easy part. What to test, what to doubt and when to stop was decided together.

## What it found

Most suites for CURA log in, book an appointment and stop there. This one looked for trouble, and CURA has some:

- it accepts an appointment in the past;
- it books the same appointment twice;
- it lets a patient be in two distant clinics on the same day;
- the history isn't in date order.

**Those four tests are red, on purpose.** They stay red until CURA is fixed. In Chrome, two more are red: after logging out, the Back button shows the medical history again. Any other red is worth your time.

[IDENTIFIED_GAPS.md](IDENTIFIED_GAPS.md) has the evidence for each, down to the line of PHP.

## Run it

You need Python 3.14 and a browser with its driver. There is nothing to configure: the demo account is public.

```bash
python -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install . --group dev

python -u src/main.py --browser firefox --driver-path ./geckodriver --workers 3 --logger terminal+file
```

Each run prints its seed. `--seed` with that number, and the same other options, draws the same submit paths again.

The proofs go to `.reports/`: a Word document per test, and the results in JSON. `.reports/runs/` describes the whole run (attempts, warnings, screenshots). [`@ocarina/dashboard`](https://github.com/mojo-molotov/ocarina/tree/main/js/packages/dashboard) then turns it into a site, `.reports/dashboard/index.html`: install it once with `npm install` (Node.js 26). Without it, the run only says that there is no dashboard.

## What to read

- [CURA_FRD.md](CURA_FRD.md): what CURA does, and what it should do. No specification exists: the AI wrote this one from the site and its source. Read it as a hypothesis.
- [RISK_MATRIX.md](RISK_MATRIX.md): what would hurt a clinic most, and how hard each case is tested.
- [CURA_TEST_STRATEGY.md](CURA_TEST_STRATEGY.md): what is tested, and why in this order.
- [LAYOUT.md](LAYOUT.md): where everything is.
- [CLAUDE.md](CLAUDE.md): the rules the AI follows. They come from [The Melody of Ocarina](https://mojo-molotov.github.io/ocarina/melody/using-ocarina-with-ai.html).

## What the agent is kept from

Most of the rules in [CLAUDE.md](CLAUDE.md) are instructions: nothing makes an agent follow them. Claude Code also enforces a few, from [.claude/settings.json](.claude/settings.json): it refuses to run well-known attack tools or a single worker, and to read `.env` files.

These rules match the text of a command, so a script or a full path gets past them. They are a guardrail, not a wall: for a wall, [sandbox](https://code.claude.com/docs/en/sandboxing) the agent.

## License

MIT, Igor Casanova.

---

Built by [@mojo-molotov](https://github.com/mojo-molotov)  
Fueled by figatellu and Квас.
