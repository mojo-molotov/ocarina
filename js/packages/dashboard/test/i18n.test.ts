import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { promisify } from 'node:util';
import { buildDashboard } from '../dist/index.js';
import {
  checkLocale,
  clientScriptWithI18n,
  createI18n,
  defaultI18n,
  directionOf,
  EN_CATALOG,
  formatLocaleReport,
  inspectCatalog,
  LocaleError,
  type MessageKey,
  resolveLocale,
  validateCatalog,
} from '../dist/i18n.js';
import { formatIcu, IcuSyntaxError, inspectIcu, parseIcu } from '../dist/icu.js';
import { parseManifest } from '../dist/manifest.js';
import { renderPage } from '../dist/page.js';
import { resolveTheme } from '../dist/theme.js';

const at = (s: number): string => new Date(Date.UTC(2026, 0, 31, 10, 0, s)).toISOString();
const lex = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

const cli = (...args: string[]): Promise<{ stdout: string; stderr: string }> =>
  promisify(execFile)(process.execPath, [join(import.meta.dirname, '../dist/cli.js'), ...args]);

const sampleRun = (id = 'run-2'): Record<string, unknown> => ({
  schema_version: 1,
  run: {
    run_id: id,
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

/** Build a valid catalog for a locale with extra plural categories (e.g. ar, pl) based on en.json. */
function makeLocaleCatalog(locale: string): Record<string, string> {
  const cats = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
  const extraCats = cats.filter((c) => c !== 'one' && c !== 'other');
  const out: Record<string, string> = {};
  for (const [key, pattern] of Object.entries(EN_CATALOG)) {
    // Inject extra CLDR plural categories right before `other {` in every plural block.
    out[key] =
      extraCats.length === 0
        ? pattern
        : pattern.replaceAll(/other \{/g, (m) => {
            if (!pattern.includes(', plural,')) return m;
            // Only expand inside plural blocks, not select blocks.
            return m;
          });
  }
  if (extraCats.length === 0) return out;
  // Insert missing categories cleanly by rewriting each plural's `one {…}` / `other {…}` block.
  for (const [key, pattern] of Object.entries(EN_CATALOG)) {
    const info = inspectIcu(pattern);
    if (info.plurals.length === 0) continue;
    let rewritten = pattern;
    const variables = new Set<string>(info.plurals.map((p: { variable: string }) => p.variable));
    for (const variable of variables) {
      const marker = `{${variable}, plural, `;
      const addition = extraCats.map((cat) => `${cat} {#}`).join(' ');
      rewritten = rewritten.replaceAll(marker, `${marker}${addition} `);
    }
    out[key] = rewritten;
  }
  return out;
}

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

    // Polish uses one (1), few (2-4, 22-24), many (0, 5-21).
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

  it('inspects variables, plurals, and selects', () => {
    const info = inspectIcu(
      '{hasLead, select, yes {{failed, plural, =0 {none} one {# test failed out of {total}} other {# tests failed out of {total}}}} other {}}',
    );
    assert.deepEqual([...info.variables].toSorted(lex), ['failed', 'hasLead', 'total']);
    assert.equal(info.plurals.length, 1);
    assert.equal(info.plurals[0]?.variable, 'failed');
    assert.deepEqual([...(info.plurals[0]?.categories ?? [])].toSorted(lex), [
      '=0',
      'one',
      'other',
    ]);
    assert.equal(info.selects.length, 1);
    assert.equal(info.selects[0]?.variable, 'hasLead');
    assert.deepEqual([...(info.selects[0]?.keys ?? [])].toSorted(lex), ['other', 'yes']);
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

describe('i18n catalog and strict validation', () => {
  it('validates bundled en.json and fr.json with zero errors and zero warnings', async () => {
    const warnings: string[] = [];
    const warn = (m: string): void => {
      warnings.push(m);
    };
    const keys = Object.keys(EN_CATALOG) as MessageKey[];
    assert.ok(keys.length > 100);
    validateCatalog('en', EN_CATALOG, 'en.json', warn);
    const fr = await resolveLocale('fr', warn);
    assert.equal(fr.locale, 'fr');
    assert.equal(fr.dir, 'ltr');
    assert.deepEqual(warnings, []);
  });

  it('detects text direction automatically and supports manual rtl override', () => {
    assert.equal(directionOf('en'), 'ltr');
    assert.equal(directionOf('fr'), 'ltr');
    assert.equal(directionOf('ar'), 'rtl');
    assert.equal(directionOf('he'), 'rtl');
    assert.equal(directionOf('fa'), 'rtl');
    assert.equal(directionOf('en', true), 'rtl');
    assert.equal(directionOf('fr', true), 'rtl');
    assert.equal(directionOf('ar', false), 'ltr');
  });

  it('rejects invalid shapes, nested objects, empty strings, and partial catalogs', () => {
    assert.throws(
      () => validateCatalog('fr', ['not', 'an', 'object'], 'fr.json'),
      (err: unknown) =>
        err instanceof LocaleError &&
        /must be a flat JSON object mapping message keys to strings \(got array\)/.test(
          err.message,
        ),
    );
    assert.throws(
      () => validateCatalog('fr', null, 'fr.json'),
      (err: unknown) => err instanceof LocaleError && /\(got null\)/.test(err.message),
    );
    assert.throws(
      () =>
        validateCatalog(
          'en',
          { ...EN_CATALOG, verdict: { title: 'nested' }, 'nav.tests': 42, 'nav.graphs': '   ' },
          'bad.json',
        ),
      (err: unknown) =>
        err instanceof LocaleError &&
        /nested objects are not supported; use flat dotted keys such as "verdict\./.test(
          err.message,
        ) &&
        /key "nav\.tests": must be a string \(got number\)/.test(err.message) &&
        /key "nav\.graphs": must be a non-empty string/.test(err.message),
    );
    // Partial catalog (missing a key) must break the build with no fallback to English.
    const partial = { ...EN_CATALOG } as Record<string, string>;
    delete partial['nav.graphs'];
    assert.throws(
      () => validateCatalog('en', partial, 'partial.json'),
      (err: unknown) =>
        err instanceof LocaleError &&
        /\[Missing keys\] \(1\)/.test(err.message) &&
        /key "nav\.graphs": missing required key/.test(err.message),
    );

    // Empty object aggregates missing keys cleanly with prefix summary.
    const emptyReport = formatLocaleReport(inspectCatalog('en', {}, 'empty.json'));
    assert.match(emptyReport, /\[Missing keys\]/);
    assert.match(emptyReport, /more missing keys/);
  });

  it('aggregates errors across all categories in a single report and suggests typo fixes', () => {
    const broken: Record<string, unknown> = {
      ...EN_CATALOG,
      verdict: { nested: true },
      'nav.test': 'typo key',
      // Unknown variable + missing required variable
      'verdict.title.failed':
        '{failed, plural, one {# test failed out of {totaux}} other {# tests failed out of {totaux}}}',
      // Unknown select branch ("oui") + missing "yes" branch
      'story.steps.stepContext': '{hasText, select, oui {Step {step}: {text}} other {Step {step}}}',
      // Missing plural on a pluralized key
      'tests.row.warningCount': '{count} warnings',
      // Invalid ICU syntax
      'nav.tests': 'Tests {unclosed',
    };
    delete broken['nav.graphs'];
    assert.throws(
      () => validateCatalog('en', broken, 'broken.json'),
      (err: unknown) =>
        err instanceof LocaleError &&
        err.issues.length >= 8 &&
        /\[Format & structure\]/.test(err.message) &&
        /\[Missing keys\]/.test(err.message) &&
        /\[ICU syntax\]/.test(err.message) &&
        /\[Variables\]/.test(err.message) &&
        /\[Select branches\]/.test(err.message) &&
        /\[Plural categories\]/.test(err.message) &&
        /\[Unknown keys \(warnings\)\]/.test(err.message) &&
        /did you mean "nav\.tests"\?/.test(err.message) &&
        /unknown variable "\{totaux\}" \(allowed: \{failed\}, \{total\}\)/.test(err.message) &&
        /missing required variable "\{total\}"/.test(err.message) &&
        /select "hasText" has unknown branch "oui" \(allowed: other, yes\)/.test(err.message) &&
        /select "hasText" is missing branch "yes"/.test(err.message) &&
        /missing plural for "\{count\}"/.test(err.message) &&
        /key "nav\.tests": Expected "," or "\}" after "unclosed"/.test(err.message),
    );

    // French requires `one`, `many`, `other` — missing `many` must be rejected.
    assert.throws(
      () => validateCatalog('fr', EN_CATALOG, 'fr-missing-many.json'),
      (err: unknown) =>
        err instanceof LocaleError &&
        /missing required category "many" for locale "fr"/.test(err.message),
    );

    // Polish requires `one`, `few`, `many`, `other`.
    assert.throws(
      () => validateCatalog('pl', EN_CATALOG, 'pl.json'),
      (err: unknown) =>
        err instanceof LocaleError &&
        /missing required categories "few", "many" for locale "pl"/.test(err.message),
    );
  });

  it('warns on unknown keys when everything else is valid, and rejects bad locale tags', async () => {
    const warnings: string[] = [];
    const i18n = validateCatalog(
      'en',
      { ...EN_CATALOG, 'legacy.obsoleteKey': 'unused' },
      'en-extra.json',
      (m) => warnings.push(m),
    );
    assert.equal(i18n.locale, 'en');
    assert.deepEqual(warnings, ['en-extra.json: unknown key "legacy.obsoleteKey" (ignored)']);

    assert.throws(
      () => validateCatalog('not_a_locale_tag!!!', EN_CATALOG, 'bad.json'),
      (err: unknown) => err instanceof LocaleError && /invalid BCP 47 locale tag/.test(err.message),
    );

    const okCheck = await checkLocale('fr');
    assert.equal(okCheck.errors.length, 0);
    assert.equal(okCheck.dir, 'ltr');
    assert.match(formatLocaleReport(okCheck), /fr\.json: OK \(locale "fr", direction: ltr/);
  });

  it('embeds only client-referenced keys into the browser runtime script and escapes script tags', async () => {
    const icuJs = await readFile(new URL('../dist/icu.js', import.meta.url), 'utf8');
    const clientJs = await readFile(new URL('../dist/client/main.js', import.meta.url), 'utf8');
    const bundled = clientScriptWithI18n(icuJs, clientJs, defaultI18n);
    assert.match(bundled, /"filters\.scope\.showMatching":/);
    assert.match(bundled, /"timeline\.slow\.showAll":/);
    assert.doesNotMatch(bundled, /"banner\.olderRun":/);
    assert.doesNotMatch(bundled, /"history\.recurringFlaky":/);

    const xssI18n = createI18n('en', {
      ...EN_CATALOG,
      'filters.scope.showMatching': 'Show </SCRIPT><img src=x>',
    });
    const safeBundled = clientScriptWithI18n(icuJs, clientJs, xssI18n);
    assert.doesNotMatch(safeBundled, /<\/script/i);
    assert.match(safeBundled, /\\u003c\/SCRIPT>/);
  });

  it('renders an English page with lang, dir, Intl units, and no unresolved placeholders', () => {
    const manifest = parseManifest(sampleRun('run-2'));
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
    assert.match(bodyOnly, /<html lang="en" dir="ltr">/);
    assert.match(bodyOnly, /1 test failed out of 2/);
    assert.match(bodyOnly, /1 more failure \(was 0, now 1\) \(2\.0 sec faster\)\./);
    assert.match(bodyOnly, /1 test passed without issues/);
    assert.match(bodyOnly, /Ran in firefox via playwright, 2 workers, headless\./);
    assert.doesNotMatch(bodyOnly, /\{[a-z_]+(?:,\s*(?:plural|select))?[^}]*\}/);
  });

  it('formats numbers via Intl in ICU variables and non-Latin digit locales while preserving data-n', () => {
    const arEg = validateCatalog('ar-EG', makeLocaleCatalog('ar-EG'), 'ar-EG.json');
    assert.equal(arEg.t('filters.shown', { shown: 12, total: 1200 }), '١٢ of ١٬٢٠٠ shown');

    const manifest = parseManifest(sampleRun('run-2'));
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
            total: 1200,
            passed: 1198,
            failed: 2,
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
            total: 1200,
            passed: 1200,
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
      i18n: arEg,
    });
    assert.match(html, /data-n="1198"[^>]*>\s*١٬١٩٨\s*<\/td>/);
    assert.match(html, /data-n="2"[^>]*>\s*٢\s*<\/td>/);
  });
});

describe('build and CLI locale integration', () => {
  let folder: string;
  let output: string;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'ocarina-i18n-'));
    output = join(folder, 'site');
    await mkdir(join(folder, 'runs'));
  });

  afterEach(() => rm(folder, { recursive: true }));

  it('builds a French dashboard via API and CLI, and supports RTL Arabic catalogs from file', async () => {
    const runFile = join(folder, 'runs', 'run.json');
    await writeFile(runFile, JSON.stringify(sampleRun()));

    await buildDashboard({ inputs: [runFile], output, locale: 'fr' });
    const frHtml = await readFile(join(output, 'index.html'), 'utf8');
    const frNoAssets = frHtml
      .replace(/<style>[\s\S]*?<\/style>/g, '')
      .replace(/<script[\s\S]*?<\/script>/g, '');
    assert.match(frNoAssets, /<html lang="fr" dir="ltr">/);
    assert.match(frNoAssets, /1 test en échec sur 2/);
    assert.match(frNoAssets, /Copier l&#39;erreur/);
    assert.match(frNoAssets, /JSON brut/);
    assert.doesNotMatch(frNoAssets, /\{[a-z_]+(?:,\s*(?:plural|select))?[^}]*\}/);

    // Custom RTL Arabic catalog file
    const arFile = join(folder, 'ar.json');
    const arCatalog = makeLocaleCatalog('ar');
    arCatalog['verdict.rawJson'] = 'بيانات JSON';
    await writeFile(arFile, JSON.stringify(arCatalog));

    const arOut = join(folder, 'site-ar');
    await buildDashboard({ inputs: [runFile], output: arOut, locale: arFile });
    const arHtml = await readFile(join(arOut, 'index.html'), 'utf8');
    assert.match(arHtml, /<html lang="ar" dir="rtl">/);
    assert.match(arHtml, /بيانات JSON/);
    assert.match(arHtml, /\[dir=rtl\] select,\[dir=rtl\] \.tag-btn/);

    // CLI with --locale fr and forced --rtl true / --rtl false
    const cliOut = join(folder, 'site-cli');
    await cli(runFile, '--output', cliOut, '--locale', 'fr', '--rtl', 'true');
    assert.match(await readFile(join(cliOut, 'index.html'), 'utf8'), /<html lang="fr" dir="rtl">/);

    const arLtrOut = join(folder, 'site-ar-ltr');
    await buildDashboard({ inputs: [runFile], output: arLtrOut, locale: arFile, rtl: false });
    assert.match(
      await readFile(join(arLtrOut, 'index.html'), 'utf8'),
      /<html lang="ar" dir="ltr">/,
    );

    // CLI rejects invalid --rtl value
    await assert.rejects(
      cli(runFile, '--output', cliOut, '--rtl', 'maybe'),
      (err: unknown) =>
        err instanceof Error &&
        'stderr' in err &&
        /--rtl must be true or false/.test(String((err as { stderr: unknown }).stderr)),
    );

    // CLI --check-locale validates without building
    const okCli = await cli('--check-locale', 'fr');
    assert.match(okCli.stdout, /fr\.json: OK \(locale "fr", direction: ltr/);

    const forcedCheck = await cli('--check-locale', arFile, '--rtl', 'false');
    assert.match(forcedCheck.stdout, /OK \(locale "ar", direction: ltr \(forced\)/);

    const brokenFile = join(folder, 'broken.json');
    const brokenObj: Record<string, unknown> = {
      ...EN_CATALOG,
      'nav.test': 'typo',
      'verdict.title.failed': '{failed, plural, one {# {bad}} other {# {bad}}}',
    };
    delete brokenObj['nav.graphs'];
    await writeFile(brokenFile, JSON.stringify(brokenObj));
    await assert.rejects(
      cli('--check-locale', brokenFile),
      (err: unknown) =>
        err instanceof Error &&
        'stderr' in err &&
        /\[Missing keys\]/.test(String((err as { stderr: unknown }).stderr)) &&
        /\[Variables\]/.test(String((err as { stderr: unknown }).stderr)) &&
        /\[Unknown keys \(warnings\)\]/.test(String((err as { stderr: unknown }).stderr)) &&
        !/at (?:Object|Module|async)/.test(String((err as { stderr: unknown }).stderr)),
    );

    // CLI --help and -h work and document all locale/RTL options
    for (const flag of ['--help', '-h']) {
      const helpRes = await cli(flag);
      assert.match(helpRes.stdout, /--locale/);
      assert.match(helpRes.stdout, /--rtl <true\|false>/);
      assert.match(helpRes.stdout, /--check-locale/);
    }

    // CLI with malformed JSON file fails cleanly without touching output
    const badFile = join(folder, 'it.json');
    await writeFile(badFile, '{ not json');
    const badOut = join(folder, 'site-bad');
    await assert.rejects(
      cli(runFile, '--output', badOut, '--locale', badFile),
      (err: unknown) =>
        err instanceof Error &&
        'stderr' in err &&
        /not valid JSON/.test(String((err as { stderr: unknown }).stderr)) &&
        !/at (?:Object|Module|async)/.test(String((err as { stderr: unknown }).stderr)),
    );
  });
});
