/** Translation catalog loading, strict build-time validation, Intl formatters, and client packaging. */

import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import {
  createFormatters,
  formatIcuNodes,
  type IcuInspection,
  type IcuNode,
  type IcuParams,
  IcuSyntaxError,
  inspectIcu,
  type LocaleFormatters,
  parseIcu,
} from './icu.ts';
import type enCatalog from './locales/en.json';

export type MessageKey = keyof typeof enCatalog;
export type Catalog = Readonly<Record<MessageKey, string>>;
export type TextDirection = 'ltr' | 'rtl';

export interface LocaleConfig {
  /** BCP 47 language tag, such as "fr", "fr-CA", or "ar". */
  locale: string;
  /** Flat map of every message key to an ICU string. Partial catalogs are rejected. */
  messages: Readonly<Record<string, unknown>>;
}

/** Built-in locale code ("en", "fr"), path to a JSON catalog file, or an inline { locale, messages } object. */
export type LocaleInput = string | LocaleConfig;

export class LocaleError extends Error {
  override name = 'LocaleError';
}

export const BUILTIN_LOCALES = ['en', 'fr'] as const;
type BuiltinLocale = (typeof BUILTIN_LOCALES)[number];

const isBuiltinLocale = (value: string): value is BuiltinLocale =>
  (BUILTIN_LOCALES as readonly string[]).includes(value);

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- bundled en.json matches MessageKey
export const EN_CATALOG: Catalog = JSON.parse(
  readFileSync(new URL('./locales/en.json', import.meta.url), 'utf8'),
) as Catalog;

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- EN_CATALOG keys are MessageKey
const EN_KEYS = Object.keys(EN_CATALOG) as MessageKey[];
const EN_INSPECTIONS = new Map<MessageKey, IcuInspection>(
  EN_KEYS.map((key) => [key, inspectIcu(EN_CATALOG[key])]),
);

const RTL_LANGUAGES = new Set([
  'ar',
  'arc',
  'dv',
  'fa',
  'ha',
  'he',
  'khw',
  'ks',
  'ku',
  'ps',
  'ur',
  'yi',
]);

export function directionOf(locale: string): TextDirection {
  const loc = new Intl.Locale(locale) as Intl.Locale & {
    getTextInfo?: () => { direction: string };
    textInfo?: { direction: string };
  };
  const dir = loc.getTextInfo?.().direction ?? loc.textInfo?.direction;
  if (dir === 'rtl' || dir === 'ltr') return dir;
  return RTL_LANGUAGES.has(loc.language) ? 'rtl' : 'ltr';
}

export interface I18n {
  readonly locale: string;
  readonly dir: TextDirection;
  readonly messages: Catalog;
  readonly format: LocaleFormatters;
  readonly t: (key: MessageKey, params?: IcuParams) => string;
}

export function createI18n(locale = 'en', messages: Catalog = EN_CATALOG): I18n {
  const dir = directionOf(locale);
  const format = createFormatters(locale);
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
    dir,
    messages,
    format,
    t(key: MessageKey, params: IcuParams = {}): string {
      return formatIcuNodes(getNodes(key), params, locale, undefined, format.number);
    },
  };
}

export const defaultI18n: I18n = createI18n('en', EN_CATALOG);

const describeType = (value: unknown): string =>
  value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function canonicalLocale(raw: string, source: string): string {
  const trimmed = raw.trim();
  if (trimmed === '') {
    throw new LocaleError(
      `${source}: locale tag must not be empty (expected e.g. "fr", "fr-CA", or "ar")`,
    );
  }
  try {
    const [canonical] = Intl.getCanonicalLocales(trimmed);
    if (canonical === undefined) {
      throw new LocaleError(
        `${source}: invalid BCP 47 locale tag "${raw}" (expected e.g. "fr", "fr-CA", or "ar")`,
      );
    }
    return canonical;
  } catch (error) {
    if (error instanceof LocaleError) throw error;
    throw new LocaleError(
      `${source}: invalid BCP 47 locale tag "${raw}" (expected e.g. "fr", "fr-CA", or "ar")`,
    );
  }
}

const MAX_LISTED_MISSING = 20;

/**
 * Strictly validate a translation catalog against `en.json` and the target locale's CLDR plural rules.
 * Every structural, syntax, variable, select-branch, plural-category, or missing-key problem fails
 * the build with a single `LocaleError`. Unknown keys emit a warning when everything else is valid.
 */
export function validateCatalog(
  rawLocale: string,
  rawMessages: unknown,
  source: string,
  warn: (message: string) => void = () => undefined,
): I18n {
  const locale = canonicalLocale(rawLocale, source);
  if (!isPlainObject(rawMessages)) {
    throw new LocaleError(
      `${source}: must be a flat JSON object mapping message keys to strings (got ${describeType(rawMessages)})`,
    );
  }

  const requiredPluralCategories = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
  const errors: string[] = [];
  const warnings: string[] = [];
  const accepted: Record<string, string> = {};

  for (const [key, value] of Object.entries(rawMessages)) {
    if (typeof value !== 'string') {
      if (isPlainObject(value)) {
        const example = EN_KEYS.find((k) => k.startsWith(`${key}.`)) ?? 'verdict.title.failed';
        errors.push(
          `key "${key}": must be a string, got object (nested objects are not supported; use flat dotted keys such as "${example}")`,
        );
      } else {
        errors.push(`key "${key}": must be a string (got ${describeType(value)})`);
      }
      continue;
    }

    if (!Object.hasOwn(EN_CATALOG, key)) {
      warnings.push(`${source}: unknown key "${key}" (ignored)`);
      continue;
    }

    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- guarded by Object.hasOwn
    const msgKey = key as MessageKey;
    if (value.trim() === '') {
      errors.push(`key "${key}": must be a non-empty string`);
      continue;
    }

    let info: IcuInspection;
    try {
      info = inspectIcu(value);
    } catch (error) {
      const reason = error instanceof IcuSyntaxError ? error.message : String(error);
      errors.push(`key "${key}": ${reason}`);
      continue;
    }

    const enInfo = EN_INSPECTIONS.get(msgKey);
    if (enInfo) {
      // 1. Variable exact match (no unknown variables, no missing variables).
      for (const variable of info.variables) {
        if (!enInfo.variables.has(variable)) {
          if (enInfo.variables.size === 0) {
            errors.push(
              `key "${key}": unknown variable "{${variable}}" (this message takes no variables)`,
            );
          } else {
            const allowed = [...enInfo.variables]
              .toSorted()
              .map((name) => `{${name}}`)
              .join(', ');
            errors.push(`key "${key}": unknown variable "{${variable}}" (allowed: ${allowed})`);
          }
        }
      }
      for (const variable of enInfo.variables) {
        if (!info.variables.has(variable)) {
          errors.push(`key "${key}": missing required variable "{${variable}}"`);
        }
      }

      // 2. Select exact match (no unknown branch keys, no missing branches).
      const enSelects = new Map<string, Set<string>>();
      for (const sel of enInfo.selects) {
        const set = enSelects.get(sel.variable) ?? new Set<string>();
        for (const k of sel.keys) set.add(k);
        enSelects.set(sel.variable, set);
      }
      const userSelects = new Map<string, Set<string>>();
      for (const sel of info.selects) {
        const enKeys = enSelects.get(sel.variable);
        if (!enKeys) {
          errors.push(`key "${key}": unexpected select on "{${sel.variable}}"`);
          continue;
        }
        const set = userSelects.get(sel.variable) ?? new Set<string>();
        for (const k of sel.keys) {
          set.add(k);
          if (!enKeys.has(k)) {
            errors.push(
              `key "${key}": select "${sel.variable}" has unknown branch "${k}" (allowed: ${[...enKeys].toSorted().join(', ')})`,
            );
          }
        }
        userSelects.set(sel.variable, set);
      }
      for (const [variable, enKeys] of enSelects) {
        const gotKeys = userSelects.get(variable);
        if (!gotKeys) {
          errors.push(
            `key "${key}": missing select on "{${variable}}" (expected branches: ${[...enKeys].toSorted().join(', ')})`,
          );
          continue;
        }
        for (const expectedKey of enKeys) {
          if (!gotKeys.has(expectedKey)) {
            errors.push(`key "${key}": select "${variable}" is missing branch "${expectedKey}"`);
          }
        }
      }

      // 3. Plural categories completeness for target locale.
      for (const pl of info.plurals) {
        for (const category of requiredPluralCategories) {
          if (!pl.categories.has(category)) {
            errors.push(
              `key "${key}": plural "${pl.variable}" is missing required category "${category}" for locale "${locale}" (required: ${requiredPluralCategories.join(', ')})`,
            );
          }
        }
      }
      if (requiredPluralCategories.length > 1) {
        for (const enPl of enInfo.plurals) {
          if (!info.plurals.some((p) => p.variable === enPl.variable)) {
            errors.push(
              `key "${key}": missing plural for "{${enPl.variable}}" (required categories for "${locale}": ${requiredPluralCategories.join(', ')})`,
            );
          }
        }
      }
    }

    accepted[msgKey] = value;
  }

  const missingKeys = EN_KEYS.filter((key) => !Object.hasOwn(rawMessages, key));
  if (missingKeys.length > 0) {
    for (const key of missingKeys.slice(0, MAX_LISTED_MISSING)) {
      errors.push(`missing required key "${key}"`);
    }
    if (missingKeys.length > MAX_LISTED_MISSING) {
      errors.push(
        `… and ${String(missingKeys.length - MAX_LISTED_MISSING)} more missing keys (${String(missingKeys.length)} missing in total)`,
      );
    }
  }

  if (errors.length > 0) {
    const noun = errors.length === 1 ? 'error' : 'errors';
    throw new LocaleError(
      `Invalid translation file ${source} (${String(errors.length)} ${noun}):\n${errors.map((e) => `- ${e}`).join('\n')}`,
    );
  }

  for (const message of warnings) warn(message);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- every MessageKey validated above
  return createI18n(locale, accepted as Catalog);
}

/**
 * Load and strictly validate a locale from a built-in code (`en`, `fr`), a JSON file path
 * (e.g. `it.json` or `./locales/pt-BR.json`), or an inline `{ locale, messages }` object.
 */
export async function resolveLocale(
  input: LocaleInput | undefined,
  warn: (message: string) => void = () => undefined,
): Promise<I18n> {
  if (input === undefined || input === 'en') return defaultI18n;
  if (typeof input === 'string') {
    if (isBuiltinLocale(input)) {
      const url = new URL(`./locales/${input}.json`, import.meta.url);
      const raw: unknown = JSON.parse(await readFile(url, 'utf8'));
      return validateCatalog(input, raw, `${input}.json`, warn);
    }
    const looksLikeFile =
      input.endsWith('.json') || input.includes('/') || input.includes('\\') || existsSync(input);
    if (!looksLikeFile) {
      throw new LocaleError(
        `Unknown built-in locale "${input}". Built-in locales: ${BUILTIN_LOCALES.join(', ')}. Pass a path to a JSON file such as "${input}.json" for another language.`,
      );
    }
    let text: string;
    try {
      text = await readFile(input, 'utf8');
    } catch (error) {
      const code =
        error instanceof Error && 'code' in error ? String((error as { code: unknown }).code) : '';
      throw new LocaleError(`${input}: cannot read translation file${code ? ` (${code})` : ''}`);
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new LocaleError(`${input} is not valid JSON: ${detail}`);
    }
    const tag = basename(input, '.json');
    return validateCatalog(tag, parsed, input, warn);
  }
  if (!isPlainObject(input)) {
    throw new LocaleError(
      `locale must be a locale code, file path, or { locale, messages } object`,
    );
  }
  const { locale, messages } = input as { locale?: unknown; messages?: unknown };
  if (typeof locale !== 'string') {
    throw new LocaleError(`locale.locale must be a string (got ${describeType(locale)})`);
  }
  return validateCatalog(locale, messages, `locale "${locale}"`, warn);
}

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
 * Build the self-contained script prelude that gives `client/main.ts` its `t()` function and Intl
 * formatters without any runtime dependency or network request.
 */
export function clientScriptWithI18n(
  icuRuntimeJs: string,
  clientMainJs: string,
  i18n: I18n,
): string {
  const payload = JSON.stringify({
    locale: i18n.locale,
    dir: i18n.dir,
    messages: clientMessagesOf(clientMainJs, i18n.messages),
  });
  const prelude = `${inlineModule(icuRuntimeJs)}
const ocarinaI18n = (() => {
  const { locale, dir, messages } = ${payload};
  const format = createFormatters(locale);
  const compiled = new Map();
  const t = (key, params = {}) => {
    let nodes = compiled.get(key);
    if (!nodes) {
      nodes = parseIcu(messages[key] ?? '');
      compiled.set(key, nodes);
    }
    return formatIcuNodes(nodes, params, locale, undefined, format.number);
  };
  return { locale, dir, format, t };
})();
`;
  return `${prelude}${clientMainJs}`;
}
