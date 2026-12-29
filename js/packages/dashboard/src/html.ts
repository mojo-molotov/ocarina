/** Small helpers for the pages. */

export class Html {
  readonly text: string;
  constructor(text: string) {
    this.text = text;
  }
}

type Part = Html | string | number | null | false | undefined | readonly Part[];

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);

const render = (part: Part): string => {
  if (part === null || part === false || part === undefined) return '';
  if (part instanceof Html) return part.text;
  if (typeof part === 'object') return part.map(render).join('');
  return escapeHtml(String(part));
};

/** Every value is escaped, unless it is itself made by `html`. */
export const html = (strings: TemplateStringsArray, ...parts: Part[]): Html =>
  new Html(strings.reduce((text, s, i) => text + render(parts[i - 1]) + s));

export const raw = (text: string): Html => new Html(text);

/** `2026-12-21 02:48:07 (UTC)` */
export const utc = (iso: string | null): string =>
  iso === null ? 'Unknown' : `${new Date(iso).toISOString().slice(0, 19).replace('T', ' ')} (UTC)`;

/** `1 min 41 s`. A missing duration is never 0. */
export function duration(seconds: number | null): string {
  if (seconds === null) return 'Unknown';
  if (seconds < 10) return `${seconds.toFixed(1)} s`;
  const total = Math.round(seconds);
  const [h, m, s] = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60];
  if (h > 0) return `${String(h)} h ${String(m)} min`;
  return m > 0 ? `${String(m)} min ${String(s)} s` : `${String(s)} s`;
}

export const seconds = (from: string, to: string): number =>
  (Date.parse(to) - Date.parse(from)) / 1000;

export const plural = (count: number, one: string, many = `${one}s`): string =>
  `${String(count)} ${count === 1 ? one : many}`;
