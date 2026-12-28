/* Checks the skills and the pages that list them, without any model.
   `pnpm garden` prints the findings; `--strict` also fails on errors. */
import { format } from 'prettier';
import path from 'node:path';
import fs from 'node:fs';

import { frontmatterField, DESCRIPTION_MAX, SKILL_NAME, oneLine } from '../docs/.vitepress/plugins/well-known.ts';

export type Finding = {
  level: 'warning' | 'error';
  message: string;
  file: string;
  rule: string;
  fix: string;
};

type Skill = { description: string; folder: string; name: string; text: string; file: string };
type Families = Map<string, { count: number | null; names: string[] }>;

const DESCRIPTION_MIN = 20;
const SKILL_CAP = 8192;
const CONTEXT_CAP = 32 * 1024;
const DIRECTIVES_MAX = 15;
const TRIGGER = /\b(?:Use (?:this skill |PROACTIVELY )?(?:when|after|before|on)|Trigger when)\b/;
const TOOLS = 'Read|Edit|Write|Bash|Grep|Glob|Agent|Task|TodoWrite|WebFetch|WebSearch|LS|LSP';
const INDEX = 'ai/skills/README.md';
const PAGES = ['docs/using-ocarina-with-ai.md', 'docs/fr/using-ocarina-with-ai.md'];
const NUMBERS = {
  en: ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen'],
  fr: ['Une', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix', 'Onze', 'Douze', 'Treize', 'Quatorze', 'Quinze']
};

export async function inspect(root: string): Promise<Finding[]> {
  const skills = readSkills(root);
  const names = new Set(skills.map((skill) => skill.name));
  const guides = fs
    .readdirSync(path.join(root, 'ai'))
    .filter((name) => name.endsWith('.md'))
    .map((name) => `ai/${name}`);
  const texts = [
    ...skills.map(({ file, text }) => ({ file, text })),
    ...skills.flatMap((skill) => references(root, skill)),
    ...[...guides, INDEX, ...PAGES].map((file) => ({ text: read(root, file), file }))
  ];

  const headers = await Promise.all(skills.map(checkHeader));
  return [
    ...headers.flat(),
    ...skills.flatMap((skill) => checkBody(skill)),
    ...skills.flatMap((skill) => checkReferences(root, skill, names)),
    ...skills.flatMap((skill) => checkUnused(root, skill)),
    ...texts.flatMap(({ file, text }) => [...checkNames(file, text, names), ...checkTools(file, text)]),
    ...checkLists(root, names),
    ...checkContext(root)
  ];
}

async function checkHeader({ description, file, name, text }: Skill): Promise<Finding[]> {
  const rule = 'FRONTMATTER_QUALITY';
  const header = /^---\n([\s\S]*?)\n---/.exec(text)?.[1];
  if (header === undefined) {
    return [error(rule, file, 'the file or its header is missing', 'start SKILL.md with a `---` block that holds name and description')];
  }

  const found: Finding[] = [];
  try {
    await format(header, { parser: 'yaml' });
  } catch {
    found.push(error(rule, file, 'the header is not valid YAML', 'put the description between quotes'));
  }
  const declared = frontmatterField(text, 'name');
  if (declared !== name) {
    found.push(error(rule, file, `the name "${declared}" differs from its directory`, `write \`name: ${name}\`, or rename the directory`));
  }
  if (!SKILL_NAME.test(name) || name.length > 64) {
    found.push(error(rule, file, 'the name is not a valid skill name', 'use lowercase words joined by hyphens, 64 characters at most'));
  }
  if (description.length < DESCRIPTION_MIN || description.length > DESCRIPTION_MAX) {
    found.push(
      error(rule, file, `the description has ${description.length} characters`, `keep it between ${DESCRIPTION_MIN} and ${DESCRIPTION_MAX}`)
    );
  }
  if (!TRIGGER.test(description)) {
    found.push(error(rule, file, 'the description does not say when to use the skill', 'add a sentence that starts with "Use when"'));
  }
  return found;
}

function checkLists(root: string, names: Set<string>): Finding[] {
  const rule = 'STALE_COUNTS';
  const index = families(read(root, INDEX), /^## (\S+)/, /\]\(([a-z0-9-]+)\/SKILL\.md\)/g, names);
  const found = checkCoverage(INDEX, index, names);

  for (const file of PAGES) {
    const text = read(root, file);
    const page = families(text, /^### (\S+) \((\d+)\)/, /`([a-z0-9-]+)`/g, names);
    found.push(...checkCoverage(file, page, names));

    for (const [family, { names: listed, count }] of page) {
      if (count !== listed.length) {
        found.push(error(rule, file, `"${family} (${count})" lists ${listed.length} skills`, `write ${family} (${listed.length})`));
      }
      const expected = index.get(family)?.names ?? [];
      const moved = [...new Set([...listed, ...expected])].filter((name) => listed.includes(name) !== expected.includes(name));
      if (moved.length > 0) {
        found.push(error(rule, file, `${family} differs from ${INDEX}: ${moved.join(', ')}`, 'put each skill in the same family in both files'));
      }
    }

    const word = NUMBERS[file.includes('/fr/') ? 'fr' : 'en'][page.size - 1] ?? String(page.size);
    const said = /(\S+) famil(?:ies|les)\./.exec(text)?.[1];
    if (said !== word) {
      found.push(error(rule, file, `announces "${said ?? 'no'}" families, has ${page.size}`, `write "${word}" in the sentence under \`skills/\``));
    }
  }
  return found;
}

/* A path may belong to another skill, when its paragraph names that skill. */
function checkReferences(root: string, { folder, file, text }: Skill, names: Set<string>): Finding[] {
  const found: Finding[] = [];
  for (const paragraph of text.split(/\n\s*\n/)) {
    const owners = [folder, ...backticked(paragraph).flatMap((name) => (names.has(name) ? [`ai/skills/${name}`] : []))];
    for (const match of paragraph.matchAll(/(?:`|\]\()(?:\.\/)?((?:references|scripts)\/[\w./-]*\w)/g)) {
      const target = match[1] ?? '';
      if (owners.some((owner) => fs.existsSync(path.join(root, owner, target)))) continue;
      found.push(error('ORPHAN_REFERENCE', file, `${target} does not exist`, `create ${folder}/${target}, or correct the path`));
    }
  }
  return found;
}

/* A name counts as a skill's when it starts like one. */
function checkNames(file: string, text: string, names: Set<string>): Finding[] {
  const prefixes = new Set([...names].filter((name) => name.includes('-')).map((name) => name.split('-')[0]));
  const linked = [...text.matchAll(/\]\((?:\.\.?\/)*([a-z0-9-]+)\/SKILL\.md\)/g)].map((match) => match[1] ?? '');
  const quoted = backticked(text).filter((name) => name.includes('-') && prefixes.has(name.split('-')[0]));
  return [...new Set([...linked, ...quoted])]
    .filter((name) => !names.has(name))
    .map((name) => error('DEAD_CROSS_REF', file, `no skill is called ${name}`, 'write the name of an existing skill, or remove the mention'));
}

/* Only the bullets count, and in a bullet only what comes before the dash: the
   description after it may name any skill. */
function families(text: string, heading: RegExp, name: RegExp, known: Set<string>): Families {
  const list: Families = new Map();
  for (const section of text.split(/^(?=#{1,3} )/m)) {
    const title = heading.exec(section);
    if (!title?.[1]) continue;
    const names = section
      .split(/^(?=- )/m)
      .slice(1)
      .map((bullet) => bullet.split('—')[0] ?? '')
      .flatMap((bullet) => [...bullet.matchAll(name)].flatMap((match) => (match[1] && known.has(match[1]) ? [match[1]] : [])));
    if (names.length > 0) list.set(title[1], { count: title[2] ? Number(title[2]) : null, names });
  }
  return list;
}

function checkBody({ folder, file, text }: Skill): Finding[] {
  const found: Finding[] = [];
  const size = Buffer.byteLength(text);
  if (size > SKILL_CAP) {
    found.push(error('SKILL_OVER_CODEX_CAP', file, `${size} bytes, over ${SKILL_CAP}`, `move the details into ${folder}/references/`));
  }
  const directives = text.match(/\b(?:MUST|NEVER|ALWAYS)\b/g)?.length ?? 0;
  if (directives > DIRECTIVES_MAX) {
    found.push(
      error('OVER_CONSTRAINED', file, `${directives} MUST, NEVER or ALWAYS`, `keep the ${DIRECTIVES_MAX} that matter and explain the others`)
    );
  }
  return found;
}

function checkTools(file: string, text: string): Finding[] {
  const fix = 'describe the action ("read the file"), so that any agent can follow it';
  const quoted = [...text.matchAll(new RegExp(`\`(${TOOLS})\``, 'g'))].map((match) =>
    error('CLAUDE_TOOL_REFS', file, `names the Claude Code tool ${match[1]}`, fix)
  );
  const prose = [...text.matchAll(new RegExp(`\\b[Tt]he (${TOOLS}) tool\\b`, 'g'))].map((match) =>
    error('CLAUDE_TOOL_PROSE', file, `says "the ${match[1]} tool"`, fix)
  );
  return [...quoted, ...prose];
}

function readSkills(root: string): Skill[] {
  const folder = path.join(root, 'ai/skills');
  return fs
    .readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => {
      const file = `ai/skills/${name}/SKILL.md`;
      const text = fs.existsSync(path.join(root, file)) ? read(root, file) : '';
      return { description: oneLine(frontmatterField(text, 'description')), folder: `ai/skills/${name}`, name, file, text };
    });
}

function checkContext(root: string): Finding[] {
  const core = Buffer.byteLength(read(root, 'ai/CLAUDE.md'));
  return ['ai/CLAUDE.selenium.md', 'ai/CLAUDE.playwright.md'].flatMap((file) => {
    const size = core + Buffer.byteLength(read(root, file));
    if (size <= CONTEXT_CAP) return [];
    return [
      warning('CONTEXT_CAP', file, `${size} bytes once joined to ai/CLAUDE.md, over ${CONTEXT_CAP}`, 'move details from ai/CLAUDE.md into the skills')
    ];
  });
}

function checkCoverage(file: string, list: Families, names: Set<string>): Finding[] {
  const listed = [...list.values()].flatMap((family) => family.names);
  return [...names].flatMap((name) => {
    const times = listed.filter((other) => other === name).length;
    if (times === 1) return [];
    return [error('STALE_COUNTS', file, `${name} is listed ${times} times`, 'list it once, under its family')];
  });
}

function references(root: string, { folder }: Skill): { file: string; text: string }[] {
  const directory = `${folder}/references`;
  if (!fs.existsSync(path.join(root, directory))) return [];
  return fs.readdirSync(path.join(root, directory)).map((name) => ({ text: read(root, `${directory}/${name}`), file: `${directory}/${name}` }));
}

/* A file that SKILL.md never names is a file that no agent opens. */
function checkUnused(root: string, skill: Skill): Finding[] {
  return references(root, skill)
    .filter(({ file }) => !skill.text.includes(file.slice(skill.folder.length + 1)))
    .map(({ file }) => error('ORPHAN_REFERENCE', file, 'SKILL.md does not mention it', `say in ${skill.file} when to read it, or delete it`));
}

function warning(rule: string, file: string, message: string, fix: string): Finding {
  return { level: 'warning', message, file, rule, fix };
}

function backticked(text: string): string[] {
  return [...text.matchAll(/`\/?([a-z0-9]+(?:-[a-z0-9]+)*)`/g)].map((match) => match[1] ?? '');
}

function error(rule: string, file: string, message: string, fix: string): Finding {
  return { level: 'error', message, file, rule, fix };
}

function read(root: string, file: string): string {
  return fs.readFileSync(path.join(root, file), 'utf8');
}

if (import.meta.main) {
  const findings = await inspect(path.resolve(import.meta.dirname, '..'));
  for (const { message, level, file, rule, fix } of findings) {
    console.log(`${level} ${rule} ${file}: ${message}\n  Fix: ${fix}.`);
  }
  const errors = findings.filter(({ level }) => level === 'error').length;
  console.log(`${errors} errors, ${findings.length - errors} warnings`);
  if (errors > 0 && process.argv.includes('--strict')) process.exitCode = 1;
}
