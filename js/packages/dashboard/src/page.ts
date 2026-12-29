/** One run as a page. It reads without JavaScript; `client/main.ts` adds the filters, the theme and the zoom. */

import { createHash } from 'node:crypto';
import { duration, html, type Html, plural, raw, seconds, utc } from './html.ts';
import {
  type Cause,
  hasCrash,
  type Manifest,
  summarize,
  type Status,
  type Summary,
  type TestCase,
  testsOf,
} from './manifest.ts';
import { STYLE } from './style.ts';
import { type ResolvedTheme, themeCss } from './theme.ts';

export interface RunEntry {
  run_id: string;
  started_at: string | null;
  duration_s: number | null;
  summary: Summary;
}

/** A test that was flaky in at least one of the kept runs. */
export interface FlakyEntry {
  campaign: string;
  suite: string;
  name: string;
  /** Runs where it was flaky, and runs where it ran. */
  flaky: number;
  runs: number;
}

export interface PageOptions {
  manifest: Manifest;
  theme: ResolvedTheme;
  /** Path to the site's root: `./` or `../../`. */
  root: string;
  /** The kept runs, latest first. */
  runs: readonly RunEntry[];
  flaky: readonly FlakyEntry[];
  script: string;
}

const STATUS: Record<Status, string> = { passed: 'Passed', failed: 'Failed', skipped: 'Skipped' };
const CAUSE: Record<Cause, string> = {
  infra_crash: 'Browser crash',
  app_or_test: 'Application or test',
};

export const testAnchor = (campaign: string, suite: string, test: string): string =>
  `t-${createHash('sha256')
    .update(JSON.stringify([campaign, suite, test]))
    .digest('hex')
    .slice(0, 10)}`;

/** The terminal's colors have no meaning here. */
// eslint-disable-next-line no-control-regex
const withoutAnsi = (text: string): string => text.replace(/\u001b\[[0-9;]*m/g, '');

/** How Ocarina's loggers start a line. A message goes on until the next one. */
const LOG_LINE = /^.*?(💥|🛑|⚠️|ℹ️|🐞|🧪|✅) {2}/u;
const LOUD: Record<string, string> = { '💥': 'error', '🛑': 'error', '⚠️': 'warning' };

/** The log, with its warnings and errors easy to find. */
function logLines(log: string): Html[] {
  let kind: string | undefined;
  return withoutAnsi(log)
    .split('\n')
    .map((line, i) => {
      const mark = LOG_LINE.exec(line)?.[1];
      if (mark !== undefined) kind = LOUD[mark];
      const start = i === 0 ? '' : '\n';
      return kind === undefined
        ? html`${start}${line}`
        : html`${start}<mark class="${kind}">${line}</mark>`;
    });
}

const badge = (kind: string, label: string): Html =>
  html`<span class="badge ${kind}">${label}</span>`;

const time = (iso: string): string => new Date(iso).toISOString().slice(11, 19);

interface Shot {
  path: string | null;
  label: string;
}

const shots = (list: readonly Shot[], name: string, root: string): Html | null =>
  list.length === 0
    ? null
    : html`<ul class="shots">
        ${list.map(
          ({ path, label }) =>
            html`<li>
              ${
                path === null
                  ? html`<span class="missing">Screenshot missing</span>`
                  : html`<a class="shot" href="${root}${path}" data-title="${name}: ${label}"
                      ><img src="${root}${path}" alt="${label}" loading="lazy" decoding="async"
                    /></a>`
              }<span class="caption">${label}</span>
            </li>`,
        )}
      </ul>`;

interface AttemptView {
  index: number | null;
  passed: boolean | null;
  cause: Cause | null;
  error: string | null;
  message: string | null;
  took: number | null;
  log: string | null;
}

/** The attempts followed by another one, then the last. */
function attemptsOf(test: TestCase): AttemptView[] {
  const retries = test.retries.map((retry) => ({
    index: retry.attempt,
    passed: false,
    cause: retry.cause,
    error: retry.error_type,
    message: retry.error_message,
    took: seconds(retry.started_at, retry.finished_at),
    log: retry.log_excerpt,
  }));
  if (test.started_at === null) return retries;
  return [
    ...retries,
    {
      index: (test.retries.at(-1)?.attempt ?? 0) + 1,
      passed: test.error_type === null,
      cause: test.cause,
      error: test.error_type,
      message: test.error_message,
      // The manifest gives the times of the whole test: known for one attempt only.
      took: test.retries.length === 0 ? test.duration_s : null,
      log: null,
    },
  ];
}

function attemptBlock(test: TestCase, attempt: AttemptView, last: boolean, root: string): Html {
  const mine = (item: { attempt: number | null }): boolean => item.attempt === attempt.index;
  const pictures = (test.screenshots ?? []).filter(mine).map((shot) => ({
    path: shot.path,
    label: `${shot.step === null ? '' : `Step ${String(shot.step)}, `}${time(shot.at)}`,
  }));
  const warnings = (test.warnings ?? []).filter(mine);
  const emissions = (test.watcher_emissions ?? []).filter(mine);
  return html`<li class="attempt">
    <h4>
      Attempt ${attempt.index}
      ${attempt.passed ? badge('passed', 'Passed') : badge('failed', 'Failed')}
      ${attempt.cause === null ? null : badge(attempt.cause === 'infra_crash' ? 'crash' : 'plain', CAUSE[attempt.cause])}
      ${attempt.took === null ? null : html`<span class="muted">${duration(attempt.took)}</span>`}
      ${last ? null : html`<span class="muted">then retried</span>`}
    </h4>
    ${attempt.error === null ? null : html`<pre class="error" tabindex="0"><b>${attempt.error}</b>${'\n'}${attempt.message}</pre>`}
    ${
      warnings.length === 0
        ? null
        : html`<ul class="warnings">
            ${warnings.map(
              (warning) =>
                html`<li>
                  <b>Warning at ${time(warning.at)}</b>
                  <p>${withoutAnsi(warning.message)}</p>
                </li>`,
            )}
          </ul>`
    }
    ${
      attempt.log === null
        ? null
        : html`<details class="log">
            <summary>End of the log</summary>
            <pre tabindex="0">${logLines(attempt.log)}</pre>
          </details>`
    }
    ${shots(pictures, test.name, root)}
    ${emissions.map(
      (emission) =>
        html`<div class="emission">
          <p><b>${emission.watcher}</b> saw at ${time(emission.at)}: ${emission.message}</p>
          ${shots(
            emission.screenshots.map((path) => ({ path, label: `Seen by ${emission.watcher}` })),
            test.name,
            root,
          )}
        </div>`,
    )}
  </li>`;
}

const viewsOf = (test: TestCase): string[] => [
  test.status,
  ...(test.flaky ? ['flaky'] : []),
  ...(hasCrash(test) ? ['crashed'] : []),
  ...(test.warnings?.length ? ['warned'] : []),
];

function testItem(campaign: string, suite: string, test: TestCase, root: string): Html {
  const attempts = attemptsOf(test);
  const facts: [string, string | number][] = [
    ...(test.id === test.name ? [] : [['Test ID', test.id] as [string, string]]),
    ['Started', utc(test.started_at)],
    ['Finished', utc(test.finished_at)],
    ['Duration', duration(test.duration_s)],
    ['Last step started', test.step ?? 'Unknown'],
  ];
  return html`<li
    class="test"
    data-views="${viewsOf(test).join(' ')}"
    data-tags="${JSON.stringify(test.tags)}"
  >
    <details id="${testAnchor(campaign, suite, test.name)}">
      <summary>
        ${badge(test.status, STATUS[test.status])}
        <span class="name">${test.name}</span>
        <span class="marks"
          >${test.flaky ? badge('flaky', 'Flaky') : null}
          ${hasCrash(test) ? badge('crash', 'Browser crash') : null}
          ${test.warnings?.length ? badge('warning', plural(test.warnings.length, 'warning')) : null}
          <span class="took"
            >${test.duration_s === null ? null : duration(test.duration_s)}</span
          ></span
        >
      </summary>
      <div class="detail">
        ${
          attempts.length === 0
            ? html`<p>This test did not run.</p>`
            : html`<dl class="facts">
                ${facts.map(
                  ([name, value]) =>
                    html`<div>
                      <dt>${name}</dt>
                      <dd>${value}</dd>
                    </div>`,
                )}
              </dl>`
        }
        ${test.tags.length === 0 ? null : html`<p class="tags">${test.tags.map((tag) => html`<span class="tag">${tag}</span> `)}</p>`}
        ${test.status === 'skipped' && attempts.length > 0 ? html`<p>Skipped: it could not be set up.</p>` : null}
        ${attempts.length > 0 && test.screenshots === null ? html`<p class="muted">This run did not record its screenshots.</p>` : null}
        <ol class="attempts">
          ${attempts.map((attempt, i) => attemptBlock(test, attempt, i === attempts.length - 1, root))}
        </ol>
      </div>
    </details>
  </li>`;
}

const tally = (tests: readonly TestCase[]): string => {
  const counts = (['failed', 'skipped'] as const)
    .map((status) => [tests.filter((test) => test.status === status).length, status] as const)
    .filter(([count]) => count > 0)
    .map(([count, status]) => `, ${String(count)} ${status}`);
  return plural(tests.length, 'test') + counts.join('');
};

const tree = (manifest: Manifest, root: string): Html =>
  html`<ul class="tree">
    ${manifest.campaigns.map(
      (campaign) =>
        html`<li class="campaign">
          <details open>
            <summary>
              <h3><span class="level">Campaign</span> ${campaign.name}</h3>
              <span class="muted">${tally(campaign.suites.flatMap((suite) => suite.tests))}</span>
            </summary>
            <ul>
              ${campaign.suites.map(
                (suite) =>
                  html`<li class="suite">
                    <details open>
                      <summary>
                        <h4><span class="level">Suite</span> ${suite.name}</h4>
                        <span class="muted">${tally(suite.tests)}</span>
                      </summary>
                      <ul>
                        ${suite.tests.map((test) => testItem(campaign.name, suite.name, test, root))}
                      </ul>
                    </details>
                  </li>`,
              )}
            </ul>
          </details>
        </li>`,
    )}
  </ul>`;

/** Passed, skipped, failed: the two colors that some eyes confuse are kept apart when they can be. */
const bar = (summary: Summary): Html =>
  html`<div
    class="bar"
    role="img"
    aria-label="${summary.passed} passed, ${summary.skipped} skipped, ${summary.failed} failed"
  >
    ${(['passed', 'skipped', 'failed'] as const)
      .filter((status) => summary[status] > 0)
      .map((status) => html`<span class="${status}" style="flex-grow:${summary[status]}"></span>`)}
  </div>`;

function verdict({ total, failed, passed, skipped }: Summary): string {
  if (failed > 0) return `${String(failed)} of ${plural(total, 'test')} failed`;
  if (passed === 0) return 'No test ran';
  if (skipped > 0) return `No failure, but ${plural(skipped, 'test')} did not run`;
  return total === 1 ? 'The test passed' : `All ${String(total)} tests passed`;
}

function sentence(manifest: Manifest, summary: Summary): string {
  const { adapter, browser, workers, headless } = manifest.run;
  const where = [
    browser,
    adapter === null ? null : `through ${adapter}`,
    workers === null ? null : `with ${plural(workers, 'worker')}`,
    headless === null ? null : headless ? 'headless' : 'with a window',
  ].filter((part) => part !== null);
  return [
    ...(where.length === 0 ? [] : [`Ran in ${where.join(', ')}.`]),
    ...(summary.flaky === 0
      ? []
      : [`${plural(summary.flaky, 'test')} gave different answers from one attempt to the next.`]),
    ...(summary.crashed === 0
      ? []
      : [
          `The browser crashed in ${plural(summary.crashed, 'test')}, which says nothing about the application.`,
        ]),
  ].join(' ');
}

const VIEWS = [
  ['failed', 'Failed'],
  ['flaky', 'Flaky'],
  ['crashed', 'Browser crash'],
  ['warned', 'Warnings'],
  ['skipped', 'Skipped'],
  ['passed', 'Passed'],
] as const;

const failures = (manifest: Manifest): Html | null => {
  const items = manifest.campaigns.flatMap((campaign) =>
    campaign.suites.flatMap((suite) =>
      suite.tests
        .filter((test) => test.status === 'failed')
        .map((test) => ({ test, anchor: testAnchor(campaign.name, suite.name, test.name) })),
    ),
  );
  return items.length === 0
    ? null
    : html`<section>
        <h2>Failures</h2>
        <ul class="failures">
          ${items.map(
            ({ test, anchor }) =>
              html`<li>
                <a href="#${anchor}">${test.name}</a>
                <span class="why"
                  ><b>${test.error_type}</b> ${test.error_message?.split('\n')[0]}</span
                >
              </li>`,
          )}
        </ul>
      </section>`;
};

/** The tests that did not fail, yet met something to look at. */
const warnings = (manifest: Manifest): Html | null => {
  const items = manifest.campaigns.flatMap((campaign) =>
    campaign.suites.flatMap((suite) =>
      suite.tests
        .filter((test) => test.status !== 'failed' && test.warnings?.length)
        .map((test) => ({
          name: test.name,
          anchor: testAnchor(campaign.name, suite.name, test.name),
          messages: (test.warnings ?? []).map(({ message }) => withoutAnsi(message).split('\n')[0]),
        })),
    ),
  );
  return items.length === 0
    ? null
    : html`<section>
        <h2>Warnings</h2>
        <p class="muted">These tests did not fail, but they met something to look at.</p>
        <ul class="failures warned">
          ${items.map(
            ({ name, anchor, messages }) =>
              html`<li>
                <a href="#${anchor}">${name}</a>
                <span class="why"><b>${plural(messages.length, 'warning')}</b> ${messages[0]}</span>
              </li>`,
          )}
        </ul>
      </section>`;
};

const filters = (manifest: Manifest, summary: Summary): Html => {
  const tags = [...new Set(testsOf(manifest).flatMap((test) => test.tags))].sort();
  return html`<form class="filters js-only" role="search" aria-label="Filter the tests">
    <div class="views" role="group" aria-label="Result">
      <button type="button" data-view="" aria-pressed="true">All ${summary.total}</button>
      ${VIEWS.map(
        ([view, label]) =>
          html`<button type="button" data-view="${view}" aria-pressed="false" class="${view}">
            ${label} ${summary[view]}
          </button>`,
      )}
    </div>
    <label>Search <input type="search" name="q" autocomplete="off" /></label>
    ${
      tags.length === 0
        ? null
        : html`<label
            >Tag
            <select name="tag">
              <option value="">Any</option>
              ${tags.map((tag) => html`<option>${tag}</option>`)}
            </select></label
          >`
    }
    <p class="shown" role="status"></p>
  </form>`;
};

const history = ({ runs, flaky, manifest, root }: PageOptions): Html | null =>
  runs.length < 2
    ? null
    : html`<section>
        <h2>Last ${runs.length} runs</h2>
        <div class="scroll" tabindex="0" role="region" aria-label="Last runs">
          <table>
            <thead>
              <tr>
                <th>Run</th>
                <th>Result</th>
                <th class="n">Failed</th>
                <th class="n">Skipped</th>
                <th class="n">Flaky</th>
                <th class="n">Browser crash</th>
                <th class="n">Warnings</th>
                <th class="n">Duration</th>
              </tr>
            </thead>
            <tbody>
              ${runs.map(
                (run) =>
                  html`<tr
                    ${run.run_id === manifest.run.run_id ? raw('aria-current="true"') : null}
                  >
                    <th scope="row">
                      <a href="${root}runs/${run.run_id}/index.html"
                        >${run.started_at === null ? run.run_id : utc(run.started_at)}</a
                      >
                    </th>
                    <td>${bar(run.summary)}</td>
                    <td class="n">${run.summary.failed}</td>
                    <td class="n">${run.summary.skipped}</td>
                    <td class="n">${run.summary.flaky}</td>
                    <td class="n">${run.summary.crashed}</td>
                    <td class="n">${run.summary.warned}</td>
                    <td class="n">${duration(run.duration_s)}</td>
                  </tr>`,
              )}
            </tbody>
          </table>
        </div>
        ${
          flaky.length === 0
            ? html`<p class="muted">No test was flaky in these runs.</p>`
            : html`<h3>Flaky tests in these runs</h3>
                <ol class="flaky-list">
                  ${flaky.map(
                    (entry) =>
                      html`<li>
                        <span class="name">${entry.name}</span>
                        <span class="muted">${entry.campaign}, ${entry.suite}</span>
                        <span>Flaky in ${entry.flaky} of ${plural(entry.runs, 'run')}</span>
                      </li>`,
                  )}
                </ol>`
        }
      </section>`;

export function renderPage(options: PageOptions): string {
  const { manifest, theme, root, runs, script } = options;
  const { run } = manifest;
  const summary = summarize(manifest);
  const latest = runs[0];
  return html`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light dark" />
        <title>${verdict(summary)}, ${theme.title}</title>
        <link rel="icon" href="data:," />
        <style>
          ${raw(themeCss(theme) + STYLE)}
        </style>
      </head>
      <body>
        <header class="top">
          <a class="brand" href="${root}index.html">${theme.title}</a>
          <button type="button" class="theme js-only" data-theme-toggle>Theme</button>
        </header>
        <main>
          ${
            latest === undefined || latest.run_id === run.run_id
              ? null
              : html`<p class="older">
                  This is an older run. <a href="${root}index.html">See the latest one</a>
                </p>`
          }
          <section class="hero">
            <h1>${verdict(summary)}</h1>
            <p>
              ${utc(run.started_at)}, in ${duration(run.duration_s)}. ${sentence(manifest, summary)}
            </p>
            ${bar(summary)}
            <ul class="kpis">
              ${VIEWS.map(
                ([view, label]) =>
                  html`<li class="${view}">
                    <a href="#view=${view}"><b>${summary[view]}</b> <span>${label}</span></a>
                  </li>`,
              )}
            </ul>
          </section>
          ${failures(manifest)} ${warnings(manifest)}
          <section>
            <h2 id="tests">Tests</h2>
            ${filters(manifest, summary)} ${tree(manifest, root)}
            <p class="empty" hidden>
              No test matches. <button type="button" data-clear>Clear the filters</button>
            </p>
          </section>
          ${history(options)}
        </main>
        <footer>
          <p>
            Run ${run.run_id}. <a href="${root}runs/${run.run_id}/data.json">Data of this run</a>,
            <a href="${root}reports.json">list of the runs</a>
          </p>
        </footer>
        <script type="module">
          ${raw(script.replaceAll('</script', '<\\/script'))};
        </script>
      </body>
    </html> `.text;
}
