import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, test } from 'node:test';
import { promisify } from 'node:util';
import { buildDashboard } from '../dist/index.js';
import { flakyTests } from '../dist/build.js';
import { duration, html, utc } from '../dist/html.js';
import { parseManifest, summarize } from '../dist/manifest.js';
import { contrastProblems, resolveTheme, themeCss } from '../dist/theme.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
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
  log_excerpt: '\u001b[31mred line\u001b[0m',
});

const aRun = (id: string, tests: object[], startedAt: string | null = at(0)): object => ({
  schema_version: 1,
  run: { run_id: id, started_at: startedAt, finished_at: at(9), duration_s: 9, browser: 'firefox' },
  campaigns: [{ name: 'Campaign', suites: [{ name: 'Suite', tests }] }],
});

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

describe('manifest', () => {
  test('says where a wrong field is', () => {
    const wrong = aRun('r', [aTest('ok'), aTest('bad', { status: 'maybe' })]);
    assert.throws(() => parseManifest(wrong, 'x.json'), /suites\[0\]\.tests\[1\]\.status must be/);
  });

  test('refuses another schema, and a run id that is a path', () => {
    assert.throws(
      () => parseManifest({ ...aRun('r', []), schema_version: 2 }),
      /this version reads 1/,
    );
    for (const id of ['../up', 'a/b', '', '..']) {
      assert.throws(() => parseManifest(aRun(id, [])), /run_id can only have/);
    }
  });

  test('counts the flaky tests and the crashes apart', () => {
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
  test('escapes what comes from the tests', async () => {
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

  test('never turns an unknown value into 0', async () => {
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

  test('shows the attempts, without the colors of the terminal', async () => {
    const flaky = aTest('t', { flaky: true, retried: true, retries: [retry('app_or_test')] });
    await buildDashboard({ inputs: [await save(aRun('r', [flaky]))], output });
    const page = await read('index.html');
    assert.match(page, /Attempt 1[\s\S]*SlowPageError[\s\S]*>red line<[\s\S]*Attempt 2/);
  });

  test('formats dates and durations', () => {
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
  const shot = (path: string): object => ({ path, at: at(1), attempt: 1, step: 1 });

  test('copies the images only, once each, and reports what is missing', async () => {
    await writeFile(join(folder, 'a.png'), PNG);
    await writeFile(join(folder, 'same.png'), PNG);
    await writeFile(join(folder, 'secret.png'), 'API_KEY=1234');
    const input = await save(
      aRun('r', [
        aTest('t', {
          screenshots: ['a', 'same', 'secret', 'gone'].map((n) => shot(`../${n}.png`)),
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

  test('keeps the previous runs, removes the oldest and its images', async () => {
    for (const day of [1, 2, 3]) {
      await writeFile(join(folder, 'a.png'), Buffer.concat([PNG, Buffer.from([day])]));
      const run = aRun(
        `run-${String(day)}`,
        [aTest('t', { screenshots: [shot('../a.png')] })],
        at(day),
      );
      await buildDashboard({ inputs: [await save(run)], output, keep: 2 });
    }
    assert.deepEqual((await readdir(join(output, 'runs'))).sort(), ['run-2', 'run-3']);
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

  test('building the same run twice changes nothing', async () => {
    const input = await save(aRun('r', [aTest('t')]));
    await buildDashboard({ inputs: [input], output });
    const before = await read('index.html');
    const { runs } = await buildDashboard({ inputs: [input], output });
    assert.equal(runs.length, 1);
    assert.equal(await read('index.html'), before);
  });

  test("never writes into a folder that isn't its own", async () => {
    await mkdir(output);
    await writeFile(join(output, 'thesis.txt'), 'mine');
    const input = await save(aRun('r', [aTest('t')]));
    await assert.rejects(buildDashboard({ inputs: [input], output }), /not a dashboard/);
    assert.deepEqual(await readdir(output), ['thesis.txt']);
  });

  test('a wrong manifest leaves the site as it was', async () => {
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

  test('shows the warnings of a green test, and marks them in a log', async () => {
    const warned = aTest('green', {
      warnings: [{ message: 'Refused <once>\nLife: 1/9', at: at(1), attempt: 1, step: 1 }],
    });
    const log = '[x] ✅  opened\n[x] ⚠️  refused\nLife: 1/9\n[x] ✅  sent';
    const retried = aTest('red', { retries: [{ ...retry('app_or_test'), log_excerpt: log }] });
    // A manifest from before the warnings.
    const old = aTest('old', { warnings: undefined });
    await buildDashboard({ inputs: [await save(aRun('r', [warned, retried, old]))], output });
    const page = await read('index.html');
    assert.match(page, /<h2>Warnings<\/h2>/);
    assert.match(page, /Refused &lt;once&gt;/);
    assert.match(page, /data-views="passed warned"/);
    assert.equal(page.match(/<mark class="warning">/g)?.length, 2);
    assert.doesNotMatch(page, /<mark[^>]*>[^<]*(opened|sent)/);
  });
  test('ranks the flaky tests over the runs where they ran', () => {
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
  test('the default one is readable in both modes', () => {
    assert.deepEqual(contrastProblems(resolveTheme()), []);
  });

  test('changes what is given, and reports a text that is hard to read', () => {
    const theme = resolveTheme({ title: 'Shop', light: { muted: '#cccccc' }, radius: '0' });
    assert.match(themeCss(theme), /--oc-muted:#cccccc/);
    assert.equal(theme.dark.muted, resolveTheme().dark.muted);
    assert.ok(contrastProblems(theme).some((problem) => problem.startsWith('light: muted on bg')));
  });

  test('refuses what could break out of the CSS, and typos', () => {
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
  const cli = (...args: string[]): Promise<{ stdout: string; stderr: string }> =>
    promisify(execFile)(process.execPath, [join(import.meta.dirname, '../dist/cli.js'), ...args]);

  test('builds, and warns about the theme', async () => {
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
    assert.match(await read('index.html'), /<title>The test passed, Shop<\/title>/);
  });

  test('fails with a message, without a stack', async () => {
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
