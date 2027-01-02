#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { buildDashboard, DEFAULT_KEEP, type Limit } from './build.ts';
import { checkLocale, formatLocaleReport } from './i18n.ts';
import { contrastProblems, resolveTheme, type Theme } from './theme.ts';

const HELP = `Usage: ocarina-dashboard [manifests...] --output <folder>
       ocarina-dashboard --check-locale <name> [--rtl <true|false>]

  [manifests...]         Run manifests of Ocarina, or folders of them.
                         None: draw the site again from the runs it holds
  --output <folder>      Where the site goes. Its previous runs are kept
  --theme <file>         JSON file: title, light, dark, fonts, radius
  --locale <name>        Built-in locale (en, fr) or path to a JSON translation file
  --rtl <true|false>     Force RTL (true) or LTR (false). Default: automatic from locale
  --check-locale <name>  Validate a translation file (or built-in locale) without building
  --keep <n>             Number of runs to keep, or all (default: ${String(DEFAULT_KEEP)})
  --keep-days <n>        Also remove the runs older than n days, or all to stop
  --keep-mb <n>          Also remove the oldest runs until the site is at most n MB, or all to stop
                         The site remembers these three limits
  --note <text>          A sentence at the top of every page
  --no-copy-badges       Leave [COPY 1] in the names, instead of an icon and a number
  -h, --help             Show this help
`;

const limit = (text: string | undefined): Limit | undefined =>
  text === undefined || text === 'all' ? text : Number(text);

const parseRtl = (value: string | undefined): boolean | undefined => {
  if (value === undefined) return undefined;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new Error(`--rtl must be true or false (got "${value}")`);
};

const warn = (message: string): void => {
  process.stderr.write(`Warning: ${message}\n`);
};

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      output: { type: 'string' },
      theme: { type: 'string' },
      locale: { type: 'string' },
      rtl: { type: 'string' },
      'check-locale': { type: 'string' },
      keep: { type: 'string' },
      'keep-days': { type: 'string' },
      'keep-mb': { type: 'string' },
      note: { type: 'string' },
      'no-copy-badges': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    process.stdout.write(HELP);
    return;
  }
  const rtl = parseRtl(values.rtl);
  if (values['check-locale'] !== undefined) {
    const result = await checkLocale(values['check-locale'], rtl);
    const report = `${formatLocaleReport(result)}\n`;
    if (result.errors.length > 0) {
      process.stderr.write(report);
      process.exitCode = 1;
    } else {
      process.stdout.write(report);
    }
    return;
  }
  if (values.output === undefined) throw new Error(HELP);
  const theme =
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- resolveTheme checks it
    values.theme === undefined ? {} : (JSON.parse(await readFile(values.theme, 'utf8')) as Theme);
  for (const problem of contrastProblems(resolveTheme(theme))) {
    warn(`hard to read, below 4.5 (${problem})`);
  }
  const { runs, removed, index } = await buildDashboard({
    inputs: positionals,
    output: values.output,
    theme,
    ...(values.locale === undefined ? {} : { locale: values.locale }),
    ...(rtl === undefined ? {} : { rtl }),
    keep: limit(values.keep),
    keepDays: limit(values['keep-days']),
    keepMb: limit(values['keep-mb']),
    copyBadges: !values['no-copy-badges'],
    ...(values.note === undefined ? {} : { note: values.note }),
    warn,
  });
  const count = `${String(runs.length)} ${runs.length === 1 ? 'run' : 'runs'}`;
  const gone = removed === 0 ? '' : `, ${String(removed)} removed`;
  process.stdout.write(`${index} (${count}${gone})\n`);
}

try {
  await main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
