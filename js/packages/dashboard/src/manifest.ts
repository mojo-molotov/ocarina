/** The run manifest that Ocarina writes (`run_manifest.py`), read with care: it comes from another program. */

export type Status = 'passed' | 'failed' | 'skipped';
export type Cause = 'infra_crash' | 'app_or_test';
export type LogKind =
  'success' | 'error' | 'warning' | 'info' | 'debug' | 'critical' | 'exception' | 'raw';

const LOG_KINDS: readonly LogKind[] = [
  'success',
  'error',
  'warning',
  'info',
  'debug',
  'critical',
  'exception',
  'raw',
];

export interface LogEntry {
  kind: LogKind;
  message: string;
  at: string;
  attempt: number | null;
  step: number | null;
  error_type: string | null;
  error_message: string | null;
}

export interface Screenshot {
  /** In a manifest: relative to it. In a report: relative to the site's root, null when the file is missing. */
  path: string | null;
  at: string;
  attempt: number | null;
  step: number | null;
}

export interface Warning {
  message: string;
  at: string;
  attempt: number | null;
}

export interface WatcherEmission {
  watcher: string;
  message: string;
  at: string;
  attempt: number | null;
  screenshots: (string | null)[];
}

export interface Retry {
  attempt: number;
  started_at: string;
  finished_at: string;
  cause: Cause | null;
  error_type: string;
  error_message: string;
  /** What a check compared. null when it compared nothing. */
  expected: string | null;
  actual: string | null;
  log_excerpt: string | null;
}

export interface AttemptLog {
  attempt: number;
  text: string;
}

/** Which copy of a test it is. Ocarina adds copies when there are more workers than tests. */
export interface TestCopy {
  number: number;
  /** What the name starts with, such as `[COPY 1]`. */
  indicator: string;
}

export interface TestCase {
  name: string;
  /** null for the original. */
  copy: TestCopy | null;
  id: string;
  tags: string[];
  status: Status;
  step: number | null;
  started_at: string | null;
  finished_at: string | null;
  duration_s: number | null;
  error_type: string | null;
  error_message: string | null;
  /** What a check compared. null when it compared nothing. */
  expected: string | null;
  actual: string | null;
  cause: Cause | null;
  retried: boolean;
  flaky: boolean;
  retries: Retry[];
  /** null: the run did not record them. The same for the others below. */
  warnings: Warning[] | null;
  screenshots: Screenshot[] | null;
  watcher_emissions: WatcherEmission[] | null;
  log: LogEntry[] | null;
  /** What each attempt printed. */
  attempt_logs: AttemptLog[] | null;
}

export interface Suite {
  name: string;
  tests: TestCase[];
}

export interface Campaign {
  name: string;
  suites: Suite[];
}

export interface Run {
  run_id: string;
  started_at: string | null;
  finished_at: string | null;
  duration_s: number | null;
  adapter: string | null;
  browser: string | null;
  workers: number | null;
  headless: boolean | null;
  wait_timeout: number | null;
}

export interface Manifest {
  schema_version: 1;
  run: Run;
  campaigns: Campaign[];
}

export class ManifestError extends Error {
  override name = 'ManifestError';
}

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Reads the fields of one object, and says where a wrong one is. */
class Reader {
  readonly #value: Json;
  readonly #where: string;

  constructor(value: unknown, where: string) {
    if (!isObject(value)) {
      throw new ManifestError(`${where} must be an object`);
    }
    this.#value = value;
    this.#where = where;
  }

  #fail(key: string, expected: string): never {
    throw new ManifestError(`${this.#where}.${key} must be ${expected}`);
  }

  text(key: string): string {
    const value = this.#value[key];
    return typeof value === 'string' ? value : this.#fail(key, 'a string');
  }

  /** Absent and null are the same: not known. */
  maybe(key: string, type: 'string'): string | null;
  maybe(key: string, type: 'number'): number | null;
  maybe(key: string, type: 'boolean'): boolean | null;
  maybe(key: string, type: 'string' | 'number' | 'boolean'): unknown {
    const value = this.#value[key] ?? null;
    return value === null || typeof value === type ? value : this.#fail(key, `a ${type} or null`);
  }

  date(key: string): string {
    const value = this.text(key);
    return Number.isNaN(Date.parse(value)) ? this.#fail(key, 'a date') : value;
  }

  maybeDate(key: string): string | null {
    return this.maybe(key, 'string') === null ? null : this.date(key);
  }

  oneOf<T extends string>(key: string, values: readonly T[]): T {
    const text = this.text(key);
    return values.find((value) => value === text) ?? this.#fail(key, values.join(', '));
  }

  cause(): Cause | null {
    return this.maybe('cause', 'string') === null
      ? null
      : this.oneOf<Cause>('cause', ['infra_crash', 'app_or_test']);
  }

  list<T>(key: string, read: (item: Reader) => T): T[] {
    const value = this.#value[key];
    if (!Array.isArray(value)) this.#fail(key, 'a list');
    return value.map((item, i) => read(new Reader(item, `${this.#where}.${key}[${String(i)}]`)));
  }

  maybeList<T>(key: string, read: (item: Reader) => T): T[] | null {
    return (this.#value[key] ?? null) === null ? null : this.list(key, read);
  }

  texts(key: string): string[] {
    const value = this.#value[key] ?? [];
    if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
      this.#fail(key, 'a list of strings');
    }
    return value;
  }

  paths(key: string): (string | null)[] {
    const value = this.#value[key];
    if (!Array.isArray(value) || !value.every((v) => v === null || typeof v === 'string')) {
      this.#fail(key, 'a list of paths');
    }
    return value;
  }

  child(key: string): Reader {
    return new Reader(this.#value[key], `${this.#where}.${key}`);
  }

  get(key: string): unknown {
    return this.#value[key];
  }
}

/** Older manifests do not say it: then, it is read at the start of the name. */
function readCopy(test: Reader): TestCopy | null {
  const name = test.text('name');
  if (test.get('copy') === null) return null;
  if (test.get('copy') === undefined) {
    const [indicator, number] = /^\[COPY ?(\d+)\]/.exec(name) ?? [];
    return indicator === undefined ? null : { number: Number(number), indicator };
  }
  const copy = test.child('copy');
  const indicator = copy.text('indicator');
  const number = copy.maybe('number', 'number');
  return number === null || !name.startsWith(indicator) ? null : { number, indicator };
}

const readTest = (test: Reader): TestCase => ({
  name: test.text('name'),
  copy: readCopy(test),
  id: test.text('id'),
  tags: test.texts('tags'),
  status: test.oneOf('status', ['passed', 'failed', 'skipped']),
  step: test.maybe('step', 'number'),
  started_at: test.maybeDate('started_at'),
  finished_at: test.maybeDate('finished_at'),
  duration_s: test.maybe('duration_s', 'number'),
  error_type: test.maybe('error_type', 'string'),
  error_message: test.maybe('error_message', 'string'),
  expected: test.maybe('expected', 'string'),
  actual: test.maybe('actual', 'string'),
  cause: test.cause(),
  retried: test.maybe('retried', 'boolean') ?? false,
  flaky: test.maybe('flaky', 'boolean') ?? false,
  retries: test.list('retries', (retry) => ({
    attempt: retry.maybe('attempt', 'number') ?? 0,
    started_at: retry.date('started_at'),
    finished_at: retry.date('finished_at'),
    cause: retry.cause(),
    error_type: retry.text('error_type'),
    error_message: retry.text('error_message'),
    expected: retry.maybe('expected', 'string'),
    actual: retry.maybe('actual', 'string'),
    log_excerpt: retry.maybe('log_excerpt', 'string'),
  })),
  warnings: test.maybeList('warnings', (warning) => ({
    message: warning.text('message'),
    at: warning.date('at'),
    attempt: warning.maybe('attempt', 'number'),
  })),
  screenshots: test.maybeList('screenshots', (shot) => ({
    path: shot.maybe('path', 'string'),
    at: shot.date('at'),
    attempt: shot.maybe('attempt', 'number'),
    step: shot.maybe('step', 'number'),
  })),
  watcher_emissions: test.maybeList('watcher_emissions', (emission) => ({
    watcher: emission.text('watcher'),
    message: emission.text('message'),
    at: emission.date('at'),
    attempt: emission.maybe('attempt', 'number'),
    screenshots: emission.paths('screenshots'),
  })),
  log: test.maybeList('log', (entry) => ({
    kind: entry.oneOf<LogKind>('kind', LOG_KINDS),
    message: entry.text('message'),
    at: entry.date('at'),
    attempt: entry.maybe('attempt', 'number'),
    step: entry.maybe('step', 'number'),
    error_type: entry.maybe('error_type', 'string'),
    error_message: entry.maybe('error_message', 'string'),
  })),
  attempt_logs: test.maybeList('attempt_logs', (log) => ({
    attempt: log.maybe('attempt', 'number') ?? 0,
    text: log.text('text'),
  })),
});

/** The run id names a folder of the site. */
const SAFE_ID = /^[\w][\w.-]{0,127}$/;

/** Checks a manifest and returns it, without what the dashboard has no use for. */
export function parseManifest(value: unknown, where = 'manifest'): Manifest {
  const root = new Reader(value, where);
  if (root.get('schema_version') !== 1) {
    throw new ManifestError(
      `${where}.schema_version is ${JSON.stringify(root.get('schema_version'))}: this version reads 1`,
    );
  }
  const run = root.child('run');
  const id = run.text('run_id');
  if (!SAFE_ID.test(id)) {
    throw new ManifestError(`${where}.run.run_id can only have letters, digits, ".", "_" and "-"`);
  }
  return {
    schema_version: 1,
    run: {
      run_id: id,
      started_at: run.maybeDate('started_at'),
      finished_at: run.maybeDate('finished_at'),
      duration_s: run.maybe('duration_s', 'number'),
      adapter: run.maybe('adapter', 'string'),
      browser: run.maybe('browser', 'string'),
      workers: run.maybe('workers', 'number'),
      headless: run.maybe('headless', 'boolean'),
      wait_timeout: run.maybe('wait_timeout', 'number'),
    },
    campaigns: root.list('campaigns', (campaign) => ({
      name: campaign.text('name'),
      suites: campaign.list('suites', (suite) => ({
        name: suite.text('name'),
        tests: suite.list('tests', readTest),
      })),
    })),
  };
}

export const testsOf = (manifest: Manifest): TestCase[] =>
  manifest.campaigns.flatMap((campaign) => campaign.suites.flatMap((suite) => suite.tests));

/** A browser or a driver died at least once. Says nothing about the application. */
export const hasCrash = (test: TestCase): boolean =>
  test.cause === 'infra_crash' || test.retries.some((retry) => retry.cause === 'infra_crash');

export interface Summary {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  flaky: number;
  crashed: number;
  warned: number;
}

export function summarize(manifest: Manifest): Summary {
  const tests = testsOf(manifest);
  const count = (keep: (test: TestCase) => boolean): number => tests.filter(keep).length;
  return {
    total: tests.length,
    passed: count((test) => test.status === 'passed'),
    failed: count((test) => test.status === 'failed'),
    skipped: count((test) => test.status === 'skipped'),
    flaky: count((test) => test.flaky),
    crashed: count(hasCrash),
    warned: count((test) => (test.warnings ?? []).length > 0),
  };
}
