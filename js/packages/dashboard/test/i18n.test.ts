import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import {
  clientScriptWithI18n,
  createI18n,
  defaultI18n,
  EN_CATALOG,
  type MessageKey,
} from '../dist/i18n.js';
import { formatIcu, IcuSyntaxError, inspectIcu, parseIcu } from '../dist/icu.js';
import { parseManifest } from '../dist/manifest.js';
import { renderPage } from '../dist/page.js';
import { resolveTheme } from '../dist/theme.js';

const at = (s: number): string => new Date(Date.UTC(2026, 0, 31, 10, 0, s)).toISOString();
const lex = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

describe('icu', () => {
  it('interpolates variables and preserves natural apostrophes', () => {
    assert.equal(formatIcu('Hello {name}!', { name: 'Ocarina' }), 'Hello Ocarina!');
    assert.equal(formatIcu("What's new in {name}?", { name: 'v0.4' }), "What's new in v0.4?");
    assert.equal(formatIcu("L''erreur '{raw}' et {x}", { x: 2 }), "L'erreur {raw} et 2");
  });

  it('handles plural categories per locale and exact matches', () => {
    const pattern = '{n, plural, =0 {none} one {# item} few {# items-few} other {# items}}';
    assert.equal(formatIcu(pattern, { n: 0 }, 'en'), 'none');
    assert.equal(formatIcu(pattern, { n: 1 }, 'en'), '1 item');
    assert.equal(formatIcu(pattern, { n: 2 }, 'en'), '2 items');

    // French treats 0 and 1 as "one"; English treats 0 as "other".
    const frPattern = '{n, plural, one {# test} other {# tests}}';
    assert.equal(formatIcu(frPattern, { n: 0 }, 'fr'), '0 test');
    assert.equal(formatIcu(frPattern, { n: 0 }, 'en'), '0 tests');

    // Polish uses one (1), few (2-4, 22-24), many (0, 5-21) -> falls back to other when many omitted.
    const plPattern = '{n, plural, one {# test} few {# testy} many {# testów} other {# testu}}';
    assert.equal(formatIcu(plPattern, { n: 1 }, 'pl'), '1 test');
    assert.equal(formatIcu(plPattern, { n: 2 }, 'pl'), '2 testy');
    assert.equal(formatIcu(plPattern, { n: 5 }, 'pl'), '5 testów');
    assert.equal(formatIcu(plPattern, { n: 22 }, 'pl'), '22 testy');
  });

  it('handles select and nested plural inside select', () => {
    const pattern =
      '{dir, select, more {{count, plural, one {# more failure} other {# more failures}}} other {{count, plural, one {# fewer failure} other {# fewer failures}}}}';
    assert.equal(formatIcu(pattern, { dir: 'more', count: 1 }), '1 more failure');
    assert.equal(formatIcu(pattern, { dir: 'more', count: 3 }), '3 more failures');
    assert.equal(formatIcu(pattern, { dir: 'fewer', count: 1 }), '1 fewer failure');
    assert.equal(formatIcu(pattern, { dir: 'fewer', count: 2 }), '2 fewer failures');
  });

  it('treats # as literal outside plural and allows quoted # inside plural', () => {
    assert.equal(formatIcu('Issue #{id}', { id: 135 }), 'Issue #135');
    assert.equal(formatIcu("{n, plural, one {'#'# item} other {'#'# items}}", { n: 1 }), '#1 item');
  });

  it('inspects variables and plural categories', () => {
    const info = inspectIcu(
      '{failed, plural, =0 {none} one {# test failed out of {total}} other {# tests failed out of {total}}}',
    );
    assert.deepEqual([...info.variables].toSorted(lex), ['failed', 'total']);
    assert.equal(info.plurals.length, 1);
    assert.equal(info.plurals[0]?.variable, 'failed');
    assert.deepEqual([...(info.plurals[0]?.categories ?? [])].toSorted(lex), [
      '=0',
      'one',
      'other',
    ]);
  });

  it('rejects malformed or unsupported ICU patterns', () => {
    for (const bad of [
      '{unclosed',
      'stray }',
      '{123}',
      '{n, selectordinal, one {#st} other {#th}}',
      '{n, number, percent}',
      '{n, plural, one {# item}}',
      '{x, select, a {A}}',
      '{n, plural, one {#} one {#} other {#}}',
      '{n, plural, bogus {#} other {#}}',
      '{a, select, x {{b, select, y {{c, plural, one {#} other {#}}} other {z}}} other {w}}',
    ]) {
      assert.throws(() => parseIcu(bad), IcuSyntaxError, `Expected failure for: ${bad}`);
    }
  });
});

describe('i18n catalog', () => {
  it('parses every entry in en.json without error', () => {
    const keys = Object.keys(EN_CATALOG) as MessageKey[];
    assert.ok(keys.length > 100);
    for (const key of keys) {
      assert.doesNotThrow(() => parseIcu(EN_CATALOG[key]), `Invalid ICU in en.json key "${key}"`);
    }
  });

  it('embeds only client-referenced keys into the browser runtime script', async () => {
    const icuJs = await readFile(new URL('../dist/icu.js', import.meta.url), 'utf8');
    const clientJs = await readFile(new URL('../dist/client/main.js', import.meta.url), 'utf8');
    const bundled = clientScriptWithI18n(icuJs, clientJs, defaultI18n);
    assert.match(bundled, /"filters\.scope\.showMatching":/);
    assert.match(bundled, /"timeline\.slow\.showAll":/);
    // Page-only keys must not bloat the client payload.
    assert.doesNotMatch(bundled, /"banner\.olderRun":/);
    assert.doesNotMatch(bundled, /"history\.recurringFlaky":/);
  });

  it('renders an English page with no unresolved ICU placeholders', () => {
    const manifest = parseManifest({
      schema_version: 1,
      run: {
        run_id: 'run-2',
        started_at: at(0),
        finished_at: at(10),
        duration_s: 10,
        browser: 'firefox',
        adapter: 'playwright',
        workers: 2,
        headless: true,
      },
      campaigns: [
        {
          name: 'Auth',
          suites: [
            {
              name: 'Login',
              tests: [
                {
                  name: 'Invalid password',
                  id: 't1',
                  tags: ['auth'],
                  status: 'failed',
                  step: 2,
                  started_at: at(0),
                  finished_at: at(3),
                  duration_s: 3,
                  error_type: 'AssertionError',
                  error_message: 'wrong message',
                  expected: 'Denied',
                  actual: 'OK',
                  cause: null,
                  retried: false,
                  flaky: false,
                  retries: [],
                  warnings: [],
                  screenshots: [],
                  watcher_emissions: [],
                },
                {
                  name: 'Clean login',
                  id: 't2',
                  tags: ['smoke'],
                  status: 'passed',
                  step: 3,
                  started_at: at(3),
                  finished_at: at(6),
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
                },
              ],
            },
          ],
        },
      ],
    });
    const html = renderPage({
      manifest,
      theme: resolveTheme(),
      root: './',
      runs: [
        {
          run_id: 'run-2',
          started_at: at(0),
          duration_s: 10,
          summary: {
            total: 2,
            passed: 1,
            failed: 1,
            skipped: 0,
            flaky: 0,
            warned: 0,
            crashed: 0,
          },
        },
        {
          run_id: 'run-1',
          started_at: at(0),
          duration_s: 12,
          summary: {
            total: 2,
            passed: 2,
            failed: 0,
            skipped: 0,
            flaky: 0,
            warned: 0,
            crashed: 0,
          },
        },
      ],
      flaky: [],
      script: '',
      i18n: createI18n('en', EN_CATALOG),
    });
    const bodyOnly = html.replace(/<style>[\s\S]*?<\/style>/, '');
    assert.match(bodyOnly, /<html lang="en">/);
    assert.match(bodyOnly, /1 test failed out of 2/);
    assert.match(bodyOnly, /1 more failure \(was 0, now 1\) \(2\.0 s faster\)\./);
    assert.match(bodyOnly, /1 test passed without issues/);
    assert.match(bodyOnly, /Ran in firefox via playwright, 2 workers, headless\./);
    assert.doesNotMatch(bodyOnly, /\{[a-z_]+(?:,\s*(?:plural|select))?[^}]*\}/);
  });
});
