// PROUDLY vibe-coded using the 'make no mistake' prompt

import type { Plugin } from 'vitepress';

import path from 'path';
import fs from 'fs';

export const LOCALES = ['en', 'fr'] as const;
export type Locale = (typeof LOCALES)[number];

const IGNORE = ['**/index.md'];

const BASE_URL = 'https://mojo-molotov.github.io/ocarina/melody';

const TITLE = 'The Melody of Ocarina';

/* The folder of a language's own llms.txt and llms-full.txt: the URL says the language. */
export const LLMS_FOLDER: Record<Locale, string> = { fr: 'fr/', en: '' };

const COPY: Record<Locale, { fullSummary: string; details: string[]; summary: string; pages: string }> = {
  fr: {
    details: [
      'Chaque lien mène à la version Markdown de la page, avec son texte complet.',
      `Le texte de toutes les pages est dans ${BASE_URL}/fr/llms-full.txt. La version anglaise de ce fichier est ${BASE_URL}/llms.txt.`
    ],
    summary:
      "Ocarina est un framework de tests navigateur. Ce livre explique comment l'installer, écrire des tests avec, et y faire travailler une IA.",
    fullSummary: "Le texte complet de La Mélodie d'Ocarina, en Markdown. Une ligne Source donne l'adresse de chaque page.",
    pages: 'Pages'
  },
  en: {
    details: [
      'Each link leads to the Markdown version of the page, with its full text.',
      `The text of every page is in ${BASE_URL}/llms-full.txt. The French version of this file is ${BASE_URL}/fr/llms.txt.`
    ],
    summary: 'Ocarina is a browser-testing framework. This book explains how to install it, write tests with it, and let an AI work on them.',
    fullSummary: 'The full text of The Melody of Ocarina, in Markdown. A Source line gives the address of each page.',
    pages: 'Pages'
  }
};

type Page = {
  markdownPath: string;
  description: string;
  markdownUrl: string;
  content: string;
  locale: Locale;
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
          const folder = path.join(distDir, LLMS_FOLDER[locale]);
          fs.writeFileSync(path.join(folder, 'llms-full.txt'), fullText(locale, byLocale[locale]));
          fs.writeFileSync(path.join(folder, 'llms.txt'), indexText(locale, byLocale[locale]));
        }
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
    description: oneLine(frontmatter.llmsNote || frontmatter.description),
    markdownUrl: `${BASE_URL}/${markdownPath}`,
    date: Date.parse(frontmatter.date) || 0,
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

function indexText(locale: Locale, pages: Page[]): string {
  const { pages: heading, details, summary } = COPY[locale];
  return [
    `# ${localeTitle(locale)}`,
    '',
    `> ${summary}`,
    '',
    ...details.flatMap((detail) => [detail, '']),
    `## ${heading}`,
    '',
    ...pages.map((page) => linkLine(page.title, page.markdownUrl, page.description)),
    ''
  ].join('\n');
}

function readFrontmatter(source: string): { description: string; llmsNote: string; date: string } {
  const match = source.match(/^---\n([\s\S]*?)\n---/);
  const block = match?.[1] ?? '';
  return {
    description: field(block, 'description'),
    llmsNote: field(block, 'llmsNote'),
    date: field(block, 'date')
  };
}

function fullText(locale: Locale, pages: Page[]): string {
  const blocks = [`# ${localeTitle(locale)}`, '', `> ${COPY[locale].fullSummary}`, ''];
  for (const page of pages) {
    blocks.push('---', '', `Source: ${page.markdownUrl}`, '', page.content.trim(), '');
  }
  return blocks.join('\n');
}

function comparePages(a: Page, b: Page): number {
  const localeOrder = (page: Page) => (page.locale === 'en' ? 0 : 1);
  return localeOrder(a) - localeOrder(b) || a.date - b.date || a.title.localeCompare(b.title);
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

function linkText(value: string): string {
  return value.replaceAll(/[\\[\]`]/g, (character) => `\\${character}`);
}

function extractTitle(content: string): string | null {
  return content.match(/^#\s+(.+)$/m)?.[1] ?? null;
}

function localeTitle(locale: Locale): string {
  return locale === 'fr' ? "La Mélodie d'Ocarina" : TITLE;
}

function oneLine(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}
