import type { Plugin } from 'vitepress';

import path from 'path';
import fs from 'fs';

const SKILLS_DIR = path.resolve(import.meta.dirname, '../../../ai/skills');
const AI_DIR = path.resolve(import.meta.dirname, '../../../ai');
const CLAUDE_FILES = ['CLAUDE.md', 'CLAUDE.slim.md', 'CLAUDE.selenium.md', 'CLAUDE.playwright.md'] as const;
const DIST_DIR = path.resolve(import.meta.dirname, '../dist');
const BASE_URL = 'https://mojo-molotov.github.io/ocarina-holy-book';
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

function appendToLlms(files: { abs: string; rel: string }[]) {
  const mdFiles = files.filter((f) => f.rel.endsWith('.md'));

  const indexLines: string[] = ['', '## Skills', ''];
  for (const { rel, abs } of mdFiles) {
    const url = `${PUBLIC_PREFIX}/${rel}`;
    const title = extractTitle(fs.readFileSync(abs, 'utf-8')) ?? rel;
    const owner = rel.includes('/references/') ? `${rel.split('/')[0]}: ` : '';
    indexLines.push(`- [${owner}${title}](${url})`);
  }
  indexLines.push('');
  const indexBlock = indexLines.join('\n');

  const llmsTxt = path.join(DIST_DIR, 'llms.txt');
  if (fs.existsSync(llmsTxt)) fs.appendFileSync(llmsTxt, indexBlock);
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
  const lines = ['', '## Claude Context', ''];
  for (const name of names) {
    const title = extractTitle(fs.readFileSync(path.join(AI_DIR, name), 'utf-8')) ?? name;
    lines.push(`- [${title}](${BASE_URL}/${name})`);
  }
  lines.push('');
  const block = lines.join('\n');

  const llmsTxt = path.join(DIST_DIR, 'llms.txt');
  if (fs.existsSync(llmsTxt)) fs.appendFileSync(llmsTxt, block);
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
