import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { promisify } from 'node:util';
import { deflateSync } from 'node:zlib';
import { buildDashboard } from '../dist/index.js';
import { flakyTests } from '../dist/build.js';
import { duration, html, utc } from '../dist/html.js';
import { parseManifest, summarize } from '../dist/manifest.js';
import { fingerprintSimilarity, pngFingerprint } from '../dist/similarity.js';
import { contrastProblems, resolveTheme, themeCss } from '../dist/theme.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const chunk = (type: string, data: Buffer): Buffer => {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  return Buffer.concat([length, Buffer.from(type, 'ascii'), data, Buffer.alloc(4)]);
};
/** A 200×200 image, whose last pixel is `last`: too small a change for a miniature to see. */
const aPng = (last = 0): Buffer => {
  const head = Buffer.from([0, 0, 0, 200, 0, 0, 0, 200, 8, 2, 0, 0, 0]);
  const rows = Buffer.alloc(200 * (200 * 3 + 1));
  rows[rows.length - 1] = last;
  return Buffer.concat([
    PNG,
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
};
/** The same image as `aPng(last)`, with a palette of two colors, and 1, 2, 4 or 8 bits for each pixel. */
const aSmallPng = (last: number, bitDepth: number): Buffer => {
  const rows = Buffer.alloc(200 * ((200 * bitDepth) / 8 + 1));
  rows[rows.length - 1] = 1;
  return Buffer.concat([
    PNG,
    chunk('IHDR', Buffer.from([0, 0, 0, 200, 0, 0, 0, 200, bitDepth, 3, 0, 0, 0])),
    chunk('PLTE', Buffer.from([0, 0, 0, 0, 0, last])),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
};
const at = (second: number): string => new Date(Date.UTC(2026, 0, 31, 10, 0, second)).toISOString();

const aTest = (name: string, more: object = {}): Record<string, unknown> => ({
  name,
  id: name,
  tags: [],
  status: 'passed',
  step: 2,
  started_at: at(0),
  finished_at: at(3),
  duration_s: 3,
  error_type: null,
  error_message: null,
  expected: null,
  actual: null,
  cause: null,
  retried: false,
  flaky: false,
  retries: [],
  warnings: [],
  screenshots: [],
  watcher_emissions: [],
  ...more,
});

const retry = (cause: string): object => ({
  attempt: 1,
  started_at: at(0),
  finished_at: at(1),
  cause,
  error_type: 'SlowPageError',
  error_message: 'too slow',
  expected: null,
  actual: null,
  log_excerpt: '\u001b[31mred line\u001b[0m',
});

const aRun = (id: string, tests: object[], startedAt: string | null = at(0)): object => ({
  schema_version: 1,
  run: { run_id: id, started_at: startedAt, finished_at: at(9), duration_s: 9, browser: 'firefox' },
  campaigns: [{ name: 'Campaign', suites: [{ name: 'Suite', tests }] }],
});

const withStatuses = (id: string, second: number, statuses: string[], more: object = {}): object =>
  aRun(
    id,
    statuses.map((status, i) => aTest(`t${String(i)}`, { status, ...more })),
    at(second),
  );

let folder: string;
let output: string;
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'ocarina-dashboard-'));
  output = join(folder, 'site');
  await mkdir(join(folder, 'runs'));
});
afterEach(() => rm(folder, { recursive: true }));

const save = async (run: object, name = 'run'): Promise<string> => {
  const file = join(folder, 'runs', `${name}.json`);
  await writeFile(file, JSON.stringify(run));
  return file;
};
const read = (...path: string[]): Promise<string> => readFile(join(output, ...path), 'utf8');

const logLine = (step: number, message: string, kind = 'success'): object => ({
  kind,
  message,
  at: at(step),
  attempt: 1,
  step,
  error_type: null,
  error_message: null,
});

const shotAt = (step: number): object => ({ path: 'a.png', at: at(step), step, attempt: 1 });

const shotOf = (path: string): object => ({ path, at: at(1), attempt: 1, step: 1 });

const daysAgo = (days: number): string => new Date(Date.now() - days * 86_400_000).toISOString();

const keptIds = ({ runs }: { runs: { run_id: string }[] }): string[] =>
  runs.map((run) => run.run_id);

const trace = (n: number): string =>
  `[date] 🛑  No page\nTraceback (most recent call last):\nSlowPageError: try ${String(n)}\n`;

const pageWithTags = async (tags: string[]): Promise<string> => {
  await buildDashboard({ inputs: [await save(aRun('r', [aTest('t', { tags })]))], output });
  return read('index.html');
};

const cli = (...args: string[]): Promise<{ stdout: string; stderr: string }> =>
  promisify(execFile)(process.execPath, [join(import.meta.dirname, '../dist/cli.js'), ...args]);

const addRuns = async (...ages: number[]): Promise<void> => {
  for (const age of ages) {
    const id = `run-${String(age)}`;
    await save(aRun(id, [aTest('t')], daysAgo(age)), id);
  }
};

describe('manifest', () => {
  it('says where a wrong field is', () => {
    const wrong = aRun('r', [aTest('ok'), aTest('bad', { status: 'maybe' })]);
    assert.throws(() => parseManifest(wrong, 'x.json'), /suites\[0\]\.tests\[1\]\.status must be/);
    const badLog = aRun('r', [
      aTest('ok', {
        log: [
          {
            kind: 'nope',
            message: 'hi',
            at: at(1),
            attempt: 1,
            step: 1,
            error_type: null,
            error_message: null,
          },
        ],
      }),
    ]);
    assert.throws(
      () => parseManifest(badLog, 'x.json'),
      /suites\[0\]\.tests\[0\]\.log\[0\]\.kind must be/,
    );
  });

  it('refuses another schema, and a run id that is a path', () => {
    assert.throws(
      () => parseManifest({ ...aRun('r', []), schema_version: 2 }),
      /this version reads 1/,
    );
    for (const id of ['../up', 'a/b', '', '..']) {
      assert.throws(() => parseManifest(aRun(id, [])), /run_id can only have/);
    }
  });

  it('counts the flaky tests and the crashes apart', () => {
    const manifest = parseManifest(
      aRun('r', [
        aTest('flaky', { flaky: true, retried: true, retries: [retry('app_or_test')] }),
        aTest('crashed', { retried: true, retries: [retry('infra_crash')] }),
        aTest('no driver', { status: 'skipped', cause: 'infra_crash' }),
        aTest('failed', { status: 'failed', cause: 'app_or_test' }),
      ]),
    );
    assert.deepEqual(summarize(manifest), {
      total: 4,
      passed: 2,
      failed: 1,
      skipped: 1,
      flaky: 1,
      warned: 0,
      crashed: 2,
    });
  });
});

describe('page', () => {
  it('escapes what comes from the tests', async () => {
    const name = '<img src=x onerror=alert(1)>"\'&';
    const input = await save(
      aRun('r', [
        aTest(name, { status: 'failed', error_type: 'E', error_message: name, tags: [name] }),
      ]),
    );
    await buildDashboard({ inputs: [input], output });
    const page = await read('index.html');
    assert.ok(!page.includes('<img src=x'));
    assert.ok(page.includes('&lt;img src=x onerror=alert(1)&gt;&quot;&#39;&amp;'));
  });

  it('never turns an unknown value into 0', async () => {
    const never = aTest('t', {
      status: 'skipped',
      step: null,
      started_at: null,
      finished_at: null,
      duration_s: null,
    });
    const unknown = aTest('u', { step: null, screenshots: null, watcher_emissions: null });
    await buildDashboard({ inputs: [await save(aRun('r', [never, unknown]))], output });
    const page = await read('index.html');
    assert.match(page, /This test did not run/);
    assert.match(page, /did not record its screenshots/);
    assert.match(page, /Last step started<\/dt>\s*<dd>Unknown</);
  });

  it('shows the attempts, without the colors of the terminal', async () => {
    const flaky = aTest('t', { flaky: true, retried: true, retries: [retry('app_or_test')] });
    await buildDashboard({ inputs: [await save(aRun('r', [flaky]))], output });
    const page = await read('index.html');
    assert.match(page, /Attempt 1[\s\S]*SlowPageError[\s\S]*>red line<[\s\S]*Attempt 2/);
  });

  it('puts the error before its copy button, and links every tab to its panel', async () => {
    const failed = aTest('t', { status: 'failed', error_type: 'E', error_message: 'wrong clinic' });
    await buildDashboard({ inputs: [await save(aRun('r', [failed]))], output });
    const page = await read('index.html');
    assert.match(page, /class="story-plain">wrong clinic<\/p>\s*<button[^>]*class="copy-btn/);
    const tabs = page.match(/<button[^>]*role="tab"[^>]*>/g) ?? [];
    assert.ok(tabs.length >= 3);
    for (const tab of tabs) assert.match(tab, /aria-controls="tests"/);
    assert.match(page, /id="tests"/);
  });

  it('shows what a retried attempt expected and saw, with and without a step log', async () => {
    const wrong = { ...retry('app_or_test'), expected: 'Tokyo', actual: 'Seoul' };
    const retried = { flaky: true, retried: true, retries: [wrong] };
    for (const [id, log] of [
      ['logged', [logLine(1, 'Opened the page')]],
      ['bare', null],
    ] as const) {
      await buildDashboard({
        inputs: [await save(aRun(id, [aTest('t', { ...retried, log })]))],
        output,
      });
      const page = await read(`runs/${id}/index.html`);
      assert.match(page, /<dd>Tokyo<\/dd>[\s\S]*<dd>Seoul<\/dd>/);
    }
  });

  it('shows what a check expected and saw, only when it compared something', async () => {
    const wrong = aTest('t', {
      status: 'failed',
      error_type: 'E',
      error_message: 'wrong total',
      expected: '12',
      actual: '',
    });
    await buildDashboard({ inputs: [await save(aRun('r', [wrong]))], output });
    const page = await read('index.html');
    assert.match(
      page,
      /<dt>Expected<\/dt>\s*<dd>12<\/dd>[\s\S]*<dt>Actual<\/dt>\s*<dd>\(empty\)<\/dd>/,
    );
    assert.match(page, /Expected: 12/);
    assert.match(
      page,
      /\.compared\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/,
    );
    assert.match(page, /\.split-view \.compared\{grid-template-columns:minmax\(0,1fr\)\}/);
    assert.match(
      page,
      /@media\(max-width:1000px\)\{\.compared\{grid-template-columns:minmax\(0,1fr\)\}\}/,
    );
    assert.match(
      page,
      /@media\(max-width:1200px\)\{[\s\S]*:where\(\.split-view\) \.fail-callout>\.copy-btn\{grid-column:auto;grid-row:auto;position:absolute;[^}]*width:32px;height:32px;max-width:none/,
    );
    assert.match(
      page,
      /\.fail-callout>\.copy-btn\{grid-column:auto;grid-row:auto;position:absolute;[^}]*width:32px;height:32px;max-width:none/,
    );

    const plain = aTest('u', { status: 'failed', error_type: 'E', error_message: 'no' });
    await buildDashboard({ inputs: [await save(aRun('s', [plain]))], output });
    assert.doesNotMatch(await read('index.html'), /<dl class="compared">/);
  });

  it('tightens the history pager gap and explains filters and counts on Graphs and Timeline', async () => {
    await buildDashboard({ inputs: [await save(aRun('r', [aTest('t')]))], output });
    const page = await read('index.html');
    assert.match(page, /\.history>\.pager\{padding-top:0;margin-top:-4px\}/);
    assert.match(page, /TOP_SLOW = 5/);
    assert.match(page, /Show all \{count\} tests/);
    assert.match(page, /Show matching tests/);
    assert.match(page, /All tests across last \{count\} runs · not filtered/);
    assert.match(page, /Did not run · \{where\}/);
  });

  it('says what the test was doing on the screenshot that stands for it', async () => {
    await writeFile(join(folder, 'runs', 'a.png'), PNG);
    const seen = aTest('t', {
      log: [
        logLine(1, 'Opened the page'),
        logLine(2, 'Checked the clinic'),
        logLine(2, 'boom', 'error'),
      ],
      screenshots: [shotAt(1), shotAt(2)],
    });
    await buildDashboard({ inputs: [await save(aRun('r', [seen]))], output });
    const page = await read('index.html');
    // The terminal's lines, for a test that was never retried too.
    assert.match(page, /Terminal log/);
    assert.match(page, /✅ {2}Checked the clinic/);
    assert.match(page, /<mark class="error">[^<]*🛑 {2}boom/);
    assert.match(page, /data-hero-context="Step 2: Checked the clinic"/);
    // In the order they were taken, though both images share one file.
    const gallery = /data-gallery="([^"]*)"/.exec(page)?.[1]?.replaceAll('&quot;', '"') ?? '[]';
    const labels = (JSON.parse(gallery) as string[][]).map(([, label]) => label);
    assert.deepEqual(
      labels.map((label) => label?.slice(0, 6)),
      ['Step 1', 'Step 2'],
    );
    // The viewer has the score of the strip: none for the first one.
    assert.deepEqual(
      (JSON.parse(gallery) as unknown[][]).map(([, , similar]) => similar),
      [null, 100],
    );
    assert.match(page, /data-shot="1"/);
    assert.match(page, /data-shot="2"/);
  });

  it('never names a worker for a test: the manifest does not say it', async () => {
    await buildDashboard({ inputs: [await save(aRun('r', [aTest('t')]))], output });
    assert.doesNotMatch(await read('index.html'), /Worker \$\{|Worker timeline/);
  });

  it('formats dates and durations', () => {
    assert.equal(utc('2026-01-31T12:00:07+02:00'), '2026-01-31 10:00:07 (UTC)');
    assert.deepEqual([null, 0, 0.25, 59.7, 101, 3725].map(duration), [
      'Unknown',
      '0.0 s',
      '0.3 s',
      '1 min 0 s',
      '1 min 41 s',
      '1 h 2 min',
    ]);
    assert.equal(
      html`<b>${['<', html`<i>${null}${false}${0}</i>`]}</b>`.text,
      '<b>&lt;<i>0</i></b>',
    );
  });
});

describe('build', () => {
  it('copies the images only, once each, and reports what is missing', async () => {
    await writeFile(join(folder, 'a.png'), PNG);
    await writeFile(join(folder, 'same.png'), PNG);
    await writeFile(join(folder, 'secret.png'), 'API_KEY=1234');
    const input = await save(
      aRun('r', [
        aTest('t', {
          screenshots: ['a', 'same', 'secret', 'gone'].map((n) => shotOf(`../${n}.png`)),
        }),
      ]),
    );
    const warnings: string[] = [];
    await buildDashboard({ inputs: [input], output, warn: (message) => warnings.push(message) });

    const files = await readdir(join(output, 'screenshots'));
    assert.equal(files.length, 1);
    assert.equal(warnings.length, 2);
    assert.match(warnings[0] ?? '', /Not a PNG.*secret\.png/);
    assert.match(warnings[1] ?? '', /missing.*gone\.png/);
    const page = await read('index.html');
    assert.equal(page.match(/<img /g)?.length, 2);
    assert.equal(page.match(/Screenshot missing<\/span>/g)?.length, 2);
    assert.ok(
      (await read('runs', 'r', 'index.html')).includes(`src="../../screenshots/${files[0] ?? ''}"`),
    );
  });

  it('keeps the previous runs, removes the oldest and its images', async () => {
    for (const day of [1, 2, 3]) {
      await writeFile(join(folder, 'a.png'), Buffer.concat([PNG, Buffer.from([day])]));
      const run = aRun(
        `run-${String(day)}`,
        [aTest('t', { screenshots: [shotOf('../a.png')] })],
        at(day),
      );
      await buildDashboard({ inputs: [await save(run)], output, keep: 2 });
    }
    assert.deepEqual((await readdir(join(output, 'runs'))).toSorted(), ['run-2', 'run-3']);
    assert.equal((await readdir(join(output, 'screenshots'))).length, 2);
    const list = JSON.parse(await read('reports.json')) as {
      latest: string;
      runs: { page: string }[];
    };
    assert.equal(list.latest, 'run-3');
    assert.deepEqual(
      list.runs.map((run) => run.page),
      ['runs/run-3/index.html', 'runs/run-2/index.html'],
    );
    assert.match(await read('index.html'), /Last 2 runs/);
    assert.ok(!(await read('index.html')).includes('This is an older run'));
    assert.match(await read('runs', 'run-2', 'index.html'), /This is an older run/);
  });

  it('keeps 5 runs when nobody chose, and says how many it removed', async () => {
    const inputs = [join(folder, 'runs')];
    await addRuns(7, 6, 5, 4, 3);
    assert.equal((await buildDashboard({ inputs, output })).removed, 0);
    await addRuns(2, 1);
    const built = await buildDashboard({ inputs, output });
    assert.deepEqual(keptIds(built), ['run-1', 'run-2', 'run-3', 'run-4', 'run-5']);
    assert.equal(built.removed, 2);
    // The manifests are still there: a higher limit brings the runs back.
    assert.equal((await buildDashboard({ inputs, output, keep: 'all' })).runs.length, 7);
  });

  it('remembers the limits, each on its own', async () => {
    const inputs = [join(folder, 'runs')];
    await addRuns(40, 7, 6, 5, 4, 3, 2, 1);
    await buildDashboard({ inputs, output, keep: 'all' });
    assert.equal((await buildDashboard({ inputs: [], output })).runs.length, 8);
    assert.equal((await buildDashboard({ inputs: [], output, keepDays: 30 })).runs.length, 7);
    assert.equal((await buildDashboard({ inputs, output })).runs.length, 7);
    assert.equal((await buildDashboard({ inputs, output, keepDays: 'all' })).runs.length, 8);
    const { retention } = JSON.parse(await read('reports.json')) as { retention: unknown };
    assert.deepEqual(retention, { keep: 'all', keep_days: 'all' });
  });

  it('keeps the site under a size, and remembers it', async () => {
    const sizeOf = async (): Promise<number> => {
      const entries = await readdir(output, { recursive: true, withFileTypes: true });
      const files = entries.filter((entry) => entry.isFile());
      const sizes = files.map(async (file) => (await stat(join(file.parentPath, file.name))).size);
      return (await Promise.all(sizes)).reduce((sum, size) => sum + size, 0);
    };
    const addHeavy = async (age: number, bytes: number): Promise<void> => {
      const id = `run-${String(age)}`;
      const image = Buffer.concat([PNG, Buffer.alloc(bytes, age)]);
      await writeFile(join(folder, `${id}.png`), image);
      const heavy = aTest('t', { screenshots: [shotOf(`../${id}.png`)] });
      await save(aRun(id, [heavy], daysAgo(age)), id);
    };
    const inputs = [join(folder, 'runs')];
    for (const age of [5, 4, 3, 2]) await addHeavy(age, 500_000);
    const all = await buildDashboard({ inputs, output });
    assert.equal(all.runs.length, 4);
    assert.ok((await sizeOf()) > 2_000_000);
    const built = await buildDashboard({ inputs: [], output, keepMb: 2 });
    assert.deepEqual(keptIds(built), ['run-2', 'run-3', 'run-4'].slice(0, built.runs.length));
    assert.ok(built.runs.length >= 2);
    assert.equal(built.removed, 4 - built.runs.length);
    assert.ok((await sizeOf()) <= 2_000_000);

    // Too heavy on its own, but the latest: it stays, and the build says so.
    await addHeavy(1, 2_500_000);
    const warnings: string[] = [];
    const last = await buildDashboard({ inputs, output, warn: (text) => warnings.push(text) });
    assert.deepEqual(keptIds(last), ['run-1']);
    assert.match(warnings.join(), /latest run alone is over 2 MB/);
  });

  it('an age limit never removes the latest run, nor a run without a date', async () => {
    await addRuns(50, 40);
    await save(aRun('undated', [aTest('t')], null), 'undated');
    const built = await buildDashboard({ inputs: [join(folder, 'runs')], output, keepDays: 30 });
    assert.deepEqual(keptIds(built), ['run-40', 'undated']);
  });

  it('a wrong limit stops the build before it removes anything', async () => {
    await addRuns(2, 1);
    await buildDashboard({ inputs: [join(folder, 'runs')], output });
    for (const wrong of [0, -1, 1.5, NaN]) {
      await assert.rejects(buildDashboard({ inputs: [], output, keep: wrong }), /keep must be/);
      await assert.rejects(
        buildDashboard({ inputs: [], output, keepDays: wrong }),
        /keepDays must be/,
      );
    }
    assert.equal((await readdir(join(output, 'runs'))).length, 2);
  });

  it('keeps the whole JSON of a run, even what it does not know, and links to it', async () => {
    const run = aRun('r', [aTest('t', { mood: 'good', nested: { list: [1, { a: null }] } })]);
    await buildDashboard({ inputs: [await save({ ...run, ci: { build: 42 } })], output });
    const first = await read('runs', 'r', 'data.json');
    const data = JSON.parse(first) as {
      ci: unknown;
      campaigns: { suites: { tests: { mood: string; nested: unknown }[] }[] }[];
    };
    assert.deepEqual(data.ci, { build: 42 });
    assert.equal(data.campaigns[0]?.suites[0]?.tests[0]?.mood, 'good');
    assert.deepEqual(data.campaigns[0]?.suites[0]?.tests[0]?.nested, { list: [1, { a: null }] });
    assert.match(await read('index.html'), /href="\.\/runs\/r\/data\.json">Raw JSON</);
    assert.match(
      await read('runs', 'r', 'index.html'),
      /href="\.\.\/\.\.\/runs\/r\/data\.json">Raw JSON</,
    );
    // The next build reads the site again: still nothing lost.
    await buildDashboard({ inputs: [await save(aRun('r2', [aTest('t')], at(5)), 'r2')], output });
    assert.equal(await read('runs', 'r', 'data.json'), first);
  });

  it('building the same run twice changes nothing', async () => {
    const input = await save(aRun('r', [aTest('t')]));
    await buildDashboard({ inputs: [input], output });
    const before = await read('index.html');
    const { runs } = await buildDashboard({ inputs: [input], output });
    assert.equal(runs.length, 1);
    assert.equal(await read('index.html'), before);
  });

  it("never writes into a folder that isn't its own", async () => {
    await mkdir(output);
    await writeFile(join(output, 'thesis.txt'), 'mine');
    const input = await save(aRun('r', [aTest('t')]));
    await assert.rejects(buildDashboard({ inputs: [input], output }), /not a dashboard/);
    assert.deepEqual(await readdir(output), ['thesis.txt']);
  });

  it('a wrong manifest leaves the site as it was', async () => {
    await buildDashboard({ inputs: [await save(aRun('r', [aTest('t')]))], output });
    const before = await read('index.html');
    await save(aRun('new', [aTest('t')], at(50)), 'new');
    await writeFile(join(folder, 'runs', 'zzz.json'), '{');
    await assert.rejects(
      buildDashboard({ inputs: [join(folder, 'runs')], output }),
      /zzz\.json is not JSON/,
    );
    assert.equal(await read('index.html'), before);
    assert.deepEqual(await readdir(join(output, 'runs')), ['r']);
  });

  it('shows the warnings of a green test, and marks them in a log', async () => {
    const warned = aTest('green', {
      warnings: [{ message: 'Refused <once>\nLife: 1/9', at: at(1), attempt: 1, step: 1 }],
    });
    const log = '[x] ✅  opened\n[x] ⚠️  refused\nLife: 1/9\n[x] ✅  sent';
    const retried = aTest('red', { retries: [{ ...retry('app_or_test'), log_excerpt: log }] });
    // A manifest from before the warnings.
    const old = aTest('old', { warnings: undefined });
    await buildDashboard({ inputs: [await save(aRun('r', [warned, retried, old]))], output });
    const page = await read('index.html');
    assert.match(page, /Passed with a warning|Worth a look/);
    assert.match(page, /Refused &lt;once&gt;/);
    assert.match(page, /data-views="passed warned"/);
    assert.equal(page.match(/<mark class="warning">/g)?.length, 2);
    assert.doesNotMatch(page, /<mark[^>]*>[^<]*(opened|sent)/);
  });

  it('puts problems first, keeps passed tests discreet, and explains every status', async () => {
    const clean = aTest('Clean pass');
    const flaky = aTest('Flaky pass', {
      flaky: true,
      retried: true,
      retries: [retry('app_or_test')],
    });
    const failed = aTest('Broken checkout', {
      status: 'failed',
      step: 2,
      error_type: 'AssertionError',
      error_message: 'total was 0',
      cause: 'app_or_test',
      screenshots: [{ path: '../a.png', at: at(2), attempt: 1, step: 2 }],
    });
    await writeFile(join(folder, 'a.png'), PNG);
    await buildDashboard({ inputs: [await save(aRun('r', [clean, flaky, failed]))], output });
    const page = await read('index.html');
    // Problems appear before clean passed tests, and clean passes stay collapsed by default.
    assert.ok(page.indexOf('Broken checkout') < page.indexOf('Flaky pass'));
    assert.ok(page.indexOf('Flaky pass') < page.indexOf('Clean pass'));
    assert.match(page, /<details\s+class="passed-group"[^>]*>/);
    assert.doesNotMatch(page, /<details\s+class="passed-group"[^>]*\bopen\b/);
    // Its bar says how to open it, and how to fold it again.
    const bar = /<summary class="passed-summary">[\s\S]*?<\/summary>/.exec(page)?.[0] ?? '';
    assert.match(bar, /class="when-closed">Show</);
    assert.match(bar, /class="when-open">Hide</);
    assert.match(bar, /class="chev" aria-hidden="true">›</);
    // Failed test highlights its failing step and screenshot.
    assert.match(page, /Stopped at step 2/);
    assert.match(page, /Step 2 \(at failure\)/);
    // Flaky test that passed on retry is green (Passed) with a visible Flaky warning.
    assert.match(page, /Passed on attempt 2 \(flaky\)/);
    // Tooltips explain statuses cleanly without cluttering the footer.
    assert.match(page, /title="The test failed, then passed when it was tried again/);
    assert.match(page, /title="The test ended in failure, even if it was tried again/);
    assert.doesNotMatch(page, /What each status means/);
    // Every filter has its explanation.
    const views = page.match(/<button[^>]*data-view=[^>]*>/g) ?? [];
    assert.ok(views.length >= 4);
    for (const view of views) {
      const id = /aria-describedby="([^"]+)"/.exec(view)?.[1] ?? 'none';
      assert.match(page, new RegExp(`id="${id}" hidden>[^<]{20,}<`));
    }
  });

  it('compares the current run against the previous run', async () => {
    const r1 = aRun('run-1', [aTest('a', { status: 'failed' }), aTest('b')], at(1));
    const r2 = aRun('run-2', [aTest('a'), aTest('b')], at(20));
    await buildDashboard({ inputs: [await save(r1, 'r1'), await save(r2, 'r2')], output });
    const latest = await read('index.html');
    assert.match(latest, /Better than previous run/);
    assert.match(latest, /1 fewer failure/);
    const older = await read('runs', 'run-1', 'index.html');
    assert.match(older, /Oldest run in history/);
  });
  it('shows every difference with the previous run, not only the first one', async () => {
    const r1 = withStatuses('run-1', 1, ['skipped', 'skipped', 'passed']);
    const r2 = withStatuses('run-2', 20, ['failed', 'failed', 'passed'], { flaky: true });
    await buildDashboard({ inputs: [await save(r1, 'r1'), await save(r2, 'r2')], output });
    const page = await read('index.html');
    assert.match(page, /<span class="trend is-worse">\+2 failed<\/span>/);
    assert.match(page, /<span class="trend is-better">−2 skipped<\/span>/);
    assert.match(
      page,
      /2 more failures \(was 0, now 2\), 2 fewer skipped tests \(was 2, now 0\), \+3 flaky/,
    );
    assert.match(page, /<span class="trend is-worse">\+3 flaky<\/span>/);
  });
  it('warns when consecutive screenshots look nearly identical, noting burst mode', async () => {
    await writeFile(join(folder, 'a.png'), PNG);
    const input = await save(
      aRun('r', [
        aTest('burst', {
          status: 'failed',
          step: 3,
          error_type: 'AssertionError',
          error_message: 'stuck',
          screenshots: [
            { path: '../a.png', at: at(1), attempt: 1, step: 3 },
            { path: '../a.png', at: at(2), attempt: 1, step: 3 },
            { path: '../a.png', at: at(3), attempt: 1, step: 3 },
          ],
        }),
      ]),
    );
    await buildDashboard({ inputs: [input], output });
    const page = await read('index.html');
    assert.match(page, /2 of 3 screenshots are identical to the one before/);
    assert.match(page, /Often normal when they are taken in a burst\./);
    assert.doesNotMatch(page, /Open them to be sure/);
    assert.equal(page.match(/100% similar/g)?.length, 2);
    // One strip, each screenshot once, and only the failure stands out.
    assert.equal(page.match(/<ul class="film-strip"/g)?.length, 1);
    assert.equal(page.match(/<img /g)?.length, 3);
    assert.equal(page.match(/class="film-frame is-fail"/g)?.length, 1);
    assert.match(page, /class="film-frame is-fail"[\s\S]{0,300}data-shot="3"/);
  });

  it('shows the full log of each attempt when the run kept it', async () => {
    const logs = [1, 2].map((attempt) => ({ attempt, text: trace(attempt) }));
    const more = { attempt_logs: logs, retries: [retry('app_or_test')], retried: true };
    const entry = { kind: 'error', message: 'No page', at: at(1), attempt: 1, step: 1 };
    const cases = [
      aTest('with messages', { ...more, log: [entry, { ...entry, attempt: 2 }] }),
      aTest('without messages', more),
      aTest('one attempt', { attempt_logs: [{ attempt: 1, text: trace(3) }] }),
    ];
    await buildDashboard({ inputs: [await save(aRun('r', cases))], output });
    const page = await read('index.html');
    assert.equal(page.match(/SlowPageError: try 1/g)?.length, 2);
    assert.equal(page.match(/SlowPageError: try 2/g)?.length, 2);
    assert.equal(page.match(/SlowPageError: try 3/g)?.length, 1);
    assert.equal(page.match(/>As printed</g)?.length, 5);
    assert.doesNotMatch(page, /last lines|Rebuilt from/);
  });

  it('reads a compressed PNG as the full one', () => {
    for (const bitDepth of [1, 2, 4, 8]) {
      assert.deepEqual(pngFingerprint(aSmallPng(9, bitDepth)), pngFingerprint(aPng(9)));
    }
  });

  it('draws a site again from its own runs, with a note', async () => {
    await assert.rejects(buildDashboard({ inputs: [], output }), /No manifest/);
    await buildDashboard({ inputs: [await save(aRun('r', [aTest('t')]))], output });
    assert.doesNotMatch(await read('index.html'), /class="note"/);
    await buildDashboard({ inputs: [], output, note: 'Demo <1>' });
    for (const page of ['index.html', 'runs/r/index.html']) {
      assert.ok((await read(page)).includes('<p class="note">Demo &lt;1&gt;</p>'), page);
    }
  });

  it('gives the bar a menu and a way past it, and the verdict to the tab', async () => {
    await buildDashboard({ inputs: [await save(aRun('r', [aTest('t')]))], output });
    const page = await read('index.html');
    assert.match(page, /<a class="skip-link" href="#content">/);
    assert.match(page, /<main id="content"/);
    assert.match(page, /<title>The test passed · Ocarina<\/title>/);
    assert.match(page, /data-menu-toggle\s+aria-controls="nav-panel"\s+aria-expanded="false"/);
    assert.match(page, /id="nav-panel"/);
    assert.match(page, /<link rel="icon" href="data:image\/svg\+xml,/);
    assert.match(page, /<meta name="theme-color"/);
  });

  it('says nothing of the other runs when there is only one', async () => {
    const flaky = { flaky: true, retried: true, retries: [retry('app_or_test')] };
    const others = /href="#history"|id="history"|>All runs<|previous run|Recurring flaky/;
    await buildDashboard({ inputs: [await save(aRun('r', [aTest('t', flaky)]))], output });
    assert.doesNotMatch(await read('index.html'), others);
    await buildDashboard({ inputs: [await save(aRun('r2', [aTest('t', flaky)]))], output });
    const page = await read('index.html');
    for (const part of ['href="#history"', 'id="history"', '>All runs<', 'Recurring flaky']) {
      assert.ok(page.includes(part), part);
    }
  });

  it('shows the copies of a test with a badge, unless told not to', async () => {
    const flaky = { flaky: true, retried: true, retries: [retry('app_or_test')] };
    const cases = [
      aTest('Login', { copy: null }),
      aTest('[COPY 1] Login', { ...flaky, id: 'Login' }), // An older manifest does not say it.
      aTest('[TWIN2] Login', { id: 'Login', copy: { number: 2, indicator: '[TWIN2]' } }),
      aTest('[COPY 9] is my name', { copy: null }),
    ];
    const input = await save(aRun('r', cases));
    const names = async (): Promise<string[]> =>
      [
        ...(await read('index.html')).matchAll(/data-name="([^"]*)"\s+data-copy-number="(\d*)"/g),
      ].map(([, name = '', copy = '']) => `${name}|${copy}`);
    await buildDashboard({ inputs: [input], output });
    assert.deepEqual((await names()).toSorted(), [
      'Login|',
      'Login|1',
      'Login|2',
      '[COPY 9] is my name|',
    ]);
    const page = await read('index.html');
    assert.equal(page.match(/class="copy-badge"/g)?.length, 2);
    assert.doesNotMatch(page, /\sdata-copy="1"/, 'data-copy belongs to the button that copies');

    await buildDashboard({ inputs: [input], output, copyBadges: false });
    assert.ok((await names()).includes('[TWIN2] Login|'));
    assert.doesNotMatch(await read('index.html'), /class="copy-badge"/);
    const data = JSON.parse(await read('runs/r/data.json')) as {
      campaigns: { suites: { tests: { copy: unknown }[] }[] }[];
    };
    assert.deepEqual(
      data.campaigns[0]?.suites[0]?.tests.map(({ copy }) => copy),
      [null, { number: 1, indicator: '[COPY 1]' }, { number: 2, indicator: '[TWIN2]' }, null],
    );
  });

  it('reads the address before anything is drawn', async () => {
    await buildDashboard({ inputs: [await save(aRun('r', [aTest('t')]))], output });
    const page = await read('index.html');
    const first = page.indexOf("root.dataset.arriving = location.hash.includes('=')");
    assert.ok(first > 0 && first < page.indexOf('<style>'));
    assert.match(page, /root\.dataset\['arriving'\] = 'done'/);
  });

  it('gives every field a visible label', async () => {
    const tags = 'abcdefghi'.split('');
    await buildDashboard({ inputs: [await save(aRun('r', [aTest('t', { tags })]))], output });
    const page = await read('index.html');
    for (const label of ['Search', 'Tags', 'Find a tag', 'Sort by']) {
      assert.match(page, new RegExp(`class="field-label"[^>]*>${label}</span>`));
    }
    assert.doesNotMatch(page, /<(input|select)[^>]*aria-label=/);
  });

  it('offers every tag as a box to check, and a search when there are many', async () => {
    const few = await pageWithTags(['b', 'a"<']);
    assert.match(few, /type="checkbox" data-tag="a&quot;&lt;"[\s\S]*data-tag="b"/);
    assert.doesNotMatch(few, /<input\s+type="search"\s+data-tag-search/);
    const many = await pageWithTags('abcdefghi'.split(''));
    assert.match(many, /<input\s+type="search"\s+data-tag-search/);
    assert.match(many, /<div class="tag-group" data-tag-selected hidden>/);
    assert.match(many, /<p class="tag-group-title">Selected<\/p>/);
    assert.match(many, /data-tag-add-title hidden>\s*Add \(\+N tests added\)/);
    assert.match(many, /\.tag-n\.is-zero\{color:var\(--oc-muted\)\}/);
    assert.doesNotMatch(many, /\.tag-option:has\(\.tag-n\.is-zero\) \.tag-name/);
    assert.match(many, /visual\.textContent = `\+\$\{fmt\.number\(delta\)\}`/);
    assert.match(many, /filters\.tagsCountAdded/);
    assert.match(many, /filters\.tagsCountOwn/);
    assert.doesNotMatch(await pageWithTags([]), /<button[^>]*data-tag-toggle/);
  });

  it('names the cause of a failure only when it is a crash of the browser', async () => {
    const failed = { status: 'failed', error_type: 'E', error_message: 'no' };
    const tests = [
      aTest('a', { ...failed, cause: 'app_or_test', retries: [retry('app_or_test')] }),
      aTest('b', { ...failed, cause: 'infra_crash' }),
    ];
    await buildDashboard({ inputs: [await save(aRun('r', tests))], output });
    const page = await read('index.html');
    assert.doesNotMatch(page, /Application or test/);
    assert.match(page, /<span>Browser crash \(not an app bug\)<\/span>/);
  });

  it('compares the screenshots as they arrived, even if they were compressed since', async () => {
    await writeFile(join(folder, 'a.png'), aPng());
    await writeFile(join(folder, 'b.png'), aPng(1));
    const screenshots = ['../a.png', '../b.png'].map((path, i) => ({
      path,
      at: at(i),
      attempt: 1,
      step: 1,
    }));
    await buildDashboard({
      inputs: [await save(aRun('r', [aTest('t', { screenshots })]))],
      output,
    });
    const first = await read('index.html');
    assert.ok(first.includes('99% similar'));
    // A compression that loses the only pixel that changed.
    for (const name of await readdir(join(output, 'screenshots'))) {
      await writeFile(join(output, 'screenshots', name), aPng());
    }
    await buildDashboard({ inputs: [], output });
    assert.equal(await read('index.html'), first);
    // Without the file, or with a wrong one, it is computed again.
    await writeFile(join(output, 'fingerprints.json'), '{"screenshots/x.png": "AAAA"');
    await buildDashboard({ inputs: [], output });
    assert.ok((await read('index.html')).includes('100% similar'));
  });

  it('says 100% only when every pixel is the same, and asks to look when one is not', async () => {
    const a = pngFingerprint(aPng());
    const b = pngFingerprint(aPng(1));
    assert.ok(a && b);
    assert.equal(fingerprintSimilarity(a, a), 100);
    assert.equal(fingerprintSimilarity(a, b), 99);

    await writeFile(join(folder, 'a.png'), aPng());
    await writeFile(join(folder, 'b.png'), aPng(1));
    const shots = ['../a.png', '../a.png', '../b.png'].map((path, i) => ({
      path,
      at: at(i),
      attempt: 1,
      step: 1,
    }));
    await buildDashboard({
      inputs: [await save(aRun('r', [aTest('t', { screenshots: shots })]))],
      output,
    });
    const page = await read('index.html');
    assert.match(page, />100% similar</);
    assert.match(page, />99% similar</);
    assert.match(page, /2 of 3 screenshots look almost the same/);
    assert.match(page, /Open them to be sure/);
  });

  it('speaks of one similar screenshot in the singular', async () => {
    await writeFile(join(folder, 'a.png'), aPng());
    await writeFile(join(folder, 'b.png'), aPng(1));
    const cases = [
      ['../a.png', /1 of 2 screenshots is identical to the one before/],
      ['../b.png', /1 of 2 screenshots looks almost the same as the one before/],
    ] as const;
    for (const [second, expected] of cases) {
      const screenshots = ['../a.png', second].map((path, i) => ({
        path,
        at: at(i),
        attempt: 1,
        step: 1,
      }));
      await buildDashboard({
        inputs: [await save(aRun('r', [aTest('t', { screenshots })]))],
        output,
      });
      assert.match(await read('index.html'), expected);
    }
  });

  it('renders step-by-step log, links screenshots, avoids duplicate warnings, and writes log to data.json', async () => {
    await writeFile(join(folder, 'step1.png'), PNG);
    await writeFile(join(folder, 'step2.png'), Buffer.concat([PNG, Buffer.from([1])]));
    const entry = (
      kind: string,
      message: string,
      step: number,
      more: object = {},
    ): Record<string, unknown> => ({
      kind,
      message,
      at: at(step),
      attempt: 1,
      step,
      error_type: null,
      error_message: null,
      ...more,
    });

    const failed = aTest('Broken booking', {
      status: 'failed',
      step: 2,
      error_type: 'BookingError',
      error_message: 'Date was in the past',
      cause: 'app_or_test',
      screenshots: [
        { path: '../step1.png', at: at(1), attempt: 1, step: 1 },
        { path: '../step2.png', at: at(2), attempt: 1, step: 2 },
      ],
      log: [
        entry('success', 'Opened booking form', 1),
        entry('error', 'Past-date booking accepted', 2, {
          error_type: 'BookingError',
          error_message: 'Date was in the past',
        }),
      ],
    });
    const flaky = aTest('Unstable page', {
      flaky: true,
      retried: true,
      retries: [retry('app_or_test')],
      warnings: [{ message: 'Test died! Life: 1/9', at: at(2), attempt: 1 }],
      log: [
        entry('success', 'Opened page', 1, { attempt: 1 }),
        entry('error', 'HTTP 500 on first try', 2, {
          attempt: 1,
          error_type: 'SlowPageError',
          error_message: 'too slow',
        }),
        entry('warning', 'Test died! Life: 1/9', 2, { attempt: 1 }),
        entry('success', 'Opened page', 1, { attempt: 2 }),
        entry('success', 'Verified page on retry', 2, { attempt: 2 }),
      ],
    });
    const warned = aTest('Warned pass', {
      warnings: [{ message: 'API key refused once', at: at(2), attempt: 1 }],
      log: [
        entry('success', 'Opened API key page', 1),
        entry('warning', 'API key refused once', 2),
        entry('info', 'Retried inside step', 2),
        entry('success', 'Entered API key', 2),
      ],
    });
    const clean = aTest('Clean pass', {
      log: [entry('success', 'Opened homepage', 1), entry('success', 'Saw welcome banner', 2)],
    });

    await buildDashboard({
      inputs: [await save(aRun('r', [failed, flaky, warned, clean]))],
      output,
    });
    const page = await read('index.html');

    // Failed test: quiet prior step, prominent broken step, and each screenshot rendered once.
    assert.match(page, /class="step-row is-quiet"[\s\S]*Opened booking form/);
    assert.match(page, /class="step-row is-broken"[\s\S]*Past-date booking accepted/);
    assert.equal(page.match(/<img /g)?.length, 2);

    // Flaky test: side-by-side Attempt 1 vs Attempt 2 with recovered step highlighted.
    assert.match(page, /class="attempt-compare"[^>]*aria-label="2 attempts"/);
    assert.match(page, /HTTP 500 on first try[\s\S]*Verified page on retry/);
    assert.match(page, /class="step-row is-recovered"[\s\S]*Verified page on retry/);

    // Warned test: warning appears in the step log and is not duplicated in a separate warnings box.
    const warnedSection = page.slice(page.indexOf('Warned pass'), page.indexOf('Clean pass'));
    assert.doesNotMatch(warnedSection, /class="warnings"/);
    assert.match(warnedSection, /API key refused once/);
    assert.match(warnedSection, /Retried inside step/);

    // Clean passed test: steps stay folded by default.
    const cleanSection = page.slice(page.indexOf('Clean pass'));
    assert.match(cleanSection, /<details class="steps-fold">/);
    assert.doesNotMatch(cleanSection, /<details class="steps-fold" open>/);
    assert.match(cleanSection, /Saw welcome banner/);

    // data.json keeps the log entries.
    const data = JSON.parse(await read('runs', 'r', 'data.json')) as {
      campaigns: { suites: { tests: { name: string; log: { message: string }[] | null }[] }[] }[];
    };
    const savedTests = data.campaigns[0]?.suites[0]?.tests ?? [];
    assert.equal(savedTests[0]?.log?.[0]?.message, 'Opened booking form');
    assert.equal(savedTests[3]?.log?.[1]?.message, 'Saw welcome banner');
  });

  it('handles null log and missing log field without showing an empty list', async () => {
    const withNull = aTest('Null log test', { log: null });
    const withoutField = aTest('Legacy test');
    delete withoutField['log'];
    await buildDashboard({
      inputs: [await save(aRun('r', [withNull, withoutField]))],
      output,
    });
    const page = await read('index.html');
    assert.equal(page.match(/No step-by-step log was recorded for this run\./g)?.length, 2);
    assert.doesNotMatch(page, /class="step-story"/);
    const data = JSON.parse(await read('runs', 'r', 'data.json')) as {
      campaigns: { suites: { tests: { log: unknown }[] }[] }[];
    };
    assert.equal(data.campaigns[0]?.suites[0]?.tests[0]?.log, null);
    assert.equal(data.campaigns[0]?.suites[0]?.tests[1]?.log, null);
  });

  it('ranks the flaky tests over the runs where they ran', () => {
    const runs = [
      aRun('1', [aTest('a', { flaky: true }), aTest('b', { flaky: true }), aTest('c')]),
      aRun('2', [aTest('a'), aTest('b', { flaky: true }), aTest('c')]),
      aRun('3', [aTest('a'), aTest('b', { status: 'skipped' }), aTest('c')]),
    ].map((run) => parseManifest(run));
    assert.deepEqual(
      flakyTests(runs).map(({ name, flaky, runs: ran }) => [name, flaky, ran]),
      [
        ['b', 2, 2],
        ['a', 1, 3],
      ],
    );
  });
});

describe('theme', () => {
  it('the default one is readable in both modes', () => {
    assert.deepEqual(contrastProblems(resolveTheme()), []);
  });

  it('has a dark shadow in both modes, never a glow', async () => {
    const css = themeCss(resolveTheme());
    assert.equal(css.match(/color-scheme:dark;--oc-shadow:#000/g)?.length, 2);
    const style = await readFile(new URL('../dist/style.js', import.meta.url), 'utf8');
    assert.doesNotMatch(style, /box-shadow:0[^;}]*var\(--oc-ink\)/);
  });

  it('changes what is given, and reports a text that is hard to read', () => {
    const theme = resolveTheme({ title: 'Shop', light: { muted: '#cccccc' }, radius: '0' });
    assert.match(themeCss(theme), /--oc-muted:#cccccc/);
    assert.equal(theme.dark.muted, resolveTheme().dark.muted);
    assert.ok(contrastProblems(theme).some((problem) => problem.startsWith('light: muted on bg')));
  });

  it('refuses what could break out of the CSS, and typos', () => {
    for (const theme of [
      { light: { ink: 'red;}</style>' } },
      { light: { inck: '#000000' } },
      { colour: {} },
      { radius: '1px;}' },
      { fonts: { text: 'x;}</style>' } },
      [],
    ]) {
      assert.throws(() => resolveTheme(theme), { name: 'ThemeError' });
    }
  });
});

describe('command line', () => {
  it('builds, and warns about the theme', async () => {
    const theme = join(folder, 'theme.json');
    await writeFile(theme, JSON.stringify({ title: 'Shop', dark: { failed: '#330000' } }));
    await save(aRun('r', [aTest('t')]));
    const { stdout, stderr } = await cli(
      join(folder, 'runs'),
      '--output',
      output,
      '--theme',
      theme,
    );
    assert.match(stdout, /index\.html \(1 run\)/);
    assert.match(stderr, /hard to read.*dark: failed on bg/);
    assert.match(await read('index.html'), /<title>The test passed · Shop<\/title>/);
  });

  it('takes the limits, and says what it removed', async () => {
    for (const day of [1, 2, 3]) {
      await save(aRun(`r${String(day)}`, [aTest('t')], at(day)), `r${String(day)}`);
    }
    await cli(join(folder, 'runs'), '--output', output, '--keep', 'all', '--keep-days', 'all');
    const { stdout } = await cli('--output', output, '--keep', '1');
    assert.match(stdout, /\(1 run, 2 removed\)/);
    await assert.rejects(cli('--output', output, '--keep', 'many'), /keep must be/);
  });

  it('fails with a message, without a stack', async () => {
    await assert.rejects(
      cli(join(folder, 'nothing'), '--output', output),
      (error: { code: number; stderr: string }) => {
        assert.equal(error.code, 1);
        assert.match(error.stderr, /ENOENT/);
        assert.ok(!error.stderr.includes('    at '));
        return true;
      },
    );
    await assert.rejects(cli(), /Usage/);
  });
});
