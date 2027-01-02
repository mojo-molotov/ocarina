import type enCatalog from '../locales/en.json';

type ClientMessageKey = keyof typeof enCatalog;
type ClientIcuParams = Readonly<Record<string, string | number>>;

declare global {
  const ocarinaI18n: {
    readonly locale: string;
    readonly t: (key: ClientMessageKey, params?: ClientIcuParams) => string;
  };
}
