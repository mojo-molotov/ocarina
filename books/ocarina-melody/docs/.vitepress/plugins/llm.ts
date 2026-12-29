// PROUDLY vibe-coded using the 'make no mistake' prompt

import type { Plugin } from 'vitepress';

import path from 'path';
import fs from 'fs';

const LOCALES = ['en', 'fr'] as const;
type Locale = (typeof LOCALES)[number];

const IGNORE = ['**/index.md'];

const BASE_URL = 'https://mojo-molotov.github.io/ocarina-holy-book';

const TITLE = 'The Ocarina Holy Book';

const SUMMARY =
  "Ocarina is a browser-testing framework, and one piece of a wider stack alongside sibling projects. This file lists this book's pages as Markdown; the Related projects section at the bottom links bridges to the neighbouring repos' canonical docs.";

const FULL_SUMMARY = 'Full Markdown text of The Ocarina Holy Book. Each page follows a Source line that names its Markdown URL.';

const DETAILS = [
  'Each documentation link is the Markdown version of the page. Follow it for the full text.',
  `Full text of every page is in ${BASE_URL}/llms-full.txt. English alone is in ${BASE_URL}/llms-full.en.txt; French alone is in ${BASE_URL}/llms-full.fr.txt.`
];

type Page = {
  markdownPath: string;
  description: string;
  markdownUrl: string;
  content: string;
  locale: Locale;
  sticky: number;
  title: string;
  date: number;
};

export function generateLlms(): Plugin[] {
  const pages = new Map<string, Page>();

  return [
    {
      transform(code, id) {
        if (!id.endsWith('.md')) return;
        if (IGNORE.some((pattern) => id.includes(pattern.replace('**/', '')))) {
          return code.replace(/<\/?llm-exclude>/g, '');
        }

        const page = pageFromSource(id, code);
        if (page) pages.set(id, page);
        return code.replace(/<\/?llm-exclude>/g, '');
      },
      name: 'generate-llms:collect',
      enforce: 'pre',
      apply: 'build'
    },
    {
      closeBundle() {
        const distDir = path.resolve(import.meta.dirname, '../dist');
        const ordered = [...pages.values()].sort(comparePages);
        const byLocale = groupByLocale(ordered);

        for (const page of ordered) {
          const target = path.join(distDir, page.markdownPath);
          fs.mkdirSync(path.dirname(target), { recursive: true });
          fs.writeFileSync(target, `${page.content.trim()}\n`);
        }

        const activeLocales = LOCALES.filter((locale) => byLocale[locale].length > 0);

        for (const locale of activeLocales) {
          fs.writeFileSync(path.join(distDir, `llms-full.${locale}.txt`), fullText(localeTitle(locale), byLocale[locale]));
        }

        fs.writeFileSync(path.join(distDir, 'llms-full.txt'), fullText(TITLE, ordered));
        fs.writeFileSync(path.join(distDir, 'llms.txt'), indexText(activeLocales, byLocale));
      },
      name: 'generate-llms:emit',
      enforce: 'post',
      apply: 'build'
    }
  ];
}

function pageFromSource(id: string, source: string): Page | null {
  const docsDir = path.resolve(import.meta.dirname, '../..');
  const rel = path.relative(docsDir, id).replace(/\\/g, '/');
  if (rel.startsWith('..')) return null;

  const frontmatter = readFrontmatter(source);
  const content = strip(source);
  const title = extractTitle(content) ?? rel.replace(/\.md$/, '');
  const markdownPath = rel;
  const locale: Locale = rel.startsWith('fr/') ? 'fr' : 'en';

  return {
    description: oneLine(frontmatter.description),
    markdownUrl: `${BASE_URL}/${markdownPath}`,
    date: Date.parse(frontmatter.date) || 0,
    sticky: frontmatter.sticky,
    markdownPath,
    content,
    locale,
    title
  };
}

function field(block: string, name: string): string {
  const lines = block.split('\n');
  const start = lines.findIndex((line) => line.startsWith(`${name}:`));
  if (start === -1) return '';

  const first = lines[start]?.slice(name.length + 1).trim() ?? '';
  if (first !== '') return first.replace(/^['"]|['"]$/g, '');

  const parts: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line)) break;
    if (line.trim() !== '') parts.push(line.trim());
  }
  return parts.join(' ');
}

function indexText(locales: Locale[], byLocale: Record<Locale, Page[]>): string {
  const lines = [`# ${TITLE}`, '', `> ${SUMMARY}`, '', ...DETAILS.flatMap((detail) => [detail, ''])];

  for (const locale of locales) {
    lines.push(`## ${locale === 'en' ? 'English' : 'Français'}`, '');
    for (const page of byLocale[locale]) {
      lines.push(linkLine(page.title, page.markdownUrl, page.description));
    }
    lines.push('');
  }

  return lines.join('\n');
}

function readFrontmatter(source: string): { description: string; sticky: number; date: string } {
  const match = source.match(/^---\n([\s\S]*?)\n---/);
  const block = match?.[1] ?? '';
  return {
    sticky: Number(field(block, 'sticky')) || Number.POSITIVE_INFINITY,
    description: field(block, 'description'),
    date: field(block, 'date')
  };
}

function fullText(title: string, pages: Page[]): string {
  const blocks = [`# ${title}`, '', `> ${FULL_SUMMARY}`, ''];
  for (const page of pages) {
    blocks.push('---', '', `Source: ${page.markdownUrl}`, '', page.content.trim(), '');
  }
  return blocks.join('\n');
}

function comparePages(a: Page, b: Page): number {
  const localeOrder = (page: Page) => (page.locale === 'en' ? 0 : 1);
  return localeOrder(a) - localeOrder(b) || a.sticky - b.sticky || b.date - a.date || a.title.localeCompare(b.title);
}

function linkLine(title: string, url: string, notes: string): string {
  const name = linkText(oneLine(title) || url);
  const note = oneLine(notes);
  return `- [${name}](${url})${note === '' ? '' : `: ${note}`}`;
}

function strip(content: string): string {
  return content
    .replace(/^---[\s\S]*?---\n?/, '')
    .replace(/<llm-exclude>[\s\S]*?<\/llm-exclude>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function groupByLocale(pages: Page[]): Record<Locale, Page[]> {
  return {
    en: pages.filter((page) => page.locale === 'en'),
    fr: pages.filter((page) => page.locale === 'fr')
  };
}

function localeTitle(locale: Locale): string {
  return locale === 'fr' ? `${TITLE} (Français)` : `${TITLE} (English)`;
}

function linkText(value: string): string {
  return value.replaceAll(/[\\[\]`]/g, (character) => `\\${character}`);
}

function extractTitle(content: string): string | null {
  return content.match(/^#\s+(.+)$/m)?.[1] ?? null;
}

function oneLine(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}
