/** Translation catalog, ICU translator, and client runtime packaging. */

import { readFileSync } from 'node:fs';
import { formatIcuNodes, type IcuNode, type IcuParams, parseIcu } from './icu.ts';
import type enCatalog from './locales/en.json';

export type MessageKey = keyof typeof enCatalog;
export type Catalog = Readonly<Record<MessageKey, string>>;

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- bundled en.json matches MessageKey
export const EN_CATALOG: Catalog = JSON.parse(
  readFileSync(new URL('./locales/en.json', import.meta.url), 'utf8'),
) as Catalog;

export interface I18n {
  readonly locale: string;
  readonly messages: Catalog;
  readonly t: (key: MessageKey, params?: IcuParams) => string;
}

export function createI18n(locale = 'en', messages: Catalog = EN_CATALOG): I18n {
  const compiled = new Map<MessageKey, readonly IcuNode[]>();
  const getNodes = (key: MessageKey): readonly IcuNode[] => {
    let nodes = compiled.get(key);
    if (!nodes) {
      nodes = parseIcu(messages[key]);
      compiled.set(key, nodes);
    }
    return nodes;
  };
  return {
    locale,
    messages,
    t(key: MessageKey, params: IcuParams = {}): string {
      return formatIcuNodes(getNodes(key), params, locale);
    },
  };
}

export const defaultI18n: I18n = createI18n('en', EN_CATALOG);

/** Strip ESM exports from compiled `icu.js` so it can be inlined into the single-file client script. */
const inlineModule = (source: string): string => source.replace(/^export /gm, '');

/** Keep only the catalog entries referenced by the client script so static pages stay compact. */
function clientMessagesOf(clientMainJs: string, messages: Catalog): Record<string, string> {
  const picked: Record<string, string> = {};
  for (const match of clientMainJs.matchAll(/['"]([a-z][a-zA-Z0-9.]+)['"]/g)) {
    const key = match[1];
    if (key !== undefined && Object.hasOwn(messages, key)) {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- guarded by Object.hasOwn
      picked[key] = messages[key as MessageKey];
    }
  }
  return picked;
}

/**
 * Build the self-contained script prelude that gives `client/main.ts` its `t()` function and ICU
 * formatter without any runtime dependency or network request.
 */
export function clientScriptWithI18n(
  icuRuntimeJs: string,
  clientMainJs: string,
  i18n: I18n,
): string {
  const payload = JSON.stringify({
    locale: i18n.locale,
    messages: clientMessagesOf(clientMainJs, i18n.messages),
  });
  const prelude = `${inlineModule(icuRuntimeJs)}
const ocarinaI18n = (() => {
  const { locale, messages } = ${payload};
  const compiled = new Map();
  const t = (key, params = {}) => {
    let nodes = compiled.get(key);
    if (!nodes) {
      nodes = parseIcu(messages[key] ?? '');
      compiled.set(key, nodes);
    }
    return formatIcuNodes(nodes, params, locale);
  };
  return { locale, t };
})();
`;
  return `${prelude}${clientMainJs}`;
}
