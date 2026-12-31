// Draws the demos again from the runs they hold, and writes their "Index of" page.
//
//   (cd js && npm ci --ignore-scripts && npm run build)
//   node demos/build.mjs
//
// The demos are frozen: run this only when a change of the dashboard deserves to be shown.
import { readFile, writeFile } from 'node:fs/promises';
import { buildDashboard } from '../js/packages/dashboard/dist/index.js';

const NOTE =
  'Demo: real runs of an Ocarina example, edited to show every result. Frozen: they are never run again.';
const DEMOS = [
  ['cura-selenium', 'A medical appointment site, with Selenium'],
  ['igoristan-playwright', 'The Igoristan, with Playwright'],
  ['igoristan-selenium', 'The Igoristan, with Selenium'],
];

const warn = (message) => console.warn(`Warning: ${message}`);
const count = (kind, n, label = kind) =>
  n === 0 ? '' : `<span class="count ${kind}">${n} ${label}</span>`;

const rows = [];
for (const [name, description] of DEMOS) {
  const output = new URL(`${name}/`, import.meta.url);
  await buildDashboard({ inputs: [], output: decodeURIComponent(output.pathname), keep: 'all', note: NOTE, warn });
  const { runs } = JSON.parse(await readFile(new URL('reports.json', output), 'utf8'));
  const { started_at: date, summary: s } = runs[0];
  rows.push(`<tr>
<td><a href="${name}/">${name}/</a><span class="muted">${description}</span></td>
<td>${date.slice(0, 16).replace('T', ' ')} (UTC)</td>
<td>${count('passed', s.passed)}${count('failed', s.failed)}${count('skipped', s.skipped)}</td>
<td>${count('flaky', s.flaky)}${count('crash', s.crashed, s.crashed === 1 ? 'browser crash' : 'browser crashes')}${count('warning', s.warned, 'with warnings')}</td>
<td>${runs.length}</td>
</tr>`);
}

await writeFile(
  new URL('index.html', import.meta.url),
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ocarina dashboard demos</title>
<style>
:root { color-scheme: light dark; --ink: #1d1f21; --muted: #6a6f75; --rule: #c9ccd1; --link: #0b57d0; --passed: #1a7f37; --failed: #cf222e; --skipped: #6e7781; --flaky: #8a4607; --crash: #4336ad; --warning: #806000; --paper: #fbfbf8; }
@media (prefers-color-scheme: dark) { :root { --ink: #d7dade; --muted: #8b9097; --rule: #3a3e44; --link: #7cacf8; --passed: #3fb950; --failed: #f85149; --skipped: #8b949e; --flaky: #f0b356; --crash: #afa6fb; --warning: #e7cf4e; --paper: #16181b; } }
* { box-sizing: border-box; }
body { margin: 0; padding: 32px 16px; background: var(--paper); color: var(--ink); font: 14px/1.6 ui-monospace, 'SF Mono', Menlo, Consolas, monospace; }
main { max-width: 1100px; margin: 0 auto; }
h1 { font-size: 20px; font-weight: 600; margin: 0 0 16px; overflow-wrap: anywhere; }
a { color: var(--link); text-decoration: none; }
a:hover, a:focus-visible { text-decoration: underline; }
.scroll { overflow-x: auto; margin: 16px 0; }
table { border-collapse: collapse; width: max-content; min-width: 100%; }
th, td { padding: 6px 24px 6px 0; text-align: left; vertical-align: top; white-space: nowrap; }
th { font-weight: 600; color: var(--muted); border-bottom: 1px solid var(--rule); }
.muted { color: var(--muted); }
td .muted, .count { display: block; }
.count::before { content: '●'; margin-right: 6px; }
${['passed', 'failed', 'skipped', 'flaky', 'crash', 'warning'].map((k) => `.${k}::before { color: var(--${k}); }`).join('\n')}
</style>
</head>
<body>
<main>
<h1>Index of /ocarina/demos/</h1>
<p>What <a href="https://github.com/mojo-molotov/ocarina/tree/main/js/packages/dashboard">@ocarina/dashboard</a> makes of a run. These are demos: real runs, edited to show every result, then frozen.</p>
<div class="scroll">
<table>
<thead><tr><th>Name</th><th>Last run</th><th>Results</th><th>Worth a look</th><th>Runs</th></tr></thead>
<tbody>
${rows.join('\n')}
</tbody>
</table>
</div>
<p><a href="../">../</a></p>
</main>
</body>
</html>
`,
);
