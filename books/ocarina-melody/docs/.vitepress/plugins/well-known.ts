import type { Plugin } from 'vitepress';

import { createHash } from 'node:crypto';
import { format } from 'prettier';
import path from 'node:path';
import fs from 'node:fs';

const SKILLS_DIR = path.resolve(import.meta.dirname, '../../../ai/skills');
const DIST_DIR = path.resolve(import.meta.dirname, '../dist');
const BASE_URL = 'https://mojo-molotov.github.io/ocarina/melody';
const PUBLISHER = 'mojo-molotov.github.io';
const HOST_NAME = 'The Melody of Ocarina';
export const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const DESCRIPTION_MAX = 350;
/* The other book. Its catalog lists its own skills, and points back to this one. */
const SYMPHONY: CatalogEntry = {
  description:
    'The companion book of the Melody: how Ocarina and its ecosystem are built, and the reasons behind each decision. Use it when a question goes past using Ocarina, to its source code, its design or its philosophy.',
  representativeQueries: [
    'How is Ocarina built, and why?',
    'Why does Ocarina refuse async/await?',
    'How do the repositories of the Ocarina ecosystem fit together?'
  ],
  url: 'https://mojo-molotov.github.io/ocarina/symphony/.well-known/ai-catalog.json',
  identifier: `urn:air:${PUBLISHER}:ocarina-symphony`,
  displayName: 'The Symphony of Ocarina',
  type: 'application/ai-catalog+json',
  tags: ['ocarina', 'book', 'design']
};
const INDEX_SCHEMA = 'https://schemas.agentskills.io/discovery/0.2.0/schema.json';

type CatalogEntry = {
  representativeQueries: string[];
  description: string;
  displayName: string;
  identifier: string;
  tags: string[];
  type: string;
  url: string;
};

type AgentCatalog = {
  host: {
    documentationUrl: string;
    displayName: string;
    identifier: string;
  };
  entries: CatalogEntry[];
  specVersion: '0.9';
};

type SkillIndexEntry = {
  description: string;
  type: 'skill-md';
  digest: string;
  name: string;
  url: string;
};

type Skill = {
  description: string;
  digest: string;
  source: string;
  name: string;
};

export function generateWellKnown(): Plugin[] {
  return [
    {
      async closeBundle() {
        const skills = readSkills();
        await checkHeaders(skills);
        const wellKnown = path.join(DIST_DIR, '.well-known');
        const skillsRoot = path.join(wellKnown, 'agent-skills');

        for (const skill of skills) {
          fs.cpSync(path.dirname(skill.source), path.join(skillsRoot, skill.name), {
            filter: (source) => path.basename(source) !== '__pycache__',
            recursive: true
          });
        }

        const catalog = `${JSON.stringify(agentCatalog(skills), null, 2)}\n`;
        fs.mkdirSync(wellKnown, { recursive: true });
        fs.writeFileSync(path.join(wellKnown, 'ard.json'), catalog);
        fs.writeFileSync(path.join(wellKnown, 'ai-catalog.json'), catalog);
        fs.writeFileSync(path.join(skillsRoot, 'index.json'), `${JSON.stringify(skillIndex(skills), null, 2)}\n`);
      },
      name: 'generate-well-known:emit',
      enforce: 'post',
      apply: 'build'
    }
  ];
}

export function frontmatterField(source: string, name: string): string {
  const block = source.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
  const lines = block.split('\n');
  const start = lines.findIndex((line) => line.startsWith(`${name}:`));
  if (start === -1) return '';

  const first = lines[start]?.slice(name.length + 1).trim() ?? '';
  if (first.startsWith('"') || first.startsWith("'")) {
    return readQuoted(lines, start, first);
  }
  if (first !== '' && first !== '>' && first !== '|') {
    return first.replace(/^['"]|['"]$/g, '');
  }

  const parts: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line)) break;
    if (line.trim() !== '') parts.push(line.trim());
  }
  return unwrapQuotes(parts.join(' '));
}

export function firstSentence(description: string): string {
  const plain = description.replaceAll('*', '').replaceAll('`', '');
  const match = plain.match(/^(.+?[.!?])(?:\s|$)/);
  const sentence = oneLine(match?.[1] ?? plain);
  return sentence.length <= 160 ? sentence : `${sentence.slice(0, 157).trimEnd()}…`;
}

export function oneLine(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function readSkills(): Skill[] {
  if (!fs.existsSync(SKILLS_DIR)) {
    throw new Error(`Skills directory is missing: ${SKILLS_DIR}`);
  }

  const skills: Skill[] = [];
  for (const entry of fs.readdirSync(SKILLS_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const source = path.join(SKILLS_DIR, entry.name, 'SKILL.md');
    if (!fs.existsSync(source)) {
      throw new Error(`Skill ${entry.name} has no SKILL.md`);
    }

    const bytes = fs.readFileSync(source);
    const text = bytes.toString('utf8');
    const name = frontmatterField(text, 'name');
    const description = oneLine(frontmatterField(text, 'description'));
    if (name !== entry.name) {
      throw new Error(`Skill directory ${entry.name} does not match frontmatter name "${name}"`);
    }
    if (!SKILL_NAME.test(name) || name.length > 64) {
      throw new Error(`Skill name "${name}" is not a discovery name`);
    }
    if (description === '') {
      throw new Error(`Skill ${name} has an empty description`);
    }
    if (description.length > DESCRIPTION_MAX) {
      throw new Error(`The description of skill ${name} has ${description.length} characters: shorten it to ${DESCRIPTION_MAX} or fewer`);
    }

    skills.push({
      digest: `sha256:${createHash('sha256').update(bytes).digest('hex')}`,
      description,
      source,
      name
    });
  }

  if (skills.length === 0) {
    throw new Error(`No skills found in ${SKILLS_DIR}`);
  }

  return skills.sort((a, b) => a.name.localeCompare(b.name));
}

function agentCatalog(skills: Skill[]): AgentCatalog {
  return {
    entries: [
      SYMPHONY,
      ...skills.map((skill) => ({
        identifier: `urn:air:${PUBLISHER}:skills/${skill.name}`,
        representativeQueries: skillQueries(skill),
        type: 'application/agent-skills+md',
        description: skill.description,
        tags: skillTags(skill.name),
        url: skillUrl(skill.name),
        displayName: skill.name
      }))
    ],
    host: {
      documentationUrl: `${BASE_URL}/`,
      displayName: HOST_NAME,
      identifier: PUBLISHER
    },
    specVersion: '0.9'
  };
}

/* Agents read a header as YAML, where a colon in an unquoted text starts a new
   field. Prettier's parser refuses what they would refuse. */
async function checkHeaders(skills: Skill[]): Promise<void> {
  for (const { source, name } of skills) {
    const header = /^---\n([\s\S]*?)\n---/.exec(fs.readFileSync(source, 'utf8'))?.[1] ?? '';
    try {
      await format(header, { parser: 'yaml' });
    } catch (error) {
      throw new Error(`The header of skill ${name} is not valid YAML: put its description between quotes`, { cause: error });
    }
  }
}

function readQuoted(lines: string[], start: number, first: string): string {
  const quote = first[0] ?? '"';
  let text = first.slice(1);
  if (text.endsWith(quote) && text.length > 0) return text.slice(0, -1);

  for (const line of lines.slice(start + 1)) {
    text += ` ${line.trim()}`;
    if (line.trimEnd().endsWith(quote)) return text.trimEnd().slice(0, -1);
  }
  return text;
}

function unwrapQuotes(value: string): string {
  if (value.length < 2) return value;
  const quote = value[0];
  if ((quote !== '"' && quote !== "'") || value[value.length - 1] !== quote) return value;
  const inner = value.slice(1, -1);
  return quote === "'" ? inner.replaceAll("''", "'") : inner.replaceAll('\\"', '"');
}

function skillIndex(skills: Skill[]): { skills: SkillIndexEntry[]; $schema: string } {
  return {
    skills: skills.map((skill) => ({
      description: skill.description,
      url: skillUrl(skill.name),
      digest: skill.digest,
      name: skill.name,
      type: 'skill-md'
    })),
    $schema: INDEX_SCHEMA
  };
}

function skillQueries(skill: Skill): string[] {
  const spoken = skill.name.replaceAll('-', ' ');
  const lead = firstSentence(skill.description);
  return [`Use the ${skill.name} skill`, `How do I ${spoken} in an Ocarina test suite?`, lead];
}

function skillTags(name: string): string[] {
  const family = name.split('-')[0] ?? name;
  return family === name ? ['ocarina', name] : ['ocarina', family];
}

function skillUrl(name: string): string {
  return `${BASE_URL}/.well-known/agent-skills/${name}/SKILL.md`;
}
