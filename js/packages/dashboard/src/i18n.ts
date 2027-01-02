/** Translation catalog loading, strict categorized validation, Intl formatters, and client packaging. */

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
  /** Force RTL (`true`) or LTR (`false`). Default: automatic from the locale tag. */
  rtl?: boolean | undefined;
}

/** Built-in locale code ("en", "fr"), path to a JSON catalog file, or an inline { locale, messages } object. */
export type LocaleInput = string | LocaleConfig;

export type LocaleErrorCategory =
  | 'structure'
  | 'missing_keys'
  | 'icu_syntax'
  | 'variables'
  | 'select_branches'
  | 'plural_categories';

export interface LocaleIssue {
  readonly category: LocaleErrorCategory;
  readonly key: string | null;
  readonly message: string;
}

export interface LocaleCheckResult {
  readonly source: string;
  readonly locale: string | null;
  readonly dir: TextDirection | null;
  readonly dirForced: boolean;
  readonly keyCount: number;
  readonly errors: readonly LocaleIssue[];
  readonly warnings: readonly string[];
  readonly i18n: I18n | null;
}

const CATEGORY_ORDER: readonly LocaleErrorCategory[] = [
  'structure',
  'missing_keys',
  'icu_syntax',
  'variables',
  'select_branches',
  'plural_categories',
];

const CATEGORY_LABELS: Record<LocaleErrorCategory, string> = {
  structure: 'Format & structure',
  missing_keys: 'Missing keys',
  icu_syntax: 'ICU syntax',
  variables: 'Variables',
  select_branches: 'Select branches',
  plural_categories: 'Plural categories',
};

export class LocaleError extends Error {
  override name = 'LocaleError';
  readonly issues: readonly LocaleIssue[];
  readonly warnings: readonly string[];

  constructor(
    message: string,
    issues: readonly LocaleIssue[] = [],
    warnings: readonly string[] = [],
  ) {
    super(message);
    this.issues = issues;
    this.warnings = warnings;
  }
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

export function directionOf(locale: string, rtl?: boolean): TextDirection {
  if (rtl !== undefined) return rtl ? 'rtl' : 'ltr';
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

export function createI18n(locale = 'en', messages: Catalog = EN_CATALOG, rtl?: boolean): I18n {
  const dir = directionOf(locale, rtl);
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

/** Levenshtein distance bounded to maxDist for helpful "did you mean" suggestions on unknown keys. */
function editDistance(a: string, b: string, maxDist = 2): number {
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const curr = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(
        (prev[j] ?? maxDist + 1) + 1,
        (curr[j - 1] ?? maxDist + 1) + 1,
        (prev[j - 1] ?? maxDist + 1) + cost,
      );
      curr.push(val);
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    prev = curr;
  }
  return prev[b.length] ?? maxDist + 1;
}

function closestKey(unknownKey: string): string | null {
  let best: string | null = null;
  let bestDist = 3;
  for (const candidate of EN_KEYS) {
    const dist = editDistance(unknownKey, candidate, 2);
    if (dist < bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return best;
}

function parseCanonicalLocale(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  try {
    const [canonical] = Intl.getCanonicalLocales(trimmed);
    return canonical ?? null;
  } catch {
    return null;
  }
}

export function formatLocaleReport(result: LocaleCheckResult): string {
  const { source, locale, dir, dirForced, keyCount, errors, warnings } = result;
  if (errors.length === 0) {
    const warnPart =
      warnings.length === 0
        ? '0 warnings'
        : `${String(warnings.length)} ${warnings.length === 1 ? 'warning' : 'warnings'}`;
    const dirNote =
      dir === null ? '' : dirForced ? `, direction: ${dir} (forced)` : `, direction: ${dir}`;
    const head = `${source}: OK (locale "${locale ?? ''}"${dirNote}, ${String(keyCount)} keys checked, ${warnPart})`;
    if (warnings.length === 0) return head;
    return [
      head,
      '',
      `[Unknown keys (warnings)] (${String(warnings.length)})`,
      ...warnings.map((w) => `  - ${w}`),
    ].join('\n');
  }

  const errPart = `${String(errors.length)} ${errors.length === 1 ? 'error' : 'errors'}`;
  const warnPart =
    warnings.length === 0
      ? ''
      : `, ${String(warnings.length)} ${warnings.length === 1 ? 'warning' : 'warnings'}`;
  const locPart = locale === null ? '' : `locale "${locale}", `;
  const lines: string[] = [`Invalid translation file ${source} (${locPart}${errPart}${warnPart}):`];

  for (const category of CATEGORY_ORDER) {
    const group = errors.filter((issue) => issue.category === category);
    if (group.length === 0) continue;
    lines.push('', `[${CATEGORY_LABELS[category]}] (${String(group.length)})`);
    for (const issue of group) {
      lines.push(
        issue.key === null ? `  - ${issue.message}` : `  - key "${issue.key}": ${issue.message}`,
      );
    }
  }

  if (warnings.length > 0) {
    lines.push('', `[Unknown keys (warnings)] (${String(warnings.length)})`);
    for (const warning of warnings) lines.push(`  - ${warning}`);
  }

  return lines.join('\n');
}

const MAX_LISTED_MISSING = 25;

/**
 * Inspect a catalog and aggregate every error across all categories without stopping at the first
 * failure. Returns a structured `LocaleCheckResult` (never throws).
 */
export function inspectCatalog(
  rawLocale: string,
  rawMessages: unknown,
  source: string,
  rtl?: boolean,
): LocaleCheckResult {
  const errors: LocaleIssue[] = [];
  const warnings: string[] = [];

  const locale = parseCanonicalLocale(rawLocale);
  if (locale === null) {
    errors.push({
      category: 'structure',
      key: null,
      message:
        rawLocale.trim() === ''
          ? 'locale tag must not be empty (expected e.g. "fr", "fr-CA", or "ar")'
          : `invalid BCP 47 locale tag "${rawLocale}" (expected e.g. "fr", "fr-CA", or "ar")`,
    });
  }

  if (!isPlainObject(rawMessages)) {
    errors.push({
      category: 'structure',
      key: null,
      message: `must be a flat JSON object mapping message keys to strings (got ${describeType(rawMessages)})`,
    });
    return {
      source,
      locale,
      dir: locale === null ? null : directionOf(locale, rtl),
      dirForced: rtl !== undefined,
      keyCount: EN_KEYS.length,
      errors,
      warnings,
      i18n: null,
    };
  }

  const requiredPluralCategories =
    locale === null ? null : new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
  const accepted: Record<string, string> = {};

  for (const [key, value] of Object.entries(rawMessages)) {
    if (typeof value !== 'string') {
      if (isPlainObject(value)) {
        const example = EN_KEYS.find((k) => k.startsWith(`${key}.`)) ?? 'verdict.title.failed';
        errors.push({
          category: 'structure',
          key,
          message: `must be a string, got object (nested objects are not supported; use flat dotted keys such as "${example}")`,
        });
      } else {
        errors.push({
          category: 'structure',
          key,
          message: `must be a string (got ${describeType(value)})`,
        });
      }
      continue;
    }

    if (!Object.hasOwn(EN_CATALOG, key)) {
      const suggestion = closestKey(key);
      const hint = suggestion === null ? '' : ` (did you mean "${suggestion}"?)`;
      warnings.push(`${source}: unknown key "${key}"${hint} (ignored)`);
      continue;
    }

    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- guarded by Object.hasOwn
    const msgKey = key as MessageKey;
    if (value.trim() === '') {
      errors.push({
        category: 'structure',
        key,
        message: 'must be a non-empty string',
      });
      continue;
    }

    let info: IcuInspection;
    try {
      info = inspectIcu(value);
    } catch (error) {
      const reason = error instanceof IcuSyntaxError ? error.message : String(error);
      errors.push({ category: 'icu_syntax', key, message: reason });
      continue;
    }

    const enInfo = EN_INSPECTIONS.get(msgKey);
    if (enInfo) {
      // 1. Variables exact match.
      for (const variable of info.variables) {
        if (!enInfo.variables.has(variable)) {
          const detail =
            enInfo.variables.size === 0
              ? 'this message takes no variables'
              : `allowed: ${[...enInfo.variables]
                  .toSorted()
                  .map((name) => `{${name}}`)
                  .join(', ')}`;
          errors.push({
            category: 'variables',
            key,
            message: `unknown variable "{${variable}}" (${detail})`,
          });
        }
      }
      for (const variable of enInfo.variables) {
        if (!info.variables.has(variable)) {
          errors.push({
            category: 'variables',
            key,
            message: `missing required variable "{${variable}}"`,
          });
        }
      }

      // 2. Select branches exact match.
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
          errors.push({
            category: 'select_branches',
            key,
            message: `unexpected select on "{${sel.variable}}"`,
          });
          continue;
        }
        const set = userSelects.get(sel.variable) ?? new Set<string>();
        for (const k of sel.keys) {
          set.add(k);
          if (!enKeys.has(k)) {
            errors.push({
              category: 'select_branches',
              key,
              message: `select "${sel.variable}" has unknown branch "${k}" (allowed: ${[...enKeys].toSorted().join(', ')})`,
            });
          }
        }
        userSelects.set(sel.variable, set);
      }
      for (const [variable, enKeys] of enSelects) {
        const gotKeys = userSelects.get(variable);
        if (!gotKeys) {
          errors.push({
            category: 'select_branches',
            key,
            message: `missing select on "{${variable}}" (expected branches: ${[...enKeys].toSorted().join(', ')})`,
          });
          continue;
        }
        for (const expectedKey of enKeys) {
          if (!gotKeys.has(expectedKey)) {
            errors.push({
              category: 'select_branches',
              key,
              message: `select "${variable}" is missing branch "${expectedKey}"`,
            });
          }
        }
      }

      // 3. Plural categories completeness for target locale.
      if (requiredPluralCategories !== null && locale !== null) {
        const seenPluralErrors = new Set<string>();
        for (const pl of info.plurals) {
          const missingCats = requiredPluralCategories.filter((cat) => !pl.categories.has(cat));
          if (missingCats.length > 0) {
            const msg =
              missingCats.length === 1
                ? `plural "${pl.variable}" is missing required category "${missingCats[0] ?? ''}" for locale "${locale}" (required: ${requiredPluralCategories.join(', ')})`
                : `plural "${pl.variable}" is missing required categories ${missingCats.map((c) => `"${c}"`).join(', ')} for locale "${locale}" (required: ${requiredPluralCategories.join(', ')})`;
            if (!seenPluralErrors.has(msg)) {
              seenPluralErrors.add(msg);
              errors.push({ category: 'plural_categories', key, message: msg });
            }
          }
        }
        if (requiredPluralCategories.length > 1) {
          for (const variable of new Set(enInfo.plurals.map((p) => p.variable))) {
            if (!info.plurals.some((p) => p.variable === variable)) {
              errors.push({
                category: 'plural_categories',
                key,
                message: `missing plural for "{${variable}}" (required categories for "${locale}": ${requiredPluralCategories.join(', ')})`,
              });
            }
          }
        }
      }
    }

    accepted[msgKey] = value;
  }

  const missingKeys = EN_KEYS.filter((key) => !Object.hasOwn(rawMessages, key));
  if (missingKeys.length > 0) {
    for (const key of missingKeys.slice(0, MAX_LISTED_MISSING)) {
      errors.push({
        category: 'missing_keys',
        key,
        message: 'missing required key (partial translations are not allowed)',
      });
    }
    if (missingKeys.length > MAX_LISTED_MISSING) {
      const rest = missingKeys.slice(MAX_LISTED_MISSING);
      const byPrefix = new Map<string, number>();
      for (const key of rest) {
        const prefix = key.split('.')[0] ?? key;
        byPrefix.set(prefix, (byPrefix.get(prefix) ?? 0) + 1);
      }
      const summary = [...byPrefix.entries()]
        .map(([prefix, count]) => `${prefix}.*: ${String(count)}`)
        .join(', ');
      errors.push({
        category: 'missing_keys',
        key: null,
        message: `… and ${String(rest.length)} more missing keys (${summary}; ${String(missingKeys.length)} missing in total)`,
      });
    }
  }

  const dir = locale === null ? null : directionOf(locale, rtl);
  const i18n =
    errors.length === 0 && locale !== null
      ? // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- every MessageKey validated above
        createI18n(locale, accepted as Catalog, rtl)
      : null;

  return {
    source,
    locale,
    dir,
    dirForced: rtl !== undefined,
    keyCount: EN_KEYS.length,
    errors,
    warnings,
    i18n,
  };
}

/**
 * Strictly validate a translation catalog against `en.json` and the target locale's CLDR plural rules.
 * Throws a categorized `LocaleError` if any error is found; emits warnings for unknown keys when valid.
 */
export function validateCatalog(
  rawLocale: string,
  rawMessages: unknown,
  source: string,
  warn: (message: string) => void = () => undefined,
  rtl?: boolean,
): I18n {
  const result = inspectCatalog(rawLocale, rawMessages, source, rtl);
  if (result.i18n === null) {
    throw new LocaleError(formatLocaleReport(result), result.errors, result.warnings);
  }
  for (const message of result.warnings) warn(message);
  return result.i18n;
}

/**
 * Inspect a locale input (built-in code, file path, or inline config) and return the full
 * categorized validation report without throwing. Ideal for `--check-locale`.
 */
export async function checkLocale(input: LocaleInput, rtl?: boolean): Promise<LocaleCheckResult> {
  if (typeof input === 'string') {
    if (isBuiltinLocale(input)) {
      const url = new URL(`./locales/${input}.json`, import.meta.url);
      const raw: unknown = JSON.parse(await readFile(url, 'utf8'));
      return inspectCatalog(input, raw, `${input}.json`, rtl);
    }
    const looksLikeFile =
      input.endsWith('.json') || input.includes('/') || input.includes('\\') || existsSync(input);
    if (!looksLikeFile) {
      return {
        source: input,
        locale: null,
        dir: null,
        dirForced: rtl !== undefined,
        keyCount: EN_KEYS.length,
        errors: [
          {
            category: 'structure',
            key: null,
            message: `Unknown built-in locale "${input}". Built-in locales: ${BUILTIN_LOCALES.join(', ')}. Pass a path to a JSON file such as "${input}.json" for another language.`,
          },
        ],
        warnings: [],
        i18n: null,
      };
    }
    let text: string;
    try {
      text = await readFile(input, 'utf8');
    } catch (error) {
      const code =
        error instanceof Error && 'code' in error ? String((error as { code: unknown }).code) : '';
      return {
        source: input,
        locale: null,
        dir: null,
        dirForced: rtl !== undefined,
        keyCount: EN_KEYS.length,
        errors: [
          {
            category: 'structure',
            key: null,
            message: `cannot read translation file${code ? ` (${code})` : ''}`,
          },
        ],
        warnings: [],
        i18n: null,
      };
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      return {
        source: input,
        locale: null,
        dir: null,
        dirForced: rtl !== undefined,
        keyCount: EN_KEYS.length,
        errors: [
          {
            category: 'structure',
            key: null,
            message: `not valid JSON: ${detail}`,
          },
        ],
        warnings: [],
        i18n: null,
      };
    }
    const tag = basename(input, '.json');
    return inspectCatalog(tag, parsed, input, rtl);
  }

  if (!isPlainObject(input)) {
    return {
      source: 'locale',
      locale: null,
      dir: null,
      dirForced: rtl !== undefined,
      keyCount: EN_KEYS.length,
      errors: [
        {
          category: 'structure',
          key: null,
          message: 'locale must be a locale code, file path, or { locale, messages } object',
        },
      ],
      warnings: [],
      i18n: null,
    };
  }

  const {
    locale,
    messages,
    rtl: configRtl,
  } = input as {
    locale?: unknown;
    messages?: unknown;
    rtl?: boolean | undefined;
  };
  const effectiveRtl = rtl ?? configRtl;
  if (typeof locale !== 'string') {
    return {
      source: 'locale',
      locale: null,
      dir: null,
      dirForced: effectiveRtl !== undefined,
      keyCount: EN_KEYS.length,
      errors: [
        {
          category: 'structure',
          key: null,
          message: `locale.locale must be a string (got ${describeType(locale)})`,
        },
      ],
      warnings: [],
      i18n: null,
    };
  }
  return inspectCatalog(locale, messages, `locale "${locale}"`, effectiveRtl);
}

/**
 * Load and strictly validate a locale from a built-in code (`en`, `fr`), a JSON file path
 * (e.g. `it.json` or `./locales/pt-BR.json`), or an inline `{ locale, messages }` object.
 */
export async function resolveLocale(
  input: LocaleInput | undefined,
  warn: (message: string) => void = () => undefined,
  rtl?: boolean,
): Promise<I18n> {
  if (input === undefined || input === 'en') {
    return rtl === undefined ? defaultI18n : createI18n('en', EN_CATALOG, rtl);
  }
  const result = await checkLocale(input, rtl);
  if (result.i18n === null) {
    throw new LocaleError(formatLocaleReport(result), result.errors, result.warnings);
  }
  for (const message of result.warnings) warn(message);
  return result.i18n;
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
  // Escape `<` so no translation string (e.g. `</SCRIPT>` or `<!--`) can close the inline <script>.
  const payload = JSON.stringify({
    locale: i18n.locale,
    dir: i18n.dir,
    messages: clientMessagesOf(clientMainJs, i18n.messages),
  }).replaceAll('<', String.raw`\u003c`);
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
