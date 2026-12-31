// Allure Report 3 configuration, read by `allure generate` (`make generate-allure`, and CI's allure-history action).
//
// A plain object, not `defineConfig` from "allure": the CLI loads this file, and a global install of "allure" is not
// always resolvable from here. It imports nothing but Node's own modules.
//
// - `environments`: one per system and Python version, from the `os` and `python` labels that `tests/conftest.py` puts
//   on every result. They are read from the results themselves: a new Python in the CI's matrix needs no change here,
//   and the menu never offers an environment without results.
// - `variables`: the run the report comes from (commit, branch, trigger, its page).
// - `historyPath`: one JSONL file, appended on every generation. CI keeps it on the `allure-history` branch.
// - `historyLimit`: the number of runs kept in it.
// - `charts`: giving them replaces Allure's defaults, so they are all listed.
// - `categories`: failures sorted by kind, the way they are read.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { env } from "node:process";

const RESULTS = env.ALLURE_RESULTS ?? "allure-results";
const SYSTEMS = { Linux: "Linux", Windows: "Windows", Darwin: "macOS" };

const valueOf = (labels, name) => labels?.find((label) => label.name === name)?.value;

/** The "system|python" pairs found in the results, sorted. */
const machines = () => {
  if (!existsSync(RESULTS)) return [];
  const found = new Set();
  for (const file of readdirSync(RESULTS)) {
    if (!file.endsWith("-result.json")) continue;
    const { labels } = JSON.parse(readFileSync(join(RESULTS, file), "utf8"));
    const os = valueOf(labels, "os");
    const python = valueOf(labels, "python");
    if (os && python) found.add(`${os}|${python}`);
  }
  return [...found].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
};

const environments = Object.fromEntries(
  machines().map((machine) => {
    const [os, python] = machine.split("|");
    return [
      `${os}-python-${python}`.toLowerCase().replaceAll(".", "-"),
      {
        name: `${SYSTEMS[os] ?? os} · Python ${python}`,
        matcher: ({ labels }) => valueOf(labels, "os") === os && valueOf(labels, "python") === python,
      },
    ];
  }),
);

const variables = env.GITHUB_RUN_ID
  ? {
      Commit: (env.GITHUB_SHA ?? "").slice(0, 7),
      Branch: env.GITHUB_REF_NAME ?? "",
      Trigger: env.GITHUB_EVENT_NAME ?? "",
      Workflow: env.GITHUB_WORKFLOW ?? "",
      Run: `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`,
    }
  : { Run: "local" };

export default {
  name: "Ocarina",
  output: "allure-report",
  historyPath: "./history.jsonl",
  historyLimit: 20,
  environments,
  variables,
  plugins: {
    awesome: {
      options: {
        reportName: "Ocarina",
        charts: [
          { type: "currentStatus", title: "Current status" },
          { type: "statusDynamics", title: "Status dynamics" },
          { type: "problemsDistribution", by: "environment", title: "Problems by environment" },
          { type: "statusTransitions", title: "Status transitions" },
          { type: "testBaseGrowthDynamics", title: "Growth of the test base" },
          { type: "successRateDistribution", title: "Success rate" },
          { type: "durations", title: "Durations", groupBy: "none" },
          { type: "durationDynamics", title: "Durations over time" },
          { type: "statusAgePyramid", title: "Status age pyramid" },
        ],
      },
    },
  },
  categories: {
    rules: [
      { name: "Test defects", matchers: { statuses: ["broken"] } },
      { name: "Invariant violations", matchers: { statuses: ["failed"], message: /.*InvariantViolationError.*/ } },
      { name: "Assertion errors", matchers: { statuses: ["failed"], message: /.*AssertionError.*/ } },
      { name: "Skipped", matchers: { statuses: ["skipped"] } },
    ],
  },
};
