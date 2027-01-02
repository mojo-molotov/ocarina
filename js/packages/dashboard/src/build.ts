/**
 * From run manifests to a static site.
 *
 *     index.html                  the latest run
 *     runs/<run_id>/index.html    each kept run
 *     runs/<run_id>/data.json     its whole manifest, with the screenshots' paths from the site's root
 *     screenshots/<sha256>.png
 *     reports.json                the list of the runs, and the limits chosen for them
 *
 * The site is its own archive: build again into the same folder, and the previous runs stay, within the limits.
 */

import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { clientScriptWithI18n, type LocaleInput, resolveLocale } from './i18n.ts';
import { type Manifest, ManifestError, parseManifest, summarize } from './manifest.ts';
import { type FlakyEntry, renderPage, type RunEntry } from './page.ts';
import { FINGERPRINT_BYTES, pngFingerprint } from './similarity.ts';
import { resolveTheme, type Theme } from './theme.ts';

/** A number, or no limit. */
export type Limit = number | 'all';

/** How many runs to keep when nobody chose. */
export const DEFAULT_KEEP = 5;

export interface BuildOptions {
  /** Manifests, or folders of manifests. None: draw the site again from its own runs. */
  inputs: readonly string[];
  output: string;
  theme?: Theme;
  /** Built-in locale code ("en", "fr"), path to a JSON catalog file, or { locale, messages }. */
  locale?: LocaleInput | undefined;
  /** Force RTL (`true`) or LTR (`false`). Default: automatic from the locale tag. */
  rtl?: boolean | undefined;
  /** How many runs to keep. Default: what the site was last built with, or 5. */
  keep?: Limit | undefined;
  /**
   * Also remove the runs that started more than this many days ago. The latest run always stays, and so
   * does a run without a date. Default: what the site was last built with, or 'all'.
   */
  keepDays?: Limit | undefined;
  /**
   * Also remove the oldest runs until the site is at most this many megabytes (1 MB = 1,000,000 bytes).
   * The latest run always stays. Default: what the site was last built with, or 'all'.
   */
  keepMb?: Limit | undefined;
  /** Show the copies of a test with an icon and a number. Default: true. */
  copyBadges?: boolean;
  /** A sentence at the top of every page. */
  note?: string;
  /** Called for what is missing but does not stop the build. */
  warn?: (message: string) => void;
}

export interface BuildResult {
  /** Latest first. */
  runs: RunEntry[];
  /** How many runs of the previous site are gone from it. */
  removed: number;
  index: string;
}

const readJson = async (path: string): Promise<unknown> => {
  const text = await readFile(path, 'utf8');
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ManifestError(`${path} is not JSON`);
  }
};

async function manifestFiles(input: string): Promise<string[]> {
  if (!(await stat(input)).isDirectory()) return [input];
  return (await readdir(input))
    .filter((name) => name.endsWith('.json') && name !== 'latest.json')
    .toSorted()
    .map((name) => join(input, name));
}

const startsWith = (bytes: Buffer, signature: readonly number[], at = 0): boolean =>
  signature.every((byte, i) => bytes[at + i] === byte);

/** Looks at the content: the site is public, and a path in a manifest could lead to any file. */
function imageType(bytes: Buffer): string | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47])) return 'png';
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpg';
  if (
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return 'webp';
  }
  return null;
}

/** Copies the screenshots into the site, and gives the manifest their new paths. */
async function bringScreenshots(
  manifest: Manifest,
  base: string,
  output: string,
  warn: (message: string) => void,
): Promise<Manifest> {
  const bring = async (path: string | null): Promise<string | null> => {
    if (path === null) return null;
    const file = resolve(base, path);
    const bytes = await readFile(file).catch(() => null);
    const type = bytes && imageType(bytes);
    if (!bytes || type === null) {
      warn(bytes ? `Not a PNG, JPEG or WebP image: ${file}` : `Screenshot missing: ${file}`);
      return null;
    }
    const name = createHash('sha256').update(bytes).digest('hex').slice(0, 32);
    const target = `screenshots/${name}.${type}`;
    if (!existsSync(join(output, target))) await writeFile(join(output, target), bytes);
    return target;
  };
  await mkdir(join(output, 'screenshots'), { recursive: true });
  const copy = structuredClone(manifest);
  for (const campaign of copy.campaigns) {
    for (const test of campaign.suites.flatMap((suite) => suite.tests)) {
      for (const shot of test.screenshots ?? []) shot.path = await bring(shot.path);
      for (const emission of test.watcher_emissions ?? []) {
        const paths: (string | null)[] = [];
        for (const path of emission.screenshots) paths.push(await bring(path));
        emission.screenshots = paths;
      }
    }
  }
  return copy;
}

/** A run as the pages read it, and the file it comes from, with what this version does not know. */
interface KeptRun {
  manifest: Manifest;
  source: unknown;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** What was read, plus everything else the file said: nothing of a run is lost in the site. */
function whole(source: unknown, read: unknown): unknown {
  if (Array.isArray(source) && Array.isArray(read) && source.length === read.length) {
    return read.map((item, at) => whole(source[at], item));
  }
  if (!isRecord(source) || !isRecord(read)) return read;
  const known = Object.entries(read).map(([key, value]) => [key, whole(source[key], value)]);
  return { ...source, ...Object.fromEntries(known) };
}

/** The runs of the site that is already there. */
async function previousRuns(output: string): Promise<KeptRun[]> {
  if (!existsSync(output) || (await readdir(output)).length === 0) return [];
  if (!existsSync(join(output, 'reports.json'))) {
    throw new Error(`${output} is not empty and is not a dashboard: choose another folder`);
  }
  const runs = join(output, 'runs');
  const names = existsSync(runs) ? await readdir(runs) : [];
  const files = names
    .map((name) => join(runs, name, 'data.json'))
    .filter((file) => existsSync(file));
  return Promise.all(
    files.map(async (file) => {
      const source = await readJson(file);
      return { manifest: parseManifest(source, file), source };
    }),
  );
}

/** The limits that somebody chose. The site remembers them: a build that forgets one deletes nothing more. */
interface Retention {
  keep?: unknown;
  keep_days?: unknown;
  keep_mb?: unknown;
}

async function previousRetention(output: string): Promise<Retention> {
  const file = join(output, 'reports.json');
  if (!existsSync(file)) return {};
  const reports = await readJson(file);
  return isRecord(reports) && isRecord(reports['retention']) ? reports['retention'] : {};
}

function limitOf(name: string, value: unknown): Limit {
  if (value === 'all') return value;
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 1) return value;
  throw new Error(`${name} must be a whole number, 1 or more, or 'all'`);
}

/** More than what a run adds to `reports.json` around its figures: its two paths, and the spaces. */
const REPORT_BYTES = 1000;
/** More than the line of a screenshot in `fingerprints.json`: its path, and the fingerprint in base64. */
const FINGERPRINT_LINE_BYTES = 100 + Math.ceil(FINGERPRINT_BYTES / 3) * 4;

const DAY_MS = 24 * 60 * 60 * 1000;

/** `runs` is sorted, latest first. */
function withinLimits(runs: readonly KeptRun[], keep: Limit, keepDays: Limit): KeptRun[] {
  const oldest = keepDays === 'all' ? -Infinity : Date.now() - keepDays * DAY_MS;
  return runs.slice(0, keep === 'all' ? undefined : keep).filter(({ manifest: { run } }, at) => {
    return at === 0 || run.started_at === null || Date.parse(run.started_at) >= oldest;
  });
}

const latestFirst = (a: Manifest, b: Manifest): number =>
  Date.parse(b.run.started_at ?? '1970-01-01') - Date.parse(a.run.started_at ?? '1970-01-01') ||
  b.run.run_id.localeCompare(a.run.run_id, 'en');

export function flakyTests(manifests: readonly Manifest[]): FlakyEntry[] {
  const entries = new Map<string, FlakyEntry>();
  for (const { campaigns } of manifests) {
    for (const campaign of campaigns) {
      for (const suite of campaign.suites) {
        for (const test of suite.tests) {
          if (test.status === 'skipped') continue;
          const key = JSON.stringify([campaign.name, suite.name, test.name]);
          const entry = entries.get(key) ?? {
            campaign: campaign.name,
            suite: suite.name,
            name: test.name,
            copy: test.copy,
            flaky: 0,
            runs: 0,
          };
          entry.runs += 1;
          if (test.flaky) entry.flaky += 1;
          entries.set(key, entry);
        }
      }
    }
  }
  return [...entries.values()]
    .filter((entry) => entry.flaky > 0)
    .toSorted((a, b) => b.flaky / b.runs - a.flaky / a.runs || b.flaky - a.flaky);
}

/** For the pages only: `data.json` always says which tests are copies. */
const withoutCopies = (manifest: Manifest): Manifest => ({
  ...manifest,
  campaigns: manifest.campaigns.map((campaign) => ({
    ...campaign,
    suites: campaign.suites.map((suite) => ({
      ...suite,
      tests: suite.tests.map((test) => ({ ...test, copy: null })),
    })),
  })),
});

const picturesOf = (manifest: Manifest): (string | null)[] =>
  manifest.campaigns.flatMap((campaign) =>
    campaign.suites.flatMap((suite) =>
      suite.tests.flatMap((test) => [
        ...(test.screenshots ?? []).map((shot) => shot.path),
        ...(test.watcher_emissions ?? []).flatMap((emission) => emission.screenshots),
      ]),
    ),
  );

/**
 * The fingerprints of the screenshots, each computed once, when it arrives. They stay in the site: a
 * later build compares the screenshots as they were taken, even if they were compressed since.
 */
async function fingerprintsOf(
  output: string,
  pictures: ReadonlySet<string | null>,
): Promise<Map<string, Uint8Array>> {
  const file = join(output, 'fingerprints.json');
  const known = existsSync(file) ? await readJson(file).catch(() => null) : null;
  const before = new Map(typeof known === 'object' && known !== null ? Object.entries(known) : []);
  const fingerprints = new Map<string, Uint8Array>();
  for (const picture of [...pictures].filter((path) => path !== null).toSorted()) {
    const text: unknown = before.get(picture);
    const stored = typeof text === 'string' ? Buffer.from(text, 'base64') : null;
    if (stored?.length === FINGERPRINT_BYTES) {
      fingerprints.set(picture, stored);
      continue;
    }
    const bytes = await readFile(join(output, picture)).catch(() => null);
    const computed = bytes && pngFingerprint(bytes);
    if (computed) fingerprints.set(picture, computed);
  }
  const lines = Object.fromEntries(
    [...fingerprints].map(([path, value]) => [path, Buffer.from(value).toString('base64')]),
  );
  await writeFile(file, `${JSON.stringify(lines, null, 2)}\n`);
  return fingerprints;
}

/** Removes what belongs to runs that are not kept. Only touches the two folders that the build fills. */
async function prune(output: string, kept: readonly Manifest[]): Promise<void> {
  const ids = new Set(kept.map((manifest) => manifest.run.run_id));
  const pictures = new Set(kept.flatMap(picturesOf));
  for (const id of await readdir(join(output, 'runs'))) {
    if (!ids.has(id)) await rm(join(output, 'runs', id), { recursive: true });
  }
  for (const name of await readdir(join(output, 'screenshots'))) {
    if (!pictures.has(`screenshots/${name}`)) await rm(join(output, 'screenshots', name));
  }
}

const dataOf = ({ manifest, source }: KeptRun): string =>
  `${JSON.stringify(whole(source, manifest), null, 2)}\n`;

export async function buildDashboard(options: BuildOptions): Promise<BuildResult> {
  const { inputs, output, copyBadges = true, warn = () => undefined } = options;
  const theme = resolveTheme(options.theme);
  const i18n = await resolveLocale(options.locale, warn, options.rtl);

  // Read everything first: a wrong file must not leave half a site.
  const files = (await Promise.all(inputs.map(manifestFiles))).flat();
  const read = await Promise.all(
    files.map(async (file) => {
      const source = await readJson(file);
      return { base: dirname(resolve(file)), manifest: parseManifest(source, file), source };
    }),
  );
  const byId = new Map((await previousRuns(output)).map((run) => [run.manifest.run.run_id, run]));
  const before = [...byId.keys()];
  const chosen = await previousRetention(output);
  if (options.keep !== undefined) chosen.keep = options.keep;
  if (options.keepDays !== undefined) chosen.keep_days = options.keepDays;
  const keep = limitOf('keep', chosen.keep ?? DEFAULT_KEEP);
  if (options.keepMb !== undefined) chosen.keep_mb = options.keepMb;
  const keepDays = limitOf('keepDays', chosen.keep_days ?? 'all');
  const keepMb = limitOf('keepMb', chosen.keep_mb ?? 'all');
  if (read.length + byId.size === 0)
    throw new Error(`No manifest in: ${[...inputs, output].join(', ')}`);

  const [icuScript, clientScript] = await Promise.all([
    readFile(new URL('./icu.js', import.meta.url), 'utf8'),
    readFile(new URL('./client/main.js', import.meta.url), 'utf8'),
  ]);
  const script = clientScriptWithI18n(icuScript, clientScript, i18n);

  // From here, the folder is a dashboard, even if the build is interrupted.
  await mkdir(join(output, 'runs'), { recursive: true });
  if (!existsSync(join(output, 'reports.json')))
    await writeFile(join(output, 'reports.json'), '{}\n');
  await mkdir(join(output, 'screenshots'), { recursive: true });
  for (const { base, manifest, source } of read) {
    const brought = await bringScreenshots(manifest, base, output, warn);
    byId.set(manifest.run.run_id, { manifest: brought, source });
  }
  const candidates = withinLimits(
    [...byId.values()].toSorted((a, b) => latestFirst(a.manifest, b.manifest)),
    keep,
    keepDays,
  );
  const shown = (manifest: Manifest): Manifest => (copyBadges ? manifest : withoutCopies(manifest));
  /** Everything the site says about these runs, before it is written. */
  const draw = async (kept: readonly Manifest[]) => {
    const runs = kept.map((manifest) => ({
      run_id: manifest.run.run_id,
      started_at: manifest.run.started_at,
      duration_s: manifest.run.duration_s,
      summary: summarize(manifest),
    }));
    const flaky = flakyTests(kept.map(shown));
    const fingerprints = await fingerprintsOf(output, new Set(kept.flatMap(picturesOf)));
    const page = (manifest: Manifest, root: string): string =>
      renderPage({
        manifest: shown(manifest),
        theme,
        root,
        runs,
        flaky,
        script,
        fingerprints,
        note: options.note,
        i18n,
      });
    return { runs, page };
  };

  let keptRuns = candidates;
  if (keepMb !== 'all') {
    // Drawn with every candidate: with fewer runs, a page is only lighter.
    const { runs, page } = await draw(candidates.map(({ manifest }) => manifest));
    const pictures = new Set<string>();
    const lightest: KeptRun[] = [];
    let total = 0;
    for (const [at, run] of candidates.entries()) {
      const html = Buffer.byteLength(page(run.manifest, '../../'));
      // The latest run is also the front page.
      total += Buffer.byteLength(dataOf(run)) + html * (at === 0 ? 2 : 1);
      total += Buffer.byteLength(JSON.stringify(runs[at], null, 2)) + REPORT_BYTES;
      for (const picture of picturesOf(run.manifest)) {
        if (picture === null || pictures.has(picture)) continue;
        pictures.add(picture);
        const file = await stat(join(output, picture)).catch(() => null);
        total += (file?.size ?? 0) + FINGERPRINT_LINE_BYTES;
      }
      if (total > keepMb * 1_000_000) {
        if (at > 0) break;
        warn(`The latest run alone is over ${String(keepMb)} MB: it stays`);
      }
      lightest.push(run);
    }
    keptRuns = lightest;
  }
  const kept = keptRuns.map(({ manifest }) => manifest);
  const { runs, page } = await draw(kept);

  for (const run of keptRuns) {
    const { manifest } = run;
    const folder = join(output, 'runs', manifest.run.run_id);
    await mkdir(folder, { recursive: true });
    await writeFile(join(folder, 'data.json'), dataOf(run));
    await writeFile(join(folder, 'index.html'), page(manifest, '../../'));
  }
  const [latest] = kept;
  const index = join(output, 'index.html');
  if (latest) await writeFile(index, page(latest, './'));
  const list = {
    schema_version: 1,
    retention: chosen,
    latest: latest?.run.run_id,
    runs: runs.map((run) => ({
      ...run,
      page: `runs/${run.run_id}/index.html`,
      data: `runs/${run.run_id}/data.json`,
    })),
  };
  await writeFile(join(output, 'reports.json'), `${JSON.stringify(list, null, 2)}\n`);
  await prune(output, kept);
  const ids = new Set(runs.map((run) => run.run_id));
  return { runs, removed: before.filter((id) => !ids.has(id)).length, index };
}
