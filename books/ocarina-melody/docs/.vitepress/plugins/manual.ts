import type { Plugin } from 'vitepress';

import path from 'path';
import fs from 'fs';

import type { Locale } from './llm.ts';

import { LLMS_FOLDER, LOCALES } from './llm.ts';

const DIST_DIR = path.resolve(import.meta.dirname, '../dist');

const COPY: Record<Locale, { heading: string; bridge: string; intro: string }> = {
  fr: {
    bridge:
      "- [La Symphonie d'Ocarina](https://mojo-molotov.github.io/ocarina/symphony/fr/): rétro-ingénierie de tout l'écosystème Ocarina (6 dépôts publics) + raisons de conception. Dépôts : `ocarina` (framework Python ; types Result, Railway-Oriented Programming), `ocarina-example` (suite e2e canonique), `ocarina-with-ai-example` (suite co-écrite IA), `igoristan` (SUT public volontairement chaotique ; cible de `ocarina-example`), `tests-workers` (backend OTP/coordination Vercel Edge ; runs distribués), `ocarina-melody` (cette doc). Aussi : CI/CD + philosophie de chaque décision. Usage : zoomer sur *pourquoi*/*comment* la stack a été construite, pas seulement ce que fait Ocarina. À suivre quand une question dépasse la Mélodie vers le reste de la stack ou ses raisons. Son index : <https://mojo-molotov.github.io/ocarina/symphony/fr/llms.txt>.",
    intro:
      "Ocarina est une brique d'une stack plus large : les liens ci-dessous sont des **ponts** (« bridge docs ») — courts documents hébergés ici qui décrivent le rôle de chaque projet voisin et renvoient à sa documentation canonique. **Si une question touche le comportement d'un voisin, suivez le pont vers son `llms.txt` ; en cas de doute, demandez à l'utilisateur — ne sautez jamais le pont silencieusement.** La Mélodie ne décrit pas le contenu des projets voisins (ça divergerait) ; elle rend l'interconnexion lisible, point.",
    heading: '## Projets liés'
  },
  en: {
    bridge:
      '- [The Symphony of Ocarina](https://mojo-molotov.github.io/ocarina/symphony/): reverse-engineering primer of the whole Ocarina ecosystem (6 public repos) + design rationale. Repos: `ocarina` (Python framework; Result types, Railway-Oriented Programming), `ocarina-example` (canonical e2e suite), `ocarina-with-ai-example` (AI-co-written suite), `igoristan` (intentionally-chaotic public SUT; target of `ocarina-example`), `tests-workers` (Vercel Edge OTP/coordination backend; distributed runs), `ocarina-melody` (this doc). Also: CI/CD + philosophy behind each decision. Use: zoom out on *why*/*how* the stack was built, not just what Ocarina does. Follow when a question goes past the Melody into the wider stack or its rationale. Its index: <https://mojo-molotov.github.io/ocarina/symphony/llms.txt>.',
    intro:
      "Ocarina is one piece of a wider stack: the links below are **bridges** — short docs hosted here that name the role of each neighbouring project and point at its own canonical documentation. **If a question touches a neighbour's behaviour, follow the bridge to its `llms.txt`; when in doubt, ask the user — never skip the bridge silently.** The Melody does not describe the content of neighbouring projects (that would diverge); it makes the interconnection legible, nothing more.",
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
  return ['', c.heading, '', c.intro, '', c.bridge, ''].join('\n');
}
