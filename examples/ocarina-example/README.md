# ocarina-example

A complete test suite written with [Ocarina](https://github.com/mojo-molotov/ocarina) and Selenium, to read and to copy from.

It tests [Igoristan](https://mojo-molotov.github.io/igoristan), a demo site that misbehaves on purpose: random errors, loaders that hang, a form that refuses one submission in six. A good suite has to tell those apart from real bugs, and this one shows how.

## Run it

You need Python 3.14, Firefox with its `geckodriver`, and Redis, which keeps the parallel workers from asking for the same one-time code.

> These examples follow the Ocarina of this repository, ahead of the last version on PyPI. Until the next one is out, once the environment below is installed and active, also run `pip install --force-reinstall --no-deps "ocarina @ git+https://github.com/mojo-molotov/ocarina"`. With 1.1.14 from PyPI, the tests stop at startup.

```bash
docker run -d -p 6379:6379 redis:8

make install
source .venv/bin/activate      # Windows: .venv\Scripts\activate
cp .env.example .env           # then fill it in

python -u src/main.py --browser firefox --driver-path ./geckodriver --workers 3
```

Add `--not-headless` to watch it work.

`IGOR_API_KEY` opens the service that gives the one-time codes. To have your own, host [tests-workers](https://github.com/mojo-molotov/tests-workers) on Vercel. The tests that log in with a code need it, and so do the Corsicamon ones.

## What a run leaves

- `.reports/`: a Word document per test, and the results in JSON. `.reports/runs/` describes the whole run (attempts, warnings, screenshots). [`@ocarina/dashboard`](https://github.com/mojo-molotov/ocarina/tree/main/js/packages/dashboard) then turns it into a site, `.reports/dashboard/index.html`: install it once with `npm install` (Node.js 24), as soon as it is on npm. Without it, the run only says that there is no dashboard.
- `.screenshots/`: every step, and every failure. The API key is blacked out.
- `.ocarina_logs/`: the logs.

## Find your way

Start with `src/tests/cycles`, which lists everything that runs, and follow the imports down: campaigns, suites, scenarios. A scenario uses the pages of `src/pages`. What connects the project to Ocarina is in `src/lib/ext`.

The two workflows in `.github/workflows` are ready to copy: one checks the code on each push, the other runs the browsers when you ask.

## License

MIT, Igor Casanova.

---

Built by [@mojo-molotov](https://github.com/mojo-molotov)  
Fueled by figatellu and Квас.
