---
title: "10.02 — ocarina workflows (framework)"
description: "The eight CI workflows of the ocarina repository: testing the framework, the examples and the books, then publishing a version without forgetting anything."
weight: 2
date: 2026-05-20
series: ["ci-cd"]
series_order: 2
---

# 10.02&nbsp;—&nbsp;`ocarina` workflows (framework)

> Eight workflows in a single repository, which holds the framework, the dashboard, the three examples and the two books.

Testing everything on every commit would take ages, for nothing: fixing a typo in a book can't break the framework. So each workflow only looks at what concerns it.

| Workflow                                                                                                                               | When                                          | What it does                                                                                           |
| -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| [`branch_ci.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/branch_ci.yml)                                   | Push to `feature/**` and `fix/**`             | Style, tests and coverage, on Ubuntu                                                                   |
| [`main_ci.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/main_ci.yml)                                       | Push and pull request to `main`               | The same tests, on Ubuntu and Windows, with two versions of Python                                     |
| [`js_ci.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/js_ci.yml)                                           | When `js/` changes                            | Format and tests of the dashboard                                                                      |
| [`examples.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/examples.yml)                                     | When Ocarina or an example changes            | Checks that the three examples work with this Ocarina                                                  |
| [`books.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/books.yml)                                           | When `books/` changes                         | Checks and builds the two books (see [`06-ocarina-melody-workflow.md`](06-ocarina-melody-workflow.md)) |
| [`pages.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/pages.yml)                                           | Called by `main_ci` and `release`, or by hand | Publishes the site (see [`06-ocarina-melody-workflow.md`](06-ocarina-melody-workflow.md))              |
| [`release.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/release.yml)                                       | By hand                                       | Prepares a version, then publishes it                                                                  |
| [`unstable_python_full_build.yml`](https://github.com/mojo-molotov/ocarina/blob/main/.github/workflows/unstable_python_full_build.yml) | The 1st of the month                          | The tests on the next version of Python                                                                |

## `main_ci.yml`: before anything enters `main`

### Which versions of Python?

```yaml
setup:
  runs-on: ubuntu-latest
  outputs:
    python_matrix: ${{ steps.versions.outputs.python_matrix }}
    python_unstable: ${{ steps.versions.outputs.python_unstable }}
  steps:
    - id: versions
      env:
        PYTHON_VERSIONS_INPUT: ${{ github.event.inputs.python_versions }}
      run: |
        echo "python_unstable=3.16-dev" >> $GITHUB_OUTPUT
        if [[ "$PYTHON_VERSIONS_INPUT" == *unstable* ]]; then
          echo 'python_matrix=["3.14","3.15","3.16-dev"]' >> $GITHUB_OUTPUT
        else
          echo 'python_matrix=["3.14","3.15"]' >> $GITHUB_OUTPUT
        fi

test:
  name: Python ${{ matrix.python-version }} on ${{ matrix.os }}
  needs: setup
  continue-on-error: ${{ matrix.python-version == needs.setup.outputs.python_unstable }}
  strategy:
    fail-fast: false
    matrix:
      os: [ubuntu-latest, windows-latest]
      python-version: ${{ fromJSON(needs.setup.outputs.python_matrix) }}
```

A first job, `setup`, picks the versions, and the next ones use them. So when a new Python comes out, there is only one place to change.

- **Python 3.14 and 3.15** are tested every time, on Ubuntu and Windows. That makes four jobs.
- **Python 3.16**, still in the making, joins them when you run the workflow by hand and ask for it. If it fails, `continue-on-error` keeps it from blocking the rest.

With `fail-fast: false`, a job that fails doesn't stop the others. That's how you know whether the problem hits everyone, or only Windows.

### Installing

```yaml
- name: Install
  uses: ./.github/actions/install
  with:
    python-version: ${{ matrix.python-version }}
    only-binary: ${{ matrix.python-version == needs.setup.outputs.python_unstable }}
```

The three workflows that run the tests share this [action](https://github.com/mojo-molotov/ocarina/blob/main/.github/actions/install/action.yml). It installs the exact versions of `uv.lock` with [uv](https://docs.astral.sh/uv/). The downloaded packages are cached, not the `.venv`: uv makes it again in a few seconds, so it can't be stale.

For the version in the making, `only-binary` only accepts packages that are already compiled. Nobody is here to compile Rust in CI.

Then come `make check-coding-style` and `make test`, which runs the Cram Tests and pytest. `PYTHONUTF8=1` forces the UTF-8 encoding, which avoids surprises on Windows.

### The Allure report and the site

On `main`, every job uploads its results, even when tests fail. The `allure-history` job gathers them and adds them to the history (see [`../04-internal-tests/08-allure-history.md`](../04-internal-tests/08-allure-history.md)). None of this happens on pull requests, for two reasons: changes that may never be merged don't belong in the history, and this job is allowed to write to the repository, a right you don't hand to a stranger's code.

Once on `main`, all that's left is to publish:

```yaml
pages:
  name: Site
  needs: allure-history
  uses: ./.github/workflows/pages.yml
```

The report is at https://mojo-molotov.github.io/ocarina/allure-report/

## `branch_ci.yml`: a quick answer

On a working branch, you want to know fast whether you broke something. So this workflow sticks to Ubuntu and Python 3.14, and publishes nothing.

It also shows the test coverage in the run's summary, even when a test fails. No threshold is set: it's information, not a condition. The "complexity" column is hidden, because coverage.py doesn't compute it. It would always read 0, and make the code look miraculously simple.

## `examples.yml`: the examples follow Ocarina

People copy the examples to start a project. So an example that lags behind the framework would be the worst kind of documentation: code that looks official and doesn't work.

For each example, on Ubuntu and Windows, the workflow does what a newcomer would do. It copies it out of the repository, installs it with the Ocarina of the commit, then checks it: mypy, ruff, the pre-commit hooks, and `main.py --help`, which is enough to load every import. The same command works on your machine:

```bash
bash tooling/check-example.sh ocarina-example .
```

No browser is opened. The real tests visit live sites, and a site that is down must not block a pull request. So you run those by hand, by ticking the `browsers` box.

## `js_ci.yml`: the dashboard

The dashboard, in `js/`, is an npm package. Its format, its code and its tests are checked with Node.js 26, on Ubuntu and Windows. `oxlint` reads the code: it finds, for example, a check that nobody waits for, and that would pass without having run. `npm ci --ignore-scripts` installs the dependencies without running their install scripts, a favorite way in for Supply Chain Attacks.

## `release.yml`: publishing without forgetting anything

The Python package and the examples share one version. The dashboard has its own, which only changes when the dashboard does. By hand, you would have to update each number in the right place, publish to PyPI and to npm, set a tag, then put the books online. Forgetting one of them is all it takes.

The workflow handles it, but **it never starts on its own**. You run it by hand, on `main`, up to three times:

1. **`rehearse`** packs and checks everything, and publishes nothing. It's the dress rehearsal.
2. **`release`, with a version number**, writes that number in Ocarina, in the examples and in the pages of this book that name the current version, then pushes a branch. A person opens the pull request, writes what changed and merges it.
3. **`release`, without a number**, publishes.

The dashboard only goes to npm if its version isn't there yet. Otherwise, the npm steps are skipped. If it changed and its version didn't, nothing is published.

npm comes first, because a version can still be rejected there. PyPI cannot be undone. Before each of them, the run stops until a person **approves on GitHub**.

On npm, the workflow only **stages** the new version: nobody can install it yet. A person approves it on npm, with two-factor authentication, and the release waits for that before it sets the tag. A hijacked workflow could not publish to npm on its own.

```
  plan ─► pack ─┬─► verify         ─┐
                ├─► verify-npm     ─┼─► npm ─► pypi ─► npm-approved ─► tag ─► pages ─► published ─► installed
                └─► verify-books   ─┘
```

The files are built only once, by `pack`. Those very files are checked, then published: the three examples are installed with them, on Ubuntu and Windows, and the books are built again. Nothing leaves until everything passes.

The tools that build them come from `uv.lock`, each with its exact version and its hash: a new version of one of them, hijacked or just broken, can't slip into a release.

Once everything is online, two jobs check it from the outside. `published` compares what PyPI and npm serve with the files that were checked. `installed` does what a user does: it installs an example and the dashboard from there, and tries them.

If a release stops halfway, re-run the failed jobs of the same run. It goes on with the same files, and skips what PyPI and npm already have.

As for security, there is **no password to steal**. The job proves its identity to PyPI and npm with a token that is only good for this run (`id-token: write`). So no key is stored in GitHub, and none lies around on a machine.

## Once a month, the next version of Python

`unstable_python_full_build.yml` starts on the first of each month, at 3 a.m. UTC. The tests then run on Python 3.16, still in the making. Problems show up months before the release, rather than on the day.

This workflow stands apart, and blocks nobody: a version in the making can break for reasons that have nothing to do with Ocarina. Once a month is enough. More often would mostly burn CI time.

It publishes no report: the site shows the tests on the stable versions of Python. The result is in the log of the run.
