import type { Plugin } from 'vitepress';

import path from 'path';
import fs from 'fs';

import type { Locale } from './llm.ts';

import { frontmatterField, firstSentence, oneLine } from './well-known.ts';
import { LLMS_FOLDER, LOCALES } from './llm.ts';

const SKILLS_DIR = path.resolve(import.meta.dirname, '../../../ai/skills');
const AI_DIR = path.resolve(import.meta.dirname, '../../../ai');
const CLAUDE_FILES = ['CLAUDE.md', 'CLAUDE.slim.md', 'CLAUDE.selenium.md', 'CLAUDE.playwright.md'] as const;
const DIST_DIR = path.resolve(import.meta.dirname, '../dist');
const BASE_URL = 'https://mojo-molotov.github.io/ocarina/melody';
const PUBLIC_PREFIX = `${BASE_URL}/skills`;

export function generateSkills(): Plugin[] {
  return [
    {
      closeBundle() {
        if (fs.existsSync(SKILLS_DIR)) {
          const files = collectFiles(SKILLS_DIR);
          copyToPublic(files);
          appendToLlms(files);
        }

        const claudeFiles = CLAUDE_FILES.filter((name) => fs.existsSync(path.join(AI_DIR, name)));
        if (claudeFiles.length > 0) {
          for (const name of claudeFiles) copyClaudeFile(name);
          appendClaudeFilesToLlms(claudeFiles);
        }
      },
      name: 'generate-skills:emit',
      enforce: 'post',
      apply: 'build'
    }
  ];
}

/* The skills only: each one links to its own references. */
function appendToLlms(files: { abs: string; rel: string }[]) {
  const lines = files
    .filter(({ rel }) => /^[^/]+\/SKILL\.md$/.test(rel))
    .map(({ rel, abs }) => {
      const source = fs.readFileSync(abs, 'utf-8');
      const note = firstSentence(oneLine(frontmatterField(source, 'description')));
      return `- [${frontmatterField(source, 'name')}](${PUBLIC_PREFIX}/${rel}): ${note}`;
    })
    .sort();

  appendSection('Skills', lines, {
    fr: 'Des procédures pour agents IA, rédigées en anglais. Chacune renvoie à ses propres références.',
    en: 'Procedures for AI agents. Each one links to its own references.'
  });
}

function collectFiles(root: string): { abs: string; rel: string }[] {
  const out: { abs: string; rel: string }[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name);
      if (entry.name === '__pycache__') continue;
      if (entry.isDirectory()) walk(abs);
      else if (entry.isFile()) out.push({ rel: path.relative(root, abs).replace(/\\/g, '/'), abs });
    }
  };
  walk(root);
  return out;
}

function appendClaudeFilesToLlms(names: readonly string[]) {
  const links = names.map((name) => {
    const title = extractTitle(fs.readFileSync(path.join(AI_DIR, name), 'utf-8')) ?? name;
    return `- [${title}](${BASE_URL}/${name})`;
  });

  appendSection('CLAUDE.md', links, {
    fr: "Les règles à donner à l'IA dans un projet de tests, rédigées en anglais.",
    en: 'The rules to give the AI in a test project.'
  });
}

function appendSection(heading: string, links: string[], intro: Record<Locale, string>) {
  for (const locale of LOCALES) {
    const file = path.join(DIST_DIR, LLMS_FOLDER[locale], 'llms.txt');
    if (fs.existsSync(file)) fs.appendFileSync(file, ['', `## ${heading}`, '', intro[locale], '', ...links, ''].join('\n'));
  }
}

function copyToPublic(files: { abs: string; rel: string }[]) {
  const dest = path.join(DIST_DIR, 'skills');
  for (const { rel, abs } of files) {
    const target = path.join(dest, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(abs, target);
  }
}

function extractTitle(content: string) {
  const fmName = content.match(/^---\s*[\s\S]*?\bname:\s*(.+?)\s*$[\s\S]*?---/m)?.[1];
  if (fmName) return fmName;
  return content.match(/^#\s+(.+)$/m)?.[1] ?? null;
}

function copyClaudeFile(name: string) {
  const target = path.join(DIST_DIR, name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(AI_DIR, name), target);
}
