import { beforeEach, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';

import { inspect } from './doc-gardener.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const PAGE = 'docs/using-ocarina-with-ai.md';
const SKILL = 'ai/skills/pick-logs/SKILL.md';
let copy = '';

/* Each test breaks one thing in a copy of the real files. */
beforeEach(() => {
  copy = fs.mkdtempSync(path.join(os.tmpdir(), 'doc-gardener-'));
  fs.cpSync(path.join(ROOT, 'ai'), path.join(copy, 'ai'), { recursive: true });
  for (const file of [PAGE, 'docs/fr/using-ocarina-with-ai.md']) {
    fs.mkdirSync(path.dirname(path.join(copy, file)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, file), path.join(copy, file));
  }
});

afterEach(() => fs.rmSync(copy, { recursive: true }));

function change(file: string, from: string | RegExp, to: string): void {
  const before = fs.readFileSync(path.join(copy, file), 'utf8');
  const after = before.replace(from, () => to);
  assert.notEqual(after, before, `nothing to change in ${file}`);
  fs.writeFileSync(path.join(copy, file), after);
}

async function errors(): Promise<string[]> {
  const findings = await inspect(copy);
  assert.ok(findings.every(({ fix }) => fix.length > 10));
  return findings.map(({ rule, file }) => `${rule} ${file}`);
}

function append(file: string, text: string): void {
  fs.appendFileSync(path.join(copy, file), `\n${text}\n`);
}

test('the repository has no error', async () => {
  assert.deepEqual(await errors(), []);
});

const broken: [string, string, () => void][] = [
  ['a missing reference', `ORPHAN_REFERENCE ${SKILL}`, () => append(SKILL, 'See `references/nothing.md`.')],
  [
    'a reference that nothing mentions',
    'ORPHAN_REFERENCE ai/skills/setup-environment/references/lost.md',
    () => fs.writeFileSync(path.join(copy, 'ai/skills/setup-environment/references/lost.md'), '# Lost')
  ],
  ['a skill over 8 KB', `SKILL_OVER_CODEX_CAP ${SKILL}`, () => append(SKILL, 'word '.repeat(9_000))],
  ['a default context over 32 KB', 'CONTEXT_CAP ai/CLAUDE.selenium.md', () => append('ai/CLAUDE.selenium.md', 'word '.repeat(2000))],
  ['a dead skill name', `DEAD_CROSS_REF ${SKILL}`, () => append(SKILL, 'Then `review-nothing`.')],
  ['a dead skill link', 'DEAD_CROSS_REF ai/skills/README.md', () => append('ai/skills/README.md', '[x](nothing/SKILL.md)')],
  ['a Claude tool between backticks', `CLAUDE_TOOL_REFS ${SKILL}`, () => append(SKILL, 'Call `Grep`.')],
  ['a Claude tool in a sentence', `CLAUDE_TOOL_PROSE ${SKILL}`, () => append(SKILL, 'Use the Read tool.')],
  ['too many directives', `OVER_CONSTRAINED ${SKILL}`, () => append(SKILL, 'NEVER '.repeat(16))],
  ['a name that differs from the directory', `FRONTMATTER_QUALITY ${SKILL}`, () => change(SKILL, 'name: pick-logs', 'name: pick-log')],
  ['a description without a trigger', `FRONTMATTER_QUALITY ${SKILL}`, () => change(SKILL, /\bUse when\b/, 'Good for')],
  ['a description that is too long', `FRONTMATTER_QUALITY ${SKILL}`, () => change(SKILL, /\bUse when\b/, `${'long '.repeat(70)}Use when`)],
  ['a header that is not YAML', `FRONTMATTER_QUALITY ${SKILL}`, () => change(SKILL, 'name: pick-logs', 'name: pick-logs\nbad: a: b')],
  ['a wrong count', `STALE_COUNTS ${PAGE}`, () => change(PAGE, '### Pick (3)', '### Pick (4)')],
  ['a wrong number of families', `STALE_COUNTS ${PAGE}`, () => change(PAGE, /\w+ families\./, 'Nine families')]
];

for (const [name, expected, damage] of broken) {
  test(`finds ${name}`, async () => {
    damage();
    assert.deepEqual(await errors(), [expected]);
  });
}

test('finds a skill missing from the three lists', async () => {
  fs.cpSync(path.join(copy, 'ai/skills/pick-logs'), path.join(copy, 'ai/skills/pick-videos'), { recursive: true });
  change('ai/skills/pick-videos/SKILL.md', 'name: pick-logs', 'name: pick-videos');
  assert.deepEqual(await errors(), ['STALE_COUNTS ai/skills/README.md', `STALE_COUNTS ${PAGE}`, 'STALE_COUNTS docs/fr/using-ocarina-with-ai.md']);
});

test('accepts the reference of another skill named beside it', async () => {
  append(SKILL, 'See `references/user-shell-hand-off.md` in the `setup-environment` skill.');
  assert.deepEqual(await errors(), []);
});
