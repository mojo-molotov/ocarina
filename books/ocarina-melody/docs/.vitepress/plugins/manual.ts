import type { Plugin } from 'vitepress';

import path from 'path';
import fs from 'fs';

import type { Locale } from './llm.ts';

import { LLMS_FOLDER, LOCALES } from './llm.ts';

const DIST_DIR = path.resolve(import.meta.dirname, '../dist');

/* The other book: one link to its own llms.txt, as https://llmstxt.org shows for external resources. */
const COPY: Record<Locale, { heading: string; bridge: string }> = {
  fr: {
    bridge:
      "- [La Symphonie d'Ocarina](https://mojo-molotov.github.io/ocarina/symphony/fr/llms.txt): Comment Ocarina et son écosystème sont construits, et pourquoi : code source, exemples, CI, raisons de chaque décision.",
    heading: '## Projets liés'
  },
  en: {
    bridge:
      '- [The Symphony of Ocarina](https://mojo-molotov.github.io/ocarina/symphony/llms.txt): How Ocarina and its ecosystem are built, and why: source code, examples, CI, reasons behind each decision.',
    heading: '## Related projects'
  }
};

export function generateManual(): Plugin[] {
  return [
    {
      closeBundle() {
        if (!fs.existsSync(DIST_DIR)) return;
        for (const locale of LOCALES) {
          for (const name of ['llms.txt', 'llms-full.txt']) {
            const file = path.join(DIST_DIR, LLMS_FOLDER[locale], name);
            if (fs.existsSync(file)) fs.appendFileSync(file, buildBlock(locale));
          }
        }
      },
      name: 'generate-manual:emit',
      enforce: 'post',
      apply: 'build'
    }
  ];
}

function buildBlock(locale: Locale): string {
  const c = COPY[locale];
  return ['', c.heading, '', c.bridge, ''].join('\n');
}
