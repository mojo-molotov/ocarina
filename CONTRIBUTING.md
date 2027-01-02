# Working on Ocarina

| Folder                   | What it is                                                           |
| ------------------------ | -------------------------------------------------------------------- |
| `src/`, `tests/`         | The Python package. Nothing else here goes into it.                  |
| `js/`                    | The npm packages: the dashboard                                      |
| `examples/`              | Three complete projects, to copy from                                |
| `books/ocarina-melody`   | The book that teaches Ocarina, and the skills for AI agents          |
| `books/ocarina-symphony` | The book that explains it                                            |
| `demos/`                 | Frozen test runs, shown by the dashboard. See `demos/build.mjs`      |
| `tooling/`               | The scripts of this repository                                       |

`igoristan`, the site that two examples test, and `tests-workers`, which gives them one-time codes, have their own repositories.

## The examples follow Ocarina

People and AI agents copy them, so they always work with the version they come with. Each push that touches Ocarina or an example copies each example out of the repository, installs it with this Ocarina and checks it. To do the same:

```bash
bash tooling/check-example.sh ocarina-example .
```

This opens no browser. For the real tests, on the live sites, run the `Examples` workflow by hand and tick the box.

When you change what a user of Ocarina writes:

1. change the three examples in the same pull request;
2. change the pages of The Melody of Ocarina that show it;
3. write it in `CHANGELOG.md`, under the number of the next version, such as `## 1.2.6`, above the last one. The release adds the date. Never a heading without a number.

## Two versions

- **Ocarina**: the Python package and the examples. The `Release` workflow writes it with `python tooling/release.py bump 1.2.0`, and each example then asks for exactly that Ocarina. The pages of the Symphony that name the current version follow too.
- **The dashboard**: `@ocarina/dashboard` has its own version, which never follows Ocarina's. When you change the dashboard, run `python tooling/release.py bump-dashboard 0.2.0` in the same pull request, and write what changed in its own `CHANGELOG.md`. The next run of `Release` publishes it, with or without a new Ocarina. **A change of the dashboard is never a reason to release Ocarina.**

Each README has one link to what is new, which these commands replace. The rest goes in the changelogs: PyPI and npm show the READMEs, which must not grow with the versions. The `Release` workflow refuses a README that names a version anywhere else.

`python tooling/release.py check` says what is missing before a new Ocarina, and `check-dashboard` before a new dashboard alone. Both see a dashboard that changed without a new version. `check` also wants one line for each book in the changelog: what changed in it, or why nothing had to.

### Before a release

`bash tooling/check-alerts.sh` lists the open Dependabot alerts, and the updates that Dependabot could not make: those open no pull request, so nobody hears of them. It also runs `pnpm audit` and `npm audit`, which show flaws that Dependabot dismisses by itself. For each one:

- **A fix exists, and Dependabot failed.** Read its log, then make the update by hand. When several packages bring the flawed one, `pnpm update <package> --lockfile-only -r` can leave one of them behind: run it again until `pnpm why <package>` shows a single version. Not `pnpm dedupe`, which moves other packages too. Then run the checks and the build of that folder.
- **The fix is out of range of the package that brings it.** Never add an override (`overrides`, `resolutions`): it forces on a package a version that its authors never tested, and it stays there, forgotten. Update that package, wait for its next version, or replace it when nobody maintains it any more.
- **No fix exists.** Look for the flawed function in our code, and write in the alert whether we use it.
- **It can wait for the next release** when only our own tools use the package. It cannot when a published package or site brings it to its users.

### The release

**Only the dashboard changed:**

1. In its pull request, run `python tooling/release.py bump-dashboard 0.3.4`, write what changed in `js/packages/dashboard/CHANGELOG.md`, then merge.
2. On GitHub: Actions, `Release`, "Run workflow", on `main`. Choose `release` and **leave the version empty**.
3. Approve `npm` on GitHub, then the package on npmjs.com.

**Ocarina changed:**

1. Write what changed in `CHANGELOG.md`, under its next version, and merge.
2. Run `Release` on `main` with `release` and **that version**, such as `1.2.7`. It pushes a branch: open its pull request, and merge it.
3. Run `Release` again with `release`, and **leave the version empty**. Approve `pypi` on GitHub. If the dashboard is new too, it goes out in the same run.

The version field is only for the next Ocarina, never for the dashboard.

#### How it works

Run the `Release` workflow by hand, on `main`. **You never choose what goes out: it finds what is new.** The dashboard is new when npm doesn't have its version, Ocarina when its version has no tag. Each goes out without the other.

- `rehearse` packs and checks what is new, on Ubuntu and Windows, and publishes nothing.
- `release`, without a version, also publishes it, then reads it back. When nothing is new, it says so and stops.
- `release`, with a version, prepares the next Ocarina: it pushes a branch. Open its pull request, write what changed in each book, and merge it. Then run `release` without a version.

A new dashboard needs no such branch: its version is already in the pull request that changed it.

**It stops and waits for you.** On the page of the run, "Review deployments", then "Approve and deploy", lets it go on:

| What is new   | You approve                                              | It writes                                                      |
| ------------- | -------------------------------------------------------- | -------------------------------------------------------------- |
| The dashboard | `npm` on GitHub, then "Approve" on npm                   | npm, the tag `@ocarina/dashboard@0.3.4` and its GitHub release |
| Ocarina       | `pypi` on GitHub                                         | PyPI, the tag `1.2.7`, its GitHub release and the books        |
| Both          | `npm` on GitHub, `pypi` on GitHub, then "Approve" on npm | All of it                                                      |

- **`npm`, on GitHub**, stages the dashboard: nobody can install it, and you can still reject it.
- **"Approve", on npm**: on npmjs.com, open the Staged Packages tab of your account. npm validates the package, which can take a few minutes: refresh the page until "Approve" can be clicked. Check the name and the version. When Ocarina is new too, wait for `pypi` first. Then approve, with your second factor. The run waits for it, up to an hour. After that, approve it, then use "Re-run failed jobs".
- **`pypi`, on GitHub**: Ocarina is public at once, and its version can never be used again.

To give up before `pypi`, reject the deployment on GitHub and the staged version on npm: npm refuses to stage the same version twice.

The examples and the Symphony name the new dashboard in the pull request that changes it. The Symphony on the site shows it from the next Ocarina on. What changed goes in the dashboard's own changelog.

npm accepts the workflow through a [trusted publisher](https://docs.npmjs.com/trusted-publishers), in the settings of `@ocarina/dashboard`: GitHub Actions, `mojo-molotov`, `ocarina`, `release.yml`, environment `npm`. It can stay there between two releases, as long as "Allow npm publish" is unticked: the workflow can then only stage. The package keeps "Require two-factor authentication and disallow tokens". If you ever add it again, do it just before a release: a new one expires after 2 days without a publication.

npm and PyPI can take a few minutes to serve a new version to everyone, and the tarball after its metadata. So the checks after a publication try again before they fail:

- **Install from npm and from PyPI** (`tooling/check-dashboard.sh`, `tooling/check-example.sh`, through `tooling/retry.sh`): 10 tries, 30 s apart, so 5 minutes. `RETRY_TRIES` and `RETRY_PAUSE_S` change that. The install of a local file or wheel, before a release, is never tried again. Each try reads the registry anew: `--prefer-online` for npm, `--no-cache-dir` for pip, which keeps its index for 10 minutes.
- **Reading the release back** (`tooling/published.py`): 10 tries, 60 s apart.

A job that still fails after that is a real problem, or a registry that is very late. Look at the page of the package on npmjs.com or PyPI, then use "Re-run failed jobs": it only reads again, and publishes nothing.

If a release stops halfway, use GitHub's "Re-run failed jobs" on that same run: it goes on with the very files that were checked, and skips what PyPI and npm already have.

**Do not merge changes under `.github/workflows/` while a `Release` run is in progress** (for example, while waiting on npm approval). GitHub refuses to create a release targeting a commit whose workflow files differ from `main` unless the token holds `workflows: write`, which `GITHUB_TOKEN` cannot (`HTTP 403: Resource not accessible by integration`), even on re-run. Other commits to `main` are safe. The `Release guard` workflow warns on pull requests that touch `.github/workflows/**` (at PR check time, not at merge time). If a release still fails after npm or PyPI is already published, finish it from the run's commit and `packages` artifact (the failed job summary prints the exact commands):

```sh
git switch --detach <run-sha>
gh run download <run-id> -n packages -D dist
python tooling/published.py dashboard dist              # or <version> for Ocarina
python tooling/release.py notes-dashboard > notes.md    # or `notes` for Ocarina
gh release create "@ocarina/dashboard@<version>" dist/npm/* \
  --target <run-sha> --title "@ocarina/dashboard@<version>" \
  --notes-file notes.md --latest=false
bash tooling/check-dashboard.sh "@ocarina/dashboard@<version>"
# For Ocarina, also run: gh workflow run pages.yml && bash tooling/check-example.sh ocarina-example
```

### A bad release

**Never delete a version**: it breaks the projects that ask for it, and its number can never be used again. Withdraw it, then release a fix. The tag and the GitHub release stay: write a warning at the top of the release, with the version to use instead.

**Ocarina, on PyPI**: [yank it](https://docs.pypi.org/project-management/yanking/). On the page that manages the project, "Options" next to the release, then "Yank", with the reason. `pip install ocarina` then takes the version before. Whoever asks for exactly this one still gets it, with a warning: our examples do, until the next release.

**The dashboard, on npm**: put `latest` back on the last good version, then [deprecate](https://docs.npmjs.com/deprecating-and-undeprecating-packages-or-package-versions) the bad one. npm asks for your second factor.

```sh
npm dist-tag add @ocarina/dashboard@0.2.1 latest
npm deprecate @ocarina/dashboard@0.3.0 "Broken: use 0.2.1"
```

**The books**: they stay those of the last release. To correct a page before the next one, see "The site" below.

**Then the fix**, as any other release. A new version of the dashboard takes `latest` again by itself.

## The `allure-history` branch

The CI writes the history of the test reports there. **Never open a pull request from it or to it**: it holds no code, so there is nothing to merge, and the repository deletes the branch of a pull request once it is merged. The history would go with it. GitHub refuses such a pull request today, because the branch shares no history with `main`: do not work around that.

## The GitHub Actions

Every action is pinned by its commit, with its version beside it: `owner/name@<40 characters> # v1.2.3`. A tag can be moved to other code, a commit can't. Dependabot updates both.

Only a few are allowed. To add one, allow it in the settings of the repository (Actions, General), then in `tests/test_github_actions.py`, which checks both rules.

## The site

`mojo-molotov.github.io/ocarina` holds the two books and the test report. The books are those of the last release, and their links to the code lead to that release. To fix a page sooner, run the `Pages` workflow by hand and choose `main`.
