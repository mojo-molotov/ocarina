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
- **The dashboard**: `@ocarina/dashboard` has its own version, which never follows Ocarina's. When you change the dashboard, run `python tooling/release.py bump-dashboard 0.2.0` in the same pull request, and write what changed in its own `CHANGELOG.md`. It goes out alone (see [The dashboard alone](#the-dashboard-alone)), or with the next Ocarina if npm doesn't have that version yet. **A change of the dashboard is never a reason to release Ocarina.**

Each README has one link to what is new, which these commands replace. The rest goes in the changelogs: PyPI and npm show the READMEs, which must not grow with the versions. The `Release` workflow refuses a README that names a version anywhere else.

`python tooling/release.py check` says what is missing, a dashboard that changed without a new version included. It also wants one line for each book in the changelog: what changed in it, or why nothing had to.

### Before a release

`bash tooling/check-alerts.sh` lists the open Dependabot alerts, and the updates that Dependabot could not make: those open no pull request, so nobody hears of them. It also runs `pnpm audit` and `npm audit`, which show flaws that Dependabot dismisses by itself. For each one:

- **A fix exists, and Dependabot failed.** Read its log, then make the update by hand. When several packages bring the flawed one, `pnpm update <package> --lockfile-only -r` can leave one of them behind: run it again until `pnpm why <package>` shows a single version. Not `pnpm dedupe`, which moves other packages too. Then run the checks and the build of that folder.
- **The fix is out of range of the package that brings it.** Never add an override (`overrides`, `resolutions`): it forces on a package a version that its authors never tested, and it stays there, forgotten. Update that package, wait for its next version, or replace it when nobody maintains it any more.
- **No fix exists.** Look for the flawed function in our code, and write in the alert whether we use it.
- **It can wait for the next release** when only our own tools use the package. It cannot when a published package or site brings it to its users.

### The release

To release, run the `Release` workflow by hand, on `main`:

1. `rehearse` packs and checks everything, on Ubuntu and Windows, and publishes nothing.
2. `release`, with a version, pushes a branch. Open its pull request, write what changed in each book, and merge it.
3. `release`, without a version, publishes: npm, PyPI, the tag, the GitHub release and the books. Then it reads everything back.

The third step stops and waits for you. On the page of the run, "Review deployments", then "Approve and deploy", lets it go on. When the dashboard has a new version, this is the order:

1. **`npm`, on GitHub.** The dashboard is then staged: nobody can install it, and you can still reject it.
2. **Look at npm before you go on.** On npmjs.com, open the Staged Packages tab of your account. npm validates the package, which can take a few minutes: refresh the page until "Approve" can be clicked. Check the name and the version, but do not approve yet.
3. **`pypi`, on GitHub.** Ocarina is public at once, and its version can never be used again.
4. **"Approve", on npm**, with your second factor. The tag and the books wait for it, up to an hour. After that, approve it, then use "Re-run failed jobs".

When the dashboard has no new version, only `pypi` is asked.

To give up before `pypi`, reject the deployment on GitHub and the staged version on npm: npm refuses to stage the same version twice.

npm accepts the workflow through a [trusted publisher](https://docs.npmjs.com/trusted-publishers), in the settings of `@ocarina/dashboard`: GitHub Actions, `mojo-molotov`, `ocarina`, `release.yml`, environment `npm`. It can stay there between two releases, as long as "Allow npm publish" is unticked: the workflow can then only stage. The package keeps "Require two-factor authentication and disallow tokens". If you ever add it again, do it just before a release: a new one expires after 2 days without a publication.

npm can take a few minutes to serve a new version to everyone.

If a release stops halfway, use GitHub's "Re-run failed jobs" on that same run: it goes on with the very files that were checked, and skips what PyPI and npm already have.

### The dashboard alone

When only the dashboard changed, Ocarina keeps its version. Merge the pull request that holds its new version, then run the `Release` workflow on `main` with `dashboard`, and leave the version empty:

1. It packs the dashboard and checks it, on Ubuntu and Windows, then stops. **`npm`, on GitHub**: "Review deployments", then "Approve and deploy". The dashboard is staged.
2. **"Approve", on npm**, with your second factor, as in a release.
3. It writes the tag `dashboard-0.3.3` and its GitHub release, then installs the dashboard from npm.

PyPI and the books do not move. The examples and the Symphony name the new dashboard in the pull request that changes it; the Symphony on the site shows it from the next Ocarina on. What changed goes in the dashboard's own changelog, and the next Ocarina says which dashboard its examples use.

To give up, reject the deployment, or the staged version on npm.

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
