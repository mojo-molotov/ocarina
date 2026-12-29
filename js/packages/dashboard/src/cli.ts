#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { buildDashboard } from './build.ts';
import { contrastProblems, resolveTheme, type Theme } from './theme.ts';

const HELP = `Usage: ocarina-dashboard [manifests...] --output <folder>

  [manifests...]     Run manifests of Ocarina, or folders of them.
                     None: draw the site again from the runs it holds
  --output <folder>  Where the site goes. Its previous runs are kept
  --theme <file>     JSON file: title, light, dark, fonts, radius
  --keep <n>         Number of runs to keep (default: 20)
  --note <text>      A sentence at the top of every page
  --no-copy-badges   Leave [COPY 1] in the names, instead of an icon and a number
  --help             Show this help
`;

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      output: { type: 'string' },
      theme: { type: 'string' },
      keep: { type: 'string', default: '20' },
      note: { type: 'string' },
      'no-copy-badges': { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  });
  if (values.help) {
    process.stdout.write(HELP);
    return;
  }
  if (values.output === undefined) throw new Error(HELP);
  const warn = (message: string): void => {
    process.stderr.write(`Warning: ${message}\n`);
  };
  const theme =
    values.theme === undefined ? {} : (JSON.parse(await readFile(values.theme, 'utf8')) as Theme);
  for (const problem of contrastProblems(resolveTheme(theme))) {
    warn(`hard to read, below 4.5 (${problem})`);
  }
  const { runs, index } = await buildDashboard({
    inputs: positionals,
    output: values.output,
    theme,
    keep: Number(values.keep),
    copyBadges: !values['no-copy-badges'],
    ...(values.note === undefined ? {} : { note: values.note }),
    warn,
  });
  process.stdout.write(`${index} (${String(runs.length)} ${runs.length === 1 ? 'run' : 'runs'})\n`);
}

try {
  await main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
