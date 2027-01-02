import type enCatalog from '../locales/en.json';

type ClientMessageKey = keyof typeof enCatalog;
type ClientIcuParams = Readonly<Record<string, string | number>>;

declare global {
  const ocarinaI18n: {
    readonly locale: string;
    readonly dir: 'ltr' | 'rtl';
    readonly format: {
      readonly number: (n: number) => string;
      readonly percent: (ratio: number, decimals?: number) => string;
      readonly duration: (seconds: number | null, unknown: string) => string;
      readonly seconds: (n: number) => string;
      readonly compare: (a: string, b: string) => number;
      readonly list: (items: readonly string[]) => string;
    };
    readonly t: (key: ClientMessageKey, params?: ClientIcuParams) => string;
  };
}
