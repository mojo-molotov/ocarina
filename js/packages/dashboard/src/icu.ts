/**
 * Minimal ICU MessageFormat subset: `{var}`, `{n, plural, …}` (with `#`), and `{x, select, …}`.
 * Zero dependencies, shared between Node page rendering and the inlined browser client.
 */

export type IcuParams = Readonly<Record<string, string | number>>;

export type IcuNode =
  | { kind: 'text'; value: string }
  | { kind: 'var'; name: string }
  | { kind: 'pound' }
  | { kind: 'plural'; name: string; options: Readonly<Record<string, readonly IcuNode[]>> }
  | { kind: 'select'; name: string; options: Readonly<Record<string, readonly IcuNode[]>> };

export class IcuSyntaxError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'IcuSyntaxError';
  }
}

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
const PLURAL_KEY = /^(?:=\d+|zero|one|two|few|many|other)$/;
const SELECT_KEY = /^[A-Za-z0-9_-]+$/;
const MAX_DEPTH = 2;

export function parseIcu(pattern: string): IcuNode[] {
  let pos = 0;
  const len = pattern.length;

  const skipSpace = (): void => {
    while (pos < len && /\s/.test(pattern[pos] ?? '')) pos += 1;
  };

  const readToken = (): string => {
    skipSpace();
    const start = pos;
    while (pos < len && !/[\s{},]/.test(pattern[pos] ?? '')) pos += 1;
    return pattern.slice(start, pos);
  };

  const parseNodes = (inPlural: boolean, depth: number): IcuNode[] => {
    const nodes: IcuNode[] = [];
    let text = '';
    const flush = (): void => {
      if (text !== '') {
        nodes.push({ kind: 'text', value: text });
        text = '';
      }
    };

    while (pos < len) {
      const ch = pattern[pos];
      if (ch === '}') {
        if (depth === 0) throw new IcuSyntaxError(`Unexpected "}" at position ${String(pos)}`);
        flush();
        return nodes;
      }
      if (ch === "'") {
        const next = pattern[pos + 1];
        if (next === "'") {
          text += "'";
          pos += 2;
          continue;
        }
        if (next === '{' || next === '}' || (inPlural && next === '#')) {
          pos += 1;
          while (pos < len) {
            if (pattern[pos] === "'") {
              if (pattern[pos + 1] === "'") {
                text += "'";
                pos += 2;
              } else {
                pos += 1;
                break;
              }
            } else {
              text += pattern[pos] ?? '';
              pos += 1;
            }
          }
          continue;
        }
        text += "'";
        pos += 1;
        continue;
      }
      if (ch === '#' && inPlural) {
        flush();
        nodes.push({ kind: 'pound' });
        pos += 1;
        continue;
      }
      if (ch === '{') {
        flush();
        nodes.push(parseArg(inPlural, depth));
        continue;
      }
      text += ch ?? '';
      pos += 1;
    }

    if (depth > 0) throw new IcuSyntaxError('Unclosed "{"');
    flush();
    return nodes;
  };

  const parseArg = (inPlural: boolean, depth: number): IcuNode => {
    pos += 1; // consume '{'
    const name = readToken();
    if (!IDENT.test(name)) {
      throw new IcuSyntaxError(`Invalid variable name "${name}" at position ${String(pos)}`);
    }
    skipSpace();
    if (pattern[pos] === '}') {
      pos += 1;
      return { kind: 'var', name };
    }
    if (pattern[pos] !== ',') {
      throw new IcuSyntaxError(`Expected "," or "}" after "${name}" at position ${String(pos)}`);
    }
    pos += 1; // consume ','
    const kind = readToken();
    if (kind !== 'plural' && kind !== 'select') {
      throw new IcuSyntaxError(`Unsupported ICU type "${kind}" (only plural and select)`);
    }
    if (depth >= MAX_DEPTH) {
      throw new IcuSyntaxError(`Nesting too deep at "${name}"`);
    }
    skipSpace();
    if (pattern[pos] !== ',') {
      throw new IcuSyntaxError(`Expected "," after "${kind}" at position ${String(pos)}`);
    }
    pos += 1; // consume ','

    const options: Record<string, IcuNode[]> = {};
    const keyRe = kind === 'plural' ? PLURAL_KEY : SELECT_KEY;
    while (pos < len) {
      skipSpace();
      if (pattern[pos] === '}') {
        pos += 1;
        if (!Object.hasOwn(options, 'other')) {
          throw new IcuSyntaxError(`Missing "other" branch in ${kind} "${name}"`);
        }
        return { kind, name, options };
      }
      const key = readToken();
      if (!keyRe.test(key)) {
        throw new IcuSyntaxError(`Invalid ${kind} key "${key}" at position ${String(pos)}`);
      }
      if (Object.hasOwn(options, key)) {
        throw new IcuSyntaxError(`Duplicate ${kind} key "${key}" in "${name}"`);
      }
      skipSpace();
      if (pattern[pos] !== '{') {
        throw new IcuSyntaxError(`Expected "{" after "${key}" at position ${String(pos)}`);
      }
      pos += 1; // consume '{'
      options[key] = parseNodes(kind === 'plural' ? true : inPlural, depth + 1);
      if (pattern[pos] !== '}') {
        throw new IcuSyntaxError(`Expected "}" closing branch "${key}"`);
      }
      pos += 1; // consume '}'
    }
    throw new IcuSyntaxError(`Unclosed ${kind} "${name}"`);
  };

  return parseNodes(false, 0);
}

const pluralRulesCache = new Map<string, Intl.PluralRules>();
const pluralRulesOf = (locale: string): Intl.PluralRules => {
  let rules = pluralRulesCache.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(locale);
    pluralRulesCache.set(locale, rules);
  }
  return rules;
};

export function formatIcuNodes(
  nodes: readonly IcuNode[],
  params: IcuParams,
  locale: string,
  pluralValue?: number,
  formatNumber: (n: number) => string = String,
): string {
  let out = '';
  for (const node of nodes) {
    if (node.kind === 'text') {
      out += node.value;
    } else if (node.kind === 'pound') {
      out += pluralValue === undefined ? '#' : formatNumber(pluralValue);
    } else if (node.kind === 'var') {
      const value = params[node.name];
      if (value !== undefined) {
        out += typeof value === 'number' ? formatNumber(value) : value;
      }
    } else if (node.kind === 'plural') {
      const raw = params[node.name];
      const num = typeof raw === 'number' ? raw : Number(raw ?? 0);
      const exact = node.options[`=${String(num)}`];
      const branch =
        exact ?? node.options[pluralRulesOf(locale).select(num)] ?? node.options['other'];
      if (branch) out += formatIcuNodes(branch, params, locale, num, formatNumber);
    } else {
      const key = String(params[node.name] ?? '');
      const branch = node.options[key] ?? node.options['other'];
      if (branch) out += formatIcuNodes(branch, params, locale, pluralValue, formatNumber);
    }
  }
  return out;
}

export function formatIcu(
  pattern: string,
  params: IcuParams = {},
  locale = 'en',
  formatNumber: (n: number) => string = String,
): string {
  return formatIcuNodes(parseIcu(pattern), params, locale, undefined, formatNumber);
}

export interface IcuInspection {
  variables: Set<string>;
  plurals: { variable: string; categories: Set<string> }[];
  selects: { variable: string; keys: Set<string> }[];
}

export function inspectIcu(pattern: string): IcuInspection {
  const variables = new Set<string>();
  const plurals: { variable: string; categories: Set<string> }[] = [];
  const selects: { variable: string; keys: Set<string> }[] = [];
  const walk = (nodes: readonly IcuNode[]): void => {
    for (const node of nodes) {
      if (node.kind === 'var') {
        variables.add(node.name);
      } else if (node.kind === 'plural') {
        variables.add(node.name);
        plurals.push({ variable: node.name, categories: new Set(Object.keys(node.options)) });
        for (const branch of Object.values(node.options)) walk(branch);
      } else if (node.kind === 'select') {
        variables.add(node.name);
        selects.push({ variable: node.name, keys: new Set(Object.keys(node.options)) });
        for (const branch of Object.values(node.options)) walk(branch);
      }
    }
  };
  walk(parseIcu(pattern));
  return { variables, plurals, selects };
}

export interface LocaleFormatters {
  readonly number: (n: number) => string;
  readonly percent: (ratio: number, decimals?: number) => string;
  readonly duration: (seconds: number | null, unknown: string) => string;
  readonly seconds: (n: number) => string;
  readonly compare: (a: string, b: string) => number;
  readonly list: (items: readonly string[]) => string;
}

export function createFormatters(locale: string): LocaleFormatters {
  const numFmt = new Intl.NumberFormat(locale);
  const sec1Fmt = new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'second',
    unitDisplay: 'short',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const sec0Fmt = new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'second',
    unitDisplay: 'short',
    maximumFractionDigits: 0,
  });
  const minFmt = new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'minute',
    unitDisplay: 'short',
    maximumFractionDigits: 0,
  });
  const hrFmt = new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'hour',
    unitDisplay: 'short',
    maximumFractionDigits: 0,
  });
  const pct0Fmt = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 0,
  });
  const pct1Fmt = new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const collator = new Intl.Collator(locale);
  const listFmt = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' });

  return {
    number: (n: number): string => numFmt.format(n),
    percent: (ratio: number, decimals = 0): string =>
      decimals > 0 ? pct1Fmt.format(ratio) : pct0Fmt.format(ratio),
    duration: (seconds: number | null, unknown: string): string => {
      if (seconds === null) return unknown;
      if (seconds < 10) return sec1Fmt.format(seconds);
      const total = Math.round(seconds);
      const [h, m, s] = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60];
      if (h > 0) return `${hrFmt.format(h)} ${minFmt.format(m)}`;
      return m > 0 ? `${minFmt.format(m)} ${sec0Fmt.format(s)}` : sec0Fmt.format(s);
    },
    seconds: (n: number): string => sec0Fmt.format(n),
    compare: (a: string, b: string): number => collator.compare(a, b),
    list: (items: readonly string[]): string => listFmt.format(items),
  };
}
