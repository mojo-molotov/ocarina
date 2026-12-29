/** The design tokens, the default theme, and what a project may change. */

/** Every token is a CSS custom property, `--oc-<name>`. The status colors only ever mean a status. */
const LIGHT = {
  bg: '#faf9f6',
  surface: '#ffffff',
  'surface-alt': '#f0eee9',
  ink: '#171715',
  'ink-soft': '#44423d',
  muted: '#5e5c56',
  border: '#d6d2c8',
  accent: '#171715',
  'accent-ink': '#faf9f6',
  passed: '#156a3e',
  failed: '#b42318',
  skipped: '#5e5c56',
  flaky: '#8a4607',
  warning: '#704d00',
  crash: '#4336ad',
};

export type Token = keyof typeof LIGHT;
export type Tokens = Record<Token, string>;

const DARK: Tokens = {
  bg: '#111211',
  surface: '#191a19',
  'surface-alt': '#242523',
  ink: '#f3f2ee',
  'ink-soft': '#cfcdc6',
  muted: '#a19f97',
  border: '#373935',
  accent: '#f3f2ee',
  'accent-ink': '#111211',
  passed: '#5cc993',
  failed: '#f87b72',
  skipped: '#a19f97',
  flaky: '#f0b356',
  warning: '#e7cf4e',
  crash: '#afa6fb',
};

/** What a project gives, in a JSON file or in code. Everything is optional. */
export interface Theme {
  /** Name at the top of the page. */
  title?: string;
  light?: Partial<Tokens>;
  dark?: Partial<Tokens>;
  /** Font stacks. */
  fonts?: { text?: string; title?: string; mono?: string };
  /** Corner radius, such as `6px`. */
  radius?: string;
}

export interface ResolvedTheme {
  title: string;
  light: Tokens;
  dark: Tokens;
  fonts: { text: string; title: string; mono: string };
  radius: string;
}

export class ThemeError extends Error {
  override name = 'ThemeError';
}

const HEX = /^#[0-9a-f]{6}$/i;
const FONT = /^[\w\s,'"-]+$/;
const LENGTH = /^\d+(\.\d+)?(px|rem|em)$|^0$/;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const onlyKeys = (value: object, keys: readonly string[], where: string): void => {
  const unknown = Object.keys(value).find((key) => !keys.includes(key));
  if (unknown !== undefined) {
    throw new ThemeError(`${where} has no "${unknown}". It has: ${keys.join(', ')}`);
  }
};

function tokens(base: Tokens, given: unknown, where: string): Tokens {
  if (given === undefined) return base;
  if (!isObject(given)) throw new ThemeError(`${where} must be an object`);
  onlyKeys(given, Object.keys(base), where);
  for (const [name, color] of Object.entries(given)) {
    if (typeof color !== 'string' || !HEX.test(color)) {
      throw new ThemeError(`${where}.${name} must be a color such as #1a2b3c`);
    }
  }
  return { ...base, ...given } as Tokens;
}

/** Completes a theme with the default one. Refuses what is not a theme: it goes into the page's CSS. */
export function resolveTheme(theme: unknown = {}): ResolvedTheme {
  if (!isObject(theme)) throw new ThemeError('the theme must be an object');
  onlyKeys(theme, ['title', 'light', 'dark', 'fonts', 'radius'], 'the theme');
  const { title = 'Ocarina', radius = '6px', fonts = {} } = theme;
  if (typeof title !== 'string') throw new ThemeError('title must be a string');
  if (typeof radius !== 'string' || !LENGTH.test(radius)) {
    throw new ThemeError('radius must be a length such as 6px');
  }
  if (!isObject(fonts)) throw new ThemeError('fonts must be an object');
  onlyKeys(fonts, ['text', 'title', 'mono'], 'fonts');
  for (const [name, font] of Object.entries(fonts)) {
    if (typeof font !== 'string' || !FONT.test(font)) {
      throw new ThemeError(`fonts.${name} must be a list of font names`);
    }
  }
  return {
    title,
    radius,
    light: tokens(LIGHT, theme['light'], 'light'),
    dark: tokens(DARK, theme['dark'], 'dark'),
    fonts: {
      text: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
      title: "Charter, 'Bitstream Charter', Georgia, Cambria, 'Times New Roman', serif",
      mono: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
      ...fonts,
    },
  };
}

const luminance = (hex: string): number => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG 2 contrast ratio, from 1 to 21. */
export function contrast(a: string, b: string): number {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

const TEXTS = [
  'ink',
  'ink-soft',
  'muted',
  'passed',
  'failed',
  'skipped',
  'flaky',
  'warning',
  'crash',
] as const;
const GROUNDS = ['bg', 'surface', 'surface-alt'] as const;

/** The pairs of a theme that are hard to read: below 4.5, the AA level for a text. */
export function contrastProblems(theme: ResolvedTheme): string[] {
  return (['light', 'dark'] as const).flatMap((mode) => {
    const colors = theme[mode];
    const pairs: [Token, Token][] = [
      ...TEXTS.flatMap((text) => GROUNDS.map((ground): [Token, Token] => [text, ground])),
      ['accent-ink', 'accent'],
    ];
    return pairs
      .map(([text, ground]) => ({ text, ground, ratio: contrast(colors[text], colors[ground]) }))
      .filter(({ ratio }) => ratio < 4.5)
      .map(({ text, ground, ratio }) => `${mode}: ${text} on ${ground} is ${ratio.toFixed(2)}`);
  });
}

const declarations = (colors: Tokens): string =>
  Object.entries(colors)
    .map(([name, color]) => `--oc-${name}:${color}`)
    .join(';');

/** The theme as CSS. The reader's choice wins over the system's, both ways. */
/** A shadow is dark in both themes: made from the ink, which is light in the dark one, it would glow. */
export function themeCss(theme: ResolvedTheme): string {
  const dark = `color-scheme:dark;--oc-shadow:#000;--oc-shadow-strength:3;${declarations(theme.dark)}`;
  return `:root{color-scheme:light;--oc-shadow:${theme.light.ink};--oc-shadow-strength:1;${declarations(theme.light)};--oc-radius:${theme.radius};--oc-text:${theme.fonts.text};--oc-title:${theme.fonts.title};--oc-mono:${theme.fonts.mono}}
@media(prefers-color-scheme:dark){:root:not([data-theme='light']){${dark}}}
:root[data-theme='dark']{${dark}}`;
}
