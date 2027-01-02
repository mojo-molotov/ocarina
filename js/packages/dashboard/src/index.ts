export { buildDashboard, type BuildOptions, type BuildResult, type Limit } from './build.ts';
export {
  BUILTIN_LOCALES,
  type I18n,
  type LocaleConfig,
  LocaleError,
  type LocaleInput,
  resolveLocale,
} from './i18n.ts';
export {
  type Manifest,
  ManifestError,
  parseManifest,
  type Summary,
  summarize,
} from './manifest.ts';
export { contrastProblems, resolveTheme, type Theme, ThemeError } from './theme.ts';
