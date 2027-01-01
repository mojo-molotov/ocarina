/** One run as a page. It reads without JavaScript; `client/main.ts` adds the views, filters, theme and zoom. */

import { createHash } from 'node:crypto';
import { duration, html, type Html, plural, raw, seconds, utc } from './html.ts';
import {
  type Cause,
  hasCrash,
  type LogEntry,
  type LogKind,
  type Manifest,
  type Screenshot,
  summarize,
  type Summary,
  type TestCase,
  testsOf,
  type TestCopy,
} from './manifest.ts';
import { fingerprintSimilarity } from './similarity.ts';
import { STYLE } from './style.ts';
import { type ResolvedTheme, themeCss } from './theme.ts';

export interface RunEntry {
  run_id: string;
  started_at: string | null;
  duration_s: number | null;
  summary: Summary;
}

/** A test that was flaky in at least one of the kept runs. */
export interface FlakyEntry {
  campaign: string;
  suite: string;
  name: string;
  copy: TestCopy | null;
  /** Runs where it was flaky, and runs where it ran. */
  flaky: number;
  runs: number;
}

export interface PageOptions {
  manifest: Manifest;
  theme: ResolvedTheme;
  /** Path to the site's root: `./` or `../../`. */
  root: string;
  /** The kept runs, latest first. */
  runs: readonly RunEntry[];
  flaky: readonly FlakyEntry[];
  script: string;
  /** Optional fingerprints (see `similarity.ts`) keyed by screenshot site path. */
  fingerprints?: ReadonlyMap<string, Uint8Array>;
  note?: string | undefined;
}

interface IndexedTest {
  campaign: string;
  suite: string;
  test: TestCase;
}

/** Only a crash of the browser is worth a label: the other cause means "anything else". */
const causeLabel = (cause: Cause | null): string | null =>
  cause === 'infra_crash' ? 'Browser crash (not an app bug)' : null;

export const testAnchor = (campaign: string, suite: string, test: string): string =>
  `t-${createHash('sha256')
    .update(JSON.stringify([campaign, suite, test]))
    .digest('hex')
    .slice(0, 10)}`;

/** The terminal's colors have no meaning here. */
// eslint-disable-next-line no-control-regex
const withoutAnsi = (text: string): string => text.replace(/\u001b\[[0-9;]*m/g, '');

/** How Ocarina's loggers start a line. A message goes on until the next one. */
const LOG_LINE = /^.*?(💥|🛑|⚠️|ℹ️|🐞|🧪|✅) {2}/u;
const LOUD: Record<string, string> = { '💥': 'error', '🛑': 'error', '⚠️': 'warning' };

/** The log, with its warnings and errors easy to find. */
function logLines(log: string): Html[] {
  let kind: string | undefined;
  return withoutAnsi(log)
    .split('\n')
    .map((line, i) => {
      const mark = LOG_LINE.exec(line)?.[1];
      if (mark !== undefined) kind = LOUD[mark];
      const start = i === 0 ? '' : '\n';
      return kind === undefined
        ? html`${start}${line}`
        : html`${start}<mark class="${kind}">${line}</mark>`;
    });
}

const LOG_MARK: Record<LogKind, string> = {
  critical: '💥',
  exception: '💥',
  error: '🛑',
  warning: '⚠️',
  info: 'ℹ️',
  debug: '🐞',
  success: '✅',
  raw: '',
};

/** The messages as the terminal prints them. The manifest keeps an error, not its traceback. */
const terminalText = (entries: readonly LogEntry[]): string =>
  entries
    .map((entry) => {
      const mark = LOG_MARK[entry.kind];
      const line = `[${entry.at}] ${mark ? `${mark}  ` : ''}${entry.message}`;
      const error = [entry.error_type, entry.error_message].filter(Boolean).join(': ');
      return error ? `${line}\n${error}` : line;
    })
    .join('\n');

/** The text of the terminal: all of it, else the end that was recorded, else made again. */
function terminalLog(
  test: TestCase,
  attempt: number | null,
  excerpt: string | null,
  entries: readonly LogEntry[],
): Html | null {
  const whole = test.attempt_logs?.find((log) => attempt === null || log.attempt === attempt)?.text;
  const text = whole ?? excerpt ?? terminalText(entries);
  if (text === '') return null;
  const origin =
    whole !== undefined
      ? 'As printed'
      : excerpt !== null
        ? 'As printed, last lines'
        : 'Rebuilt from the recorded messages, without tracebacks';
  return html`<details class="log">
    <summary>
      <span>Terminal log</span>
      <span class="muted">${origin}</span>
    </summary>
    <pre tabindex="0">${logLines(text.trimEnd())}</pre>
  </details>`;
}

const time = (iso: string): string => new Date(iso).toISOString().slice(11, 19);

const splitMessage = (text: string | null | undefined): { lead: string; rest: string } => {
  if (!text) return { lead: '', rest: '' };
  const lines = withoutAnsi(text).split('\n');
  const lead = lines[0]?.trim() ?? '';
  const rest = lines.slice(1).join('\n').trim();
  return { lead, rest };
};

interface ShotView {
  caption?: string;
  failed?: boolean;
  note?: Html | null;
  number?: string;
  path: string | null;
  label: string;
}

const shotLabel = (shot: Screenshot, atFailure = false): string => {
  const stepPart =
    shot.step === null
      ? ''
      : atFailure
        ? `Step ${String(shot.step)} (at failure), `
        : `Step ${String(shot.step)}, `;
  return `${stepPart}${time(shot.at)} UTC`;
};

const lazyImg = (src: string, alt: string): Html =>
  html`<img src="${src}" alt="${alt}" loading="lazy" decoding="async" />`;

/**
 * The place of a screenshot among those of its test, from 1, in the order they were taken.
 * Not its file: the same images of a burst share one file.
 */
const shotNumbers = new WeakMap<Screenshot, number>();
const numberShots = (test: TestCase): Screenshot[] => {
  const kept = (test.screenshots ?? []).filter((shot) => shot.path !== null);
  kept.forEach((shot, i) => shotNumbers.set(shot, i + 1));
  return kept;
};
const numberOf = (shot: Screenshot): string => String(shotNumbers.get(shot) ?? '');

const frame = (view: ShotView, name: string, root: string): Html =>
  html`<li class="film-frame${view.failed ? ' is-fail' : ''}">
    ${
      view.path === null
        ? html`<span class="missing">Screenshot missing</span>`
        : html`<a
            class="shot"
            href="${root}${view.path}"
            data-title="${name}: ${view.label}"
            data-shot="${view.number ?? ''}"
            >${lazyImg(`${root}${view.path}`, view.label)}${
              view.failed ? html`<span class="film-flag">✕ Failed here</span>` : null
            }</a
          >`
    }
    <span class="film-cap"
      >${view.number ? html`<b>${view.number}</b> · ` : null}${view.caption ?? view.label}</span
    >
    ${view.note ?? null}
  </li>`;

/** What a watcher saw: in the same frames as the screenshots of the test. */
const thumbGrid = (list: readonly ShotView[], name: string, root: string): Html | null =>
  list.length === 0
    ? null
    : html`<ul class="film-strip">
        ${list.map((view) => frame(view, name, root))}
      </ul>`;

interface AttemptView {
  index: number | null;
  passed: boolean | null;
  cause: Cause | null;
  error: string | null;
  message: string | null;
  expected: string | null;
  actual: string | null;
  took: number | null;
  log: string | null;
}

const comparedValue = (text: string | null): string =>
  text === null ? 'Not recorded' : text === '' ? '(empty)' : withoutAnsi(text);

/** What a check expected and what it saw, side by side. */
function compared(expected: string | null, actual: string | null): Html | null {
  if (expected === null && actual === null) return null;
  return html`<dl class="compared">
    <div>
      <dt>Expected</dt>
      <dd>${comparedValue(expected)}</dd>
    </div>
    <div>
      <dt>Actual</dt>
      <dd>${comparedValue(actual)}</dd>
    </div>
  </dl>`;
}

/** The attempts followed by another one, then the last. */
function attemptsOf(test: TestCase): AttemptView[] {
  const retries = test.retries.map((retry) => ({
    index: retry.attempt,
    passed: false,
    cause: retry.cause,
    error: retry.error_type,
    message: retry.error_message,
    expected: retry.expected,
    actual: retry.actual,
    took: seconds(retry.started_at, retry.finished_at),
    log: retry.log_excerpt,
  }));
  if (test.started_at === null) return retries;
  return [
    ...retries,
    {
      index: (test.retries.at(-1)?.attempt ?? 0) + 1,
      passed: test.error_type === null,
      cause: test.cause,
      error: test.error_type,
      message: test.error_message,
      expected: test.expected,
      actual: test.actual,
      // The manifest gives the times of the whole test: known for one attempt only.
      took: test.retries.length === 0 ? test.duration_s : null,
      log: null,
    },
  ];
}

/** Pick the single most telling screenshot (at the failing step or final screen) while preserving chronological order. */
function splitKeyScreenshot(
  test: TestCase,
  attempts: readonly AttemptView[],
): { key: Screenshot | null; keyIndex: number; all: Screenshot[] } {
  const all = test.screenshots ?? [];
  if (all.length === 0) return { key: null, keyIndex: -1, all };
  const lastAttempt = attempts.at(-1)?.index ?? null;
  let keyIndex = -1;
  if (test.status === 'failed' && test.step !== null) {
    for (let i = all.length - 1; i >= 0; i -= 1) {
      const s = all[i];
      if (s && s.path !== null && s.step === test.step && s.attempt === lastAttempt) {
        keyIndex = i;
        break;
      }
    }
  }
  if (keyIndex === -1) {
    for (let i = all.length - 1; i >= 0; i -= 1) {
      if (all[i]?.path !== null) {
        keyIndex = i;
        break;
      }
    }
  }
  if (keyIndex === -1) keyIndex = all.length - 1;
  return { key: all[keyIndex] ?? null, keyIndex, all };
}

interface Named {
  name: string;
  copy: TestCopy | null;
}

const baseName = ({ name, copy }: Named): string =>
  copy === null ? name : name.slice(copy.indicator.length).trimStart();

/** The name where only text can go. */
const plainName = (test: Named): string =>
  test.copy === null ? test.name : `${baseName(test)} (copy ${String(test.copy.number)})`;

const COPY_TIP =
  'A copy of the test. Ocarina adds some when there are more workers than tests in a suite.';

const nameOf = (test: Named): Html =>
  test.copy === null
    ? html`${test.name}`
    : html`<span class="copy-badge" data-tip="tip-copy"
          ><svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <rect
              x="1.2"
              y="1.2"
              width="8.2"
              height="8.2"
              rx="1.8"
              stroke="currentColor"
              stroke-width="1.5"
            />
            <path
              d="M12.8 5.2V11a1.8 1.8 0 0 1-1.8 1.8H5.2"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            /></svg
          ><span class="sr-only">Copy </span>${test.copy.number}<span class="sr-only">
            of
          </span></span
        >${baseName(test)}`;

const SIMILARITY_THRESHOLD = 98;

/** Images that are the same need no second look. Those that only look alike do. */
const similarityNote = (similar: number, total: number, identical: boolean): Html =>
  html`<div class="sim-warning">
    <span class="sim-icon" aria-hidden="true">⚠️</span>
    <div>
      <p class="sim-title">
        ${
          identical
            ? `${String(similar)} of ${String(total)} screenshots ${similar === 1 ? 'is' : 'are'} identical to the one before`
            : `${String(similar)} of ${String(total)} screenshots ${similar === 1 ? 'looks' : 'look'} almost the same as the one before`
        }
      </p>
      <p>
        ${
          identical
            ? 'Often normal when they are taken in a burst.'
            : 'Often normal when they are taken in a burst. Open them to be sure: a small change can hide in a large page.'
        }
      </p>
    </div>
  </div>`;

const similarityTag = (percent: number): Html =>
  html`<span class="frame-sim">${percent}% similar</span>`;

/** The score that a strip shows beside a screenshot: the viewer shows the same one. */
const shownSimilarity = new WeakMap<Screenshot, number>();

function consecutiveSimilarities(
  shots: readonly Screenshot[],
  fingerprints?: ReadonlyMap<string, Uint8Array>,
): (number | null)[] {
  const result: (number | null)[] = [];
  let prevPath: string | null = null;
  for (const shot of shots) {
    if (shot.path === null || prevPath === null) {
      result.push(null);
    } else if (shot.path === prevPath) {
      result.push(100);
    } else {
      const a = fingerprints?.get(prevPath);
      const b = fingerprints?.get(shot.path);
      result.push(a && b ? fingerprintSimilarity(a, b) : null);
    }
    if (shot.path !== null) prevPath = shot.path;
  }
  return result;
}

/**
 * The screenshots in the order they were taken, all of one size, in a strip that scrolls by itself.
 * Only the one of the failure stands out. A click opens the viewer: nothing else enlarges an image.
 */
function filmstrip(
  shots: readonly Screenshot[],
  failure: Screenshot | null,
  test: TestCase,
  root: string,
  fingerprints: ReadonlyMap<string, Uint8Array> | undefined,
  title = 'Screenshots',
): Html | null {
  if (shots.length === 0) return null;
  const similar = consecutiveSimilarities(shots, fingerprints).map((percent) =>
    percent !== null && percent >= SIMILARITY_THRESHOLD ? percent : null,
  );
  shots.forEach((shot, i) => {
    const percent = similar[i] ?? null;
    if (percent === null) shownSimilarity.delete(shot);
    else shownSimilarity.set(shot, percent);
  });
  const similarCount = similar.filter((percent) => percent !== null).length;
  return html`<section class="film">
    <h3 class="steps-title">${title} (${shots.length})</h3>
    ${
      similarCount === 0
        ? null
        : similarityNote(
            similarCount,
            shots.length,
            similar.every((percent) => percent === null || percent === 100),
          )
    }
    <ul class="film-strip">
      ${shots.map((shot, i) => {
        const failed = shot === failure;
        const percent = similar[i] ?? null;
        return frame(
          {
            path: shot.path,
            label: shotLabel(shot, failed),
            caption: `${shot.step === null ? '' : `Step ${String(shot.step)} · `}${time(shot.at)}`,
            number: numberOf(shot),
            failed,
            note: percent === null ? null : similarityTag(percent),
          },
          plainName(test),
          root,
        );
      })}
    </ul>
  </section>`;
}

function attemptBlock(test: TestCase, attempt: AttemptView, last: boolean, root: string): Html {
  const mine = (item: { attempt: number | null }): boolean => item.attempt === attempt.index;
  const warnings = (test.warnings ?? []).filter(mine);
  const emissions = (test.watcher_emissions ?? []).filter(mine);
  const outcomeText =
    last && test.status === 'skipped' ? 'Skipped' : attempt.passed ? 'Passed' : 'Failed';
  const outcomeClass =
    last && test.status === 'skipped' ? 'skipped' : attempt.passed ? 'passed' : 'failed';
  return html`<li class="attempt">
    <h4 class="attempt-head">
      <span>Attempt ${attempt.index}</span>
      <span class="state is-${outcomeClass}">${outcomeText}</span>
      ${causeLabel(attempt.cause) === null ? null : html`<span class="muted">${causeLabel(attempt.cause)}</span>`}
      ${attempt.took === null ? null : html`<span class="muted">${duration(attempt.took)}</span>`}
      ${last ? null : html`<span class="muted">retried</span>`}
    </h4>
    ${
      attempt.error === null
        ? null
        : html`<pre
            class="error-pre"
            tabindex="0"
          ><b>${attempt.error}</b>${'\n'}${attempt.message}</pre>`
    }
    ${compared(attempt.expected, attempt.actual)}
    ${
      warnings.length === 0
        ? null
        : html`<ul class="warnings">
            ${warnings.map(
              (warning) =>
                html`<li>
                  <b>Warning · ${time(warning.at)} UTC</b>
                  <p>${withoutAnsi(warning.message)}</p>
                </li>`,
            )}
          </ul>`
    }
    ${terminalLog(test, attempt.index, attempt.log, [])}
    ${emissions.map(
      (emission) =>
        html`<div class="emission">
          <p><b>${emission.watcher}</b> noticed at ${time(emission.at)} UTC: ${emission.message}</p>
          ${thumbGrid(
            emission.screenshots.map((path) => ({ path, label: `Seen by ${emission.watcher}` })),
            plainName(test),
            root,
          )}
        </div>`,
    )}
  </li>`;
}

const viewsOf = (test: TestCase): string[] => [
  test.status,
  ...(test.flaky ? ['flaky'] : []),
  ...(hasCrash(test) ? ['crashed'] : []),
  ...(test.warnings?.length ? ['warned'] : []),
];

/** Plain-language 1-line summary right under the test name when collapsed. */
function rowNote(test: TestCase, attempts: readonly AttemptView[]): Html | null {
  if (test.status === 'failed') {
    const { lead } = splitMessage(test.error_message);
    const why = lead || test.error_type || 'Did not match what was expected';
    return html`<p class="row-why is-failed">${why}</p>`;
  }
  if (test.status === 'skipped') {
    if (attempts.length === 0) return html`<p class="row-why">Did not run.</p>`;
    const { lead } = splitMessage(test.error_message);
    return html`<p class="row-why">
      Setup failed after ${plural(attempts.length, 'attempt')}${lead ? `: ${lead}` : ''}.
    </p>`;
  }
  if (test.flaky) {
    const first = test.retries[0];
    const { lead } = splitMessage(first?.error_message);
    const why = lead || first?.error_type;
    return html`<p class="row-why is-flaky">
      Passed on attempt ${attempts.length} after
      ${test.retries.length > 1 ? `${String(test.retries.length)} failed attempts` : 'attempt 1 failed'}${why ? ` (${why})` : ''}.
    </p>`;
  }
  if (hasCrash(test)) {
    return html`<p class="row-why is-crash">
      Browser closed on attempt 1 (not an app bug), then passed on attempt ${attempts.length}.
    </p>`;
  }
  if (test.warnings?.length) {
    const { lead } = splitMessage(test.warnings[0]?.message);
    return html`<p class="row-why is-warning">
      ${lead || plural(test.warnings.length, 'warning')}
    </p>`;
  }
  return null;
}

/** What each word means. A test can be in several filters: each text says where it is counted too. */
const STATUS_TIP: Record<string, string> = {
  all: 'Every test of this run. A test can be in several filters: a flaky test is also in Passed.',
  failed: 'The test ended in failure, even if it was tried again. Start here.',
  flaky:
    'The test failed, then passed when it was tried again. The app or the test is unstable. Also counted in Passed.',
  crashed:
    'The browser itself stopped working during the test. The browser or the machine is the cause, not the app.',
  warned:
    'The test reported something unusual, such as a slow page. A warning alone never makes a test fail.',
  skipped: 'The test never ran, or its setup failed before it could start.',
  passed: 'The test ended well, on the first attempt or on a later one.',
};

function rowTag(test: TestCase): Html | null {
  if (test.status === 'failed') {
    return html`<span class="row-status is-failed" title="${STATUS_TIP['failed'] ?? ''}"
      ><span class="ic" aria-hidden="true">✕</span>Failed${
        test.step === null ? null : html`<span class="row-step"> · Step ${String(test.step)}</span>`
      }</span
    >`;
  }
  if (test.status === 'skipped') {
    return html`<span class="row-status is-skipped" title="${STATUS_TIP['skipped'] ?? ''}"
      ><span class="ic" aria-hidden="true">–</span>Skipped</span
    >`;
  }
  if (test.flaky) {
    return html`<span class="row-status is-passed"
        ><span class="ic" aria-hidden="true">✓</span>Passed</span
      ><span class="row-flag is-flaky" title="${STATUS_TIP['flaky'] ?? ''}">Flaky</span>`;
  }
  if (hasCrash(test)) {
    return html`<span class="row-status is-passed"
        ><span class="ic" aria-hidden="true">✓</span>Passed</span
      ><span class="row-flag is-crash" title="${STATUS_TIP['crashed'] ?? ''}">Browser crash</span>`;
  }
  if (test.warnings?.length) {
    return html`<span class="row-status is-passed"
        ><span class="ic" aria-hidden="true">✓</span>Passed</span
      ><span class="row-flag is-warning" title="${STATUS_TIP['warned'] ?? ''}"
        >${plural(test.warnings.length, 'warning')}</span
      >`;
  }
  return html`<span class="row-status is-passed"
    ><span class="ic" aria-hidden="true">✓</span>Passed</span
  >`;
}

const isErrorKind = (kind: LogKind): boolean =>
  kind === 'error' || kind === 'critical' || kind === 'exception';

const kindIcon = (kind: LogKind): { icon: string; cls: string } => {
  if (isErrorKind(kind)) return { icon: '✕', cls: 'is-failed' };
  if (kind === 'warning') return { icon: '⚠️', cls: 'is-warning' };
  if (kind === 'success') return { icon: '✓', cls: 'is-passed' };
  if (kind === 'info') return { icon: 'ℹ', cls: 'is-info' };
  return { icon: '·', cls: 'is-debug' };
};

interface StepGroup {
  step: number | null;
  entries: LogEntry[];
  tone: 'passed' | 'failed' | 'warning' | 'info';
}

function groupStepLog(entries: readonly LogEntry[]): StepGroup[] {
  const groups: StepGroup[] = [];
  for (const entry of entries) {
    const prev = groups.at(-1);
    if (prev && prev.step === entry.step && entry.step !== null) {
      prev.entries.push(entry);
    } else {
      groups.push({ step: entry.step, entries: [entry], tone: 'info' });
    }
  }
  for (const group of groups) {
    if (group.entries.some((e) => isErrorKind(e.kind))) group.tone = 'failed';
    else if (group.entries.some((e) => e.kind === 'warning')) group.tone = 'warning';
    else if (group.entries.some((e) => e.kind === 'success')) group.tone = 'passed';
    else group.tone = 'info';
  }
  return groups;
}

function renderStepStory(
  groups: readonly StepGroup[],
  options: {
    quietPrior: boolean;
    recoveredStep: number | null;
    topErrorMessage?: string | null;
  },
): Html {
  const { quietPrior, recoveredStep, topErrorMessage = null } = options;
  const normTopErr = topErrorMessage ? withoutAnsi(topErrorMessage).trim() : '';
  const showEntryErr = (entry: LogEntry): boolean => {
    if (!entry.error_type && !entry.error_message) return false;
    if (!normTopErr) return true;
    return withoutAnsi(entry.error_message ?? '').trim() !== normTopErr;
  };
  return html`<ol class="step-story">
    ${groups.map((group) => {
      const isBroken = group.tone === 'failed';
      const isWarned = group.tone === 'warning';
      const isRecovered =
        !isBroken && recoveredStep !== null && group.step !== null && group.step === recoveredStep;
      const isQuiet = quietPrior && !isBroken && !isWarned && !isRecovered;
      const rowCls = [
        'step-row',
        isBroken ? 'is-broken' : '',
        isWarned ? 'is-warned' : '',
        isRecovered ? 'is-recovered' : '',
        isQuiet ? 'is-quiet' : '',
      ]
        .filter(Boolean)
        .join(' ');
      const stepIcon = isBroken
        ? { icon: '✕', cls: 'is-failed' }
        : isWarned
          ? { icon: '⚠️', cls: 'is-warning' }
          : group.tone === 'passed'
            ? { icon: '✓', cls: 'is-passed' }
            : { icon: 'ℹ', cls: 'is-info' };
      const singleEntry = group.entries.length === 1 ? group.entries[0] : undefined;
      return html`<li class="${rowCls}">
        <div class="step-head">
          <span class="step-badge ${stepIcon.cls}">
            <span class="ic" aria-hidden="true">${stepIcon.icon}</span>${
              group.step === null ? 'Event' : `Step ${String(group.step)}`
            }
          </span>
          ${
            singleEntry
              ? (() => {
                  const { lead, rest } = splitMessage(singleEntry.message);
                  return html`<div class="step-main">
                    <div class="step-line-top">
                      <span
                        class="step-msg${singleEntry.kind === 'debug' || singleEntry.kind === 'raw' ? ' is-mono' : ''}"
                        >${lead}</span
                      >
                      <span class="step-at">${time(singleEntry.at)} UTC</span>
                    </div>
                    ${rest ? html`<p class="step-extra">${rest}</p>` : null}
                    ${
                      showEntryErr(singleEntry)
                        ? html`<p class="step-err">
                            ${singleEntry.error_type ? html`<code>${singleEntry.error_type}</code> ` : null}${withoutAnsi(singleEntry.error_message ?? '')}
                          </p>`
                        : null
                    }
                  </div>`;
                })()
              : html`<div class="step-main">
                  <ul class="step-lines">
                    ${group.entries.map((entry) => {
                      const k = kindIcon(entry.kind);
                      const { lead, rest } = splitMessage(entry.message);
                      return html`<li class="step-subline ${k.cls}">
                        <div class="step-line-top">
                          <span
                            class="step-msg${entry.kind === 'debug' || entry.kind === 'raw' ? ' is-mono' : ''}"
                          >
                            <span class="ic ${k.cls}" aria-hidden="true">${k.icon}</span>${lead}
                          </span>
                          <span class="step-at">${time(entry.at)} UTC</span>
                        </div>
                        ${rest ? html`<p class="step-extra">${rest}</p>` : null}
                        ${
                          showEntryErr(entry)
                            ? html`<p class="step-err">
                                ${entry.error_type ? html`<code>${entry.error_type}</code> ` : null}${withoutAnsi(entry.error_message ?? '')}
                              </p>`
                            : null
                        }
                      </li>`;
                    })}
                  </ul>
                </div>`
          }
        </div>
      </li>`;
    })}
  </ol>`;
}

function renderLoggedStory(
  test: TestCase,
  attempts: readonly AttemptView[],
  root: string,
  fingerprints?: ReadonlyMap<string, Uint8Array>,
): Html {
  const entries = test.log ?? [];
  const allShots = test.screenshots ?? [];
  const logHasWarnings = entries.some((e) => e.kind === 'warning');
  const extraWarnings = logHasWarnings ? [] : (test.warnings ?? []);

  // Multi-attempt (flaky, crash retry, or failed after retries): show attempts side-by-side when 2.
  const distinctAttempts = new Set(
    entries.map((e) => e.attempt).filter((a): a is number => a !== null),
  );
  const isMultiAttempt = attempts.length > 1 || distinctAttempts.size > 1;

  if (isMultiAttempt) {
    const attemptList: AttemptView[] =
      attempts.length > 0
        ? [...attempts]
        : [...distinctAttempts]
            .toSorted((a, b) => a - b)
            .map((index) => ({
              index,
              passed: null,
              cause: null,
              error: null,
              message: null,
              expected: null,
              actual: null,
              took: null,
              log: null,
            }));

    const firstAttemptIndex = attemptList[0]?.index ?? 1;
    const firstFailedStep =
      entries.find((e) => e.attempt === firstAttemptIndex && isErrorKind(e.kind))?.step ?? null;

    const cards = attemptList.map((attempt, i) => {
      const isLast = i === attemptList.length - 1;
      const mineEntries = entries.filter((e) => e.attempt === attempt.index);
      const groups = groupStepLog(mineEntries);
      const shots = allShots.filter((s) => s.attempt === attempt.index);
      const errorStep = mineEntries.findLast((e) => isErrorKind(e.kind))?.step ?? null;
      const failure =
        attempt.passed === false && !(isLast && test.status === 'skipped')
          ? (shots.findLast((s) => s.path !== null && s.step === errorStep) ?? null)
          : null;
      const emissions = (test.watcher_emissions ?? []).filter((e) => e.attempt === attempt.index);
      const mineWarnings = extraWarnings.filter((w) => w.attempt === attempt.index);
      const outcomeText =
        isLast && test.status === 'skipped' ? 'Skipped' : attempt.passed ? 'Passed' : 'Failed';
      const outcomeClass =
        isLast && test.status === 'skipped' ? 'skipped' : attempt.passed ? 'passed' : 'failed';

      return html`<section class="attempt-card is-${outcomeClass}">
        <header class="attempt-card-head">
          <div class="attempt-head">
            <h4>Attempt ${attempt.index}</h4>
            <span class="state is-${outcomeClass}">
              <span class="ic" aria-hidden="true"
                >${outcomeClass === 'passed' ? '✓' : outcomeClass === 'failed' ? '✕' : '–'}</span
              >${outcomeText}
            </span>
          </div>
          <p class="attempt-sub muted">
            ${[causeLabel(attempt.cause), attempt.took !== null ? duration(attempt.took) : null]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </header>
        ${compared(attempt.expected, attempt.actual)}
        ${filmstrip(shots, failure, test, root, fingerprints)}
        ${
          groups.length > 0
            ? renderStepStory(groups, {
                quietPrior: !attempt.passed,
                recoveredStep: i > 0 && attempt.passed ? firstFailedStep : null,
              })
            : html`<p class="muted log-missing">No step details recorded for this attempt.</p>`
        }
        ${
          mineWarnings.length === 0
            ? null
            : html`<ul class="warnings">
                ${mineWarnings.map(
                  (warning) =>
                    html`<li>
                      <b>Warning · ${time(warning.at)} UTC</b>
                      <p>${withoutAnsi(warning.message)}</p>
                    </li>`,
                )}
              </ul>`
        }
        ${emissions.map(
          (emission) =>
            html`<div class="emission">
              <p>
                <b>${emission.watcher}</b> noticed at ${time(emission.at)} UTC: ${emission.message}
              </p>
              ${thumbGrid(
                emission.screenshots.map((path) => ({
                  path,
                  label: `Seen by ${emission.watcher}`,
                })),
                plainName(test),
                root,
              )}
            </div>`,
        )}
        ${terminalLog(test, attempt.index, attempt.log, mineEntries)}
      </section>`;
    });

    const known = new Set(attemptList.map((attempt) => attempt.index));
    const otherShots = allShots.filter((s) => !known.has(s.attempt));
    return html`<div class="logged-story">
      <div class="attempts-head">
        <h3 class="steps-title">Attempts (${attemptList.length})</h3>
        <div class="attempts-nav js-only" data-attempts-nav hidden>
          <button type="button" data-attempts-go="-1" aria-label="Previous attempts">←</button>
          <button type="button" data-attempts-go="1" aria-label="Next attempts">→</button>
        </div>
      </div>
      <div
        class="attempt-compare"
        tabindex="0"
        role="region"
        aria-label="${plural(attemptList.length, 'attempt')}"
      >
        ${cards}
      </div>
      ${filmstrip(otherShots, null, test, root, fingerprints, 'Other screenshots')}
    </div>`;
  }

  // Single-attempt test with step log.
  const groups = groupStepLog(entries);
  const emissions = test.watcher_emissions ?? [];
  const isFailure = test.status === 'failed';
  const hasWarn = !isFailure && (logHasWarnings || extraWarnings.length > 0);
  const isClean = isCleanPass(test) && !hasWarn;

  const stepList = renderStepStory(groups, {
    quietPrior: isFailure || hasWarn,
    recoveredStep: null,
    topErrorMessage: isFailure ? test.error_message : null,
  });

  const strip = filmstrip(
    allShots,
    isFailure ? splitKeyScreenshot(test, attempts).key : null,
    test,
    root,
    fingerprints,
  );

  const extraBlocks = html`${
    extraWarnings.length === 0
      ? null
      : html`<ul class="warnings">
          ${extraWarnings.map(
            (warning) =>
              html`<li>
                <b>Warning · ${time(warning.at)} UTC</b>
                <p>${withoutAnsi(warning.message)}</p>
              </li>`,
          )}
        </ul>`
  }${emissions.map(
    (emission) =>
      html`<div class="emission">
        <p><b>${emission.watcher}</b> noticed at ${time(emission.at)} UTC: ${emission.message}</p>
        ${thumbGrid(
          emission.screenshots.map((path) => ({ path, label: `Seen by ${emission.watcher}` })),
          plainName(test),
          root,
        )}
      </div>`,
  )}`;

  // On a clean passed test, keep the steps folded.
  if (isClean) {
    return html`<div class="logged-story">
      ${strip}
      <details class="steps-fold">
        <summary>
          <span>Steps (${groups.length})</span>
          <span class="muted">All ${plural(groups.length, 'step')} passed</span>
        </summary>
        <div class="steps-fold-body">${stepList}${extraBlocks}</div>
      </details>
      ${terminalLog(test, null, null, entries)}
    </div>`;
  }

  // On a failed or warned test, show the step story directly (quiet before the failure/warning).
  return html`<div class="logged-story">
    ${strip}
    <div class="steps-section">
      <h3 class="steps-title">
        Steps
        (${groups.length})${
          isFailure && test.step !== null
            ? html` <span class="muted">· stopped at step ${String(test.step)}</span>`
            : null
        }
      </h3>
      ${stepList}
    </div>
    ${extraBlocks} ${terminalLog(test, null, null, entries)}
  </div>`;
}

/**
 * Inside an opened test:
 * 1. Error / flaky summary callout immediately at top.
 * 2. Step-by-step story from `log` (when recorded), with screenshots linked per step:
 *    - Failed: quiet prior steps, prominent broken step with big screenshot.
 *    - Flaky / retried: side-by-side Attempt 1 vs Attempt 2 so the difference is obvious.
 *    - Passed: steps folded cleanly.
 *    - Missing / null `log`: clear note (never an empty list), graceful fallback to screenshots/attempts.
 * 3. Technical metadata (timestamps, Test ID, tags) folded cleanly at the bottom.
 */
function testStory(
  campaign: string,
  suite: string,
  test: TestCase,
  attempts: readonly AttemptView[],
  root: string,
  fingerprints?: ReadonlyMap<string, Uint8Array>,
): Html {
  const { lead, rest: extraLines } = splitMessage(test.error_message);
  const isFailure = test.status === 'failed';
  const hasLog = test.log !== null && test.log.length > 0;
  const topWarnings =
    !hasLog && test.status === 'passed' && !test.flaky && !hasCrash(test)
      ? (test.warnings ?? [])
      : [];
  const topEmissions = !hasLog && attempts.length === 1 ? (test.watcher_emissions ?? []) : [];

  const facts: [string, string | number][] = [
    ...(test.id === test.name ? [] : [['Test ID', test.id] as [string, string]]),
    ['Campaign', campaign],
    ['Suite', suite],
    ['Last step started', test.step ?? 'Unknown'],
    ['Duration', duration(test.duration_s)],
    ['Started', utc(test.started_at)],
    ['Finished', utc(test.finished_at)],
  ];

  const copyPayload = isFailure
    ? [
        `${campaign} › ${suite} › ${test.name}`,
        test.step === null ? 'Failed' : `Stopped at step ${String(test.step)}`,
        `${test.error_type ?? 'Error'}: ${test.error_message ?? ''}`.trim(),
        ...(test.expected === null ? [] : [`Expected: ${test.expected}`]),
        ...(test.actual === null ? [] : [`Actual: ${test.actual}`]),
      ].join('\n')
    : '';

  return html`<div class="story">
    ${
      isFailure
        ? html`<div class="fail-callout">
            <div class="fail-callout-top">
              <span class="story-step">
                ${test.step === null ? 'Failed (step unknown)' : `Stopped at step ${String(test.step)}`}
              </span>
              <span class="fail-meta">
                ${test.error_type ? html`<code>${test.error_type}</code>` : null}
                ${causeLabel(test.cause) === null ? null : html`<span>${causeLabel(test.cause)}</span>`}
              </span>
            </div>
            <p class="story-plain">${lead || test.error_type || 'Test failed'}</p>
            <button type="button" class="copy-btn js-only" data-copy="${copyPayload}">
              Copy error
            </button>
            ${compared(test.expected, test.actual)}
            ${extraLines ? html`<pre class="story-extra" tabindex="0">${extraLines}</pre>` : null}
          </div>`
        : test.status === 'skipped'
          ? html`<div class="note-callout">
              <p class="story-plain">
                ${
                  attempts.length === 0
                    ? 'This test did not run.'
                    : `Skipped — setup failed after ${plural(attempts.length, 'attempt')}${lead ? `: ${lead}` : ''}.`
                }
              </p>
            </div>`
          : test.flaky
            ? html`<div class="note-callout is-passed">
                <p class="story-step is-passed">✓ Passed on attempt ${attempts.length} (flaky)</p>
                <p class="story-plain">
                  ${
                    test.retries.length > 1
                      ? `The first ${String(test.retries.length)} attempts failed`
                      : 'Attempt 1 failed'
                  }${test.retries[0]?.error_message ? ` (“${splitMessage(test.retries[0].error_message).lead}”)` : ''},
                  then attempt ${attempts.length} passed. Counted as passed.
                </p>
              </div>`
            : hasCrash(test)
              ? html`<div class="note-callout is-passed">
                  <p class="story-step is-passed">
                    ✓ Passed on attempt ${attempts.length} after a browser crash
                  </p>
                  <p class="story-plain">
                    The browser closed unexpectedly during attempt 1 (test-environment issue, not an
                    app bug), then attempt ${attempts.length} passed.
                  </p>
                </div>`
              : null
    }
    ${
      hasLog
        ? renderLoggedStory(test, attempts, root, fingerprints)
        : html`${filmstrip(
            test.screenshots ?? [],
            isFailure ? splitKeyScreenshot(test, attempts).key : null,
            test,
            root,
            fingerprints,
          )}${
            topWarnings.length === 0
              ? null
              : html`<ul class="warnings">
                  ${topWarnings.map(
                    (warning) =>
                      html`<li>
                        <b>Warning · ${time(warning.at)} UTC</b>
                        <p>${withoutAnsi(warning.message)}</p>
                      </li>`,
                  )}
                </ul>`
          }${topEmissions.map(
            (emission) =>
              html`<div class="emission">
                <p>
                  <b>${emission.watcher}</b> noticed at ${time(emission.at)} UTC:
                  ${emission.message}
                </p>
                ${thumbGrid(
                  emission.screenshots.map((path) => ({
                    path,
                    label: `Seen by ${emission.watcher}`,
                  })),
                  plainName(test),
                  root,
                )}
              </div>`,
          )}${
            attempts.length > 1
              ? html`<div class="attempts-wrap">
                  <h3 class="attempts-title">Attempts (${attempts.length})</h3>
                  <ol class="attempts">
                    ${attempts.map((attempt, i) =>
                      attemptBlock(test, attempt, i === attempts.length - 1, root),
                    )}
                  </ol>
                </div>`
              : terminalLog(test, null, null, [])
          }${
            attempts.length > 0
              ? html`<p class="muted log-missing">
                  ${
                    test.log === null
                      ? 'No step-by-step log was recorded for this run.'
                      : 'No step details were recorded for this test.'
                  }
                </p>`
              : null
          }`
    }
    ${attempts.length > 0 && test.screenshots === null ? html`<p class="muted">This run did not record its screenshots.</p>` : null}
    ${
      attempts.length === 0 && test.tags.length === 0
        ? null
        : html`<details class="tech">
            <summary>
              <span>Run details &amp; timestamps</span>
              <span class="muted">
                ${test.tags.length > 0 ? `${plural(test.tags.length, 'tag')} · ` : ''}${duration(test.duration_s)}
              </span>
            </summary>
            <div class="tech-body">
              ${
                attempts.length === 0
                  ? null
                  : html`<dl class="facts">
                      ${facts.map(
                        ([name, value]) =>
                          html`<div>
                            <dt>${name}</dt>
                            <dd>${value}</dd>
                          </div>`,
                      )}
                    </dl>`
              }
              ${
                test.tags.length === 0
                  ? null
                  : html`<p class="tags">
                      ${test.tags.map((tag) => html`<span class="tag">${tag}</span> `)}
                    </p>`
              }
            </div>
          </details>`
    }
  </div>`;
}

/** What the test was doing when `shot` was taken: the last line logged at that step. */
function shotContext(test: TestCase, shot: Screenshot | null): string {
  if (shot === null || shot.step === null) return '';
  const said = (test.log ?? [])
    .filter(
      (entry) =>
        entry.step === shot.step &&
        !isErrorKind(entry.kind) &&
        (shot.attempt === null || entry.attempt === shot.attempt),
    )
    .at(-1);
  const text = said ? splitMessage(said.message).lead : '';
  return `Step ${String(shot.step)}${text ? `: ${text}` : ''}`;
}

function testItem(
  { campaign, suite, test }: IndexedTest,
  root: string,
  compact = false,
  fingerprints?: ReadonlyMap<string, Uint8Array>,
): Html {
  const attempts = attemptsOf(test);
  const note = compact ? null : rowNote(test, attempts);
  const { key } = splitKeyScreenshot(test, attempts);
  // Before the gallery: its strips say which screenshots are similar.
  const story = testStory(campaign, suite, test, attempts, root, fingerprints);
  const gallery = numberShots(test).map((shot) => [
    `${root}${String(shot.path)}`,
    shotLabel(shot, test.status === 'failed' && shot === key),
    shownSimilarity.get(shot) ?? null,
  ]);
  const accent =
    test.status === 'failed'
      ? 'failed'
      : test.flaky
        ? 'flaky'
        : hasCrash(test)
          ? 'crash'
          : test.status === 'passed' && (test.warnings?.length ?? 0) > 0
            ? 'warning'
            : test.status;
  return html`<li
    class="test is-${test.status} accent-${accent}${compact ? ' is-compact' : ''}"
    data-views="${viewsOf(test).join(' ')}"
    data-tags="${JSON.stringify(test.tags)}"
    data-name="${baseName(test)}"
    data-copy-number="${test.copy?.number ?? ''}"
    data-campaign="${campaign}"
    data-suite="${suite}"
    data-status="${test.status}"
    data-started="${test.started_at ?? ''}"
    data-finished="${test.finished_at ?? ''}"
    data-duration="${test.duration_s === null ? '' : String(test.duration_s)}"
    data-hero="${key?.path ? `${root}${key.path}` : ''}"
    data-hero-context="${key?.path ? shotContext(test, key) : ''}"
    data-hero-number="${key ? numberOf(key) : ''}"
    data-gallery="${JSON.stringify(gallery)}"
    data-hero-label="${key?.path ? shotLabel(key, test.status === 'failed') : ''}"
  >
    <details id="${testAnchor(campaign, suite, test.name)}">
      <summary>
        <div class="row-left">
          <div class="row-top">
            ${compact ? null : rowTag(test)}
            <span class="crumb">${campaign} › ${suite}</span>
          </div>
          <span class="name">${nameOf(test)}</span>
          ${note}
        </div>
        <div class="row-right">
          <span class="took">${test.duration_s === null ? '' : duration(test.duration_s)}</span>
          <span class="chev" aria-hidden="true">›</span>
        </div>
      </summary>
      ${story}
    </details>
  </li>`;
}

const isCleanPass = (test: TestCase): boolean =>
  test.status === 'passed' && !test.flaky && !hasCrash(test) && (test.warnings?.length ?? 0) === 0;

function attentionRank(test: TestCase): number {
  if (test.status === 'failed') return 0;
  if (test.flaky) return 1;
  if (hasCrash(test)) return 2;
  if (test.status === 'passed' && (test.warnings?.length ?? 0) > 0) return 3;
  if (test.status === 'skipped' && test.started_at !== null) return 4;
  return 5;
}

const VIEWS = [
  ['failed', 'Failed'],
  ['flaky', 'Flaky'],
  ['crashed', 'Browser crash'],
  ['warned', 'Warnings'],
  ['skipped', 'Skipped'],
  ['passed', 'Passed'],
] as const;

const filters = (manifest: Manifest, summary: Summary): Html => {
  const tags = [...new Set(testsOf(manifest).flatMap((test) => test.tags))].toSorted();
  const activeViews = VIEWS.filter(([view]) => summary[view] > 0 && summary[view] < summary.total);
  return html`<form
    class="filters js-only"
    data-count="${activeViews.some(([view]) => view !== 'passed') ? 'heading' : 'line'}"
    role="search"
    aria-label="Filter and search tests"
  >
    <div class="filter-bar status-bar">
      ${
        activeViews.length === 0
          ? null
          : html`<div class="views" role="group" aria-label="Filter by status">
              <button type="button" data-view="" aria-pressed="true" aria-describedby="tip-all">
                All <span class="pill-n" data-widest="${summary.total}">${summary.total}</span>
              </button>
              ${activeViews.map(
                ([view, label]) =>
                  html`<button
                    type="button"
                    data-view="${view}"
                    aria-pressed="false"
                    class="filter-btn ${view}"
                    aria-describedby="tip-${view}"
                  >
                    ${label}
                    <span class="pill-n" data-widest="${summary[view]}">${summary[view]}</span>
                  </button>`,
              )}
              ${['all', ...activeViews.map(([view]) => view)].map(
                (view) => html`<span id="tip-${view}" hidden>${STATUS_TIP[view] ?? ''}</span>`,
              )}
            </div>`
      }
      <div class="bar-end">
        <p class="shown" data-widest="${summary.total} of ${summary.total} shown">
          <span role="status">${summary.total} of ${summary.total} shown</span>
        </p>
        <button
          type="button"
          class="reset-btn"
          data-reset
          aria-label="Reset filters"
          aria-disabled="true"
          aria-describedby="tip-reset"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
            <path
              d="M3 3.2V7.2H7M3.4 7.2A6.2 6.2 0 1 1 2.8 10.4"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
      </div>
    </div>
    <div class="filter-bar">
      <label class="field search-field"
        ><span class="field-label">Search</span>
        <input
          type="search"
          name="q"
          autocomplete="off"
          placeholder="Tests, campaigns, suites, or errors…"
      /></label>
      ${
        tags.length === 0
          ? null
          : html`<div class="field tag-field" data-tag-field>
              <span class="field-label" id="tag-label">Tags</span>
              <button
                type="button"
                class="tag-btn"
                id="tag-value"
                data-tag-toggle
                aria-labelledby="tag-label tag-value"
                aria-expanded="false"
                aria-controls="tag-panel"
              >
                Any
              </button>
              <fieldset class="tag-panel" id="tag-panel" tabindex="-1" hidden>
                <legend class="sr-only">Tags</legend>
                ${
                  tags.length > 8
                    ? html`<label class="field tag-find"
                        ><span class="field-label">Find a tag</span>
                        <input type="search" data-tag-search autocomplete="off"
                      /></label>`
                    : null
                }
                <div class="tag-options">
                  ${tags.map(
                    (tag) =>
                      html`<label class="tag-option"
                        ><input type="checkbox" data-tag="${tag}" />
                        <span class="tag-name">${tag}</span> <span class="tag-n"></span
                      ></label>`,
                  )}
                  <p class="tag-none" hidden>No tag</p>
                </div>
                <button type="button" class="tag-clear" data-tag-clear aria-disabled="true">
                  Clear tags
                </button>
              </fieldset>
            </div>`
      }
      <label class="field sort-field"
        ><span class="field-label">Sort by</span>
        <select name="sort">
          <option value="status">Status</option>
          <option value="slowest">Slowest</option>
          <option value="fastest">Fastest</option>
          <option value="name">Name (A–Z)</option>
          <option value="chrono">Execution order</option>
        </select></label
      >
    </div>
    <span id="tip-reset" hidden></span>
    <span id="tip-copy" hidden>${COPY_TIP}</span>
  </form>`;
};

/** Views grounded strictly in what Ocarina's manifest JSON provides. */
const navTabs = (manifest: Manifest): Html => {
  const all = testsOf(manifest);
  const hasScreens = all.some((test) =>
    (test.screenshots ?? []).some((shot) => shot.path !== null),
  );
  const hasTiming = all.some((test) => test.started_at !== null || test.duration_s !== null);
  return html`<nav class="nav-tabs js-only" role="tablist" aria-label="Views">
    <button type="button" role="tab" aria-controls="tests" data-mode="tests" aria-selected="true">
      Tests
    </button>
    <button
      type="button"
      role="tab"
      aria-controls="tests"
      data-mode="campaigns"
      aria-selected="false"
    >
      Campaigns
    </button>
    ${
      hasTiming
        ? html`<button
            type="button"
            role="tab"
            aria-controls="tests"
            data-mode="timeline"
            aria-selected="false"
          >
            Timeline
          </button>`
        : null
    }
    <button type="button" role="tab" aria-controls="tests" data-mode="graphs" aria-selected="false">
      Graphs
    </button>
    ${
      hasScreens
        ? html`<button
            type="button"
            role="tab"
            aria-controls="tests"
            data-mode="screens"
            aria-selected="false"
          >
            Screenshots
          </button>`
        : null
    }
  </nav>`;
};

function testSections(
  manifest: Manifest,
  summary: Summary,
  root: string,
  fingerprints?: ReadonlyMap<string, Uint8Array>,
): Html {
  const all: IndexedTest[] = manifest.campaigns.flatMap((campaign) =>
    campaign.suites.flatMap((suite) =>
      suite.tests.map((test) => ({ campaign: campaign.name, suite: suite.name, test })),
    ),
  );
  const failed = all.filter(({ test }) => test.status === 'failed');
  const attention = all
    .filter(({ test }) => test.status !== 'failed' && !isCleanPass(test))
    .toSorted((a, b) => attentionRank(a.test) - attentionRank(b.test));
  const clean = all.filter(({ test }) => isCleanPass(test));
  const hasProblems = failed.length > 0 || attention.length > 0;

  const attParts: string[] = [];
  if (attention.some(({ test }) => test.flaky)) attParts.push('retried');
  if (attention.some(({ test }) => hasCrash(test))) attParts.push('browser crash');
  if (
    attention.some(
      ({ test }) =>
        test.status === 'passed' &&
        (test.warnings?.length ?? 0) > 0 &&
        !test.flaky &&
        !hasCrash(test),
    )
  ) {
    attParts.push('warnings');
  }
  if (attention.some(({ test }) => test.status === 'skipped')) attParts.push('skipped');
  const onlyWarnings = failed.length === 0 && attParts.length === 1 && attParts[0] === 'warnings';
  const attentionTitle = onlyWarnings ? 'Passed with a warning' : 'Worth a look';

  const cleanByCampaign = manifest.campaigns
    .map((campaign) => ({
      name: campaign.name,
      items: campaign.suites.flatMap((suite) =>
        suite.tests
          .filter(isCleanPass)
          .map((test) => ({ campaign: campaign.name, suite: suite.name, test })),
      ),
    }))
    .filter((group) => group.items.length > 0);

  return html`<section
    id="tests"
    class="tests-section"
    data-run-start="${manifest.run.started_at ?? ''}"
    data-run-end="${manifest.run.finished_at ?? ''}"
    data-run-duration="${manifest.run.duration_s === null ? '' : String(manifest.run.duration_s)}"
    data-run-workers="${manifest.run.workers === null ? '' : String(manifest.run.workers)}"
  >
    <div class="controls">${filters(manifest, summary)}</div>
    <div class="tests-view" data-panel="tests">
      ${
        failed.length === 0
          ? null
          : html`<div class="block block-failed" data-group="failed">
              <div class="block-head">
                <h2>Failed <span class="count" data-group-count>${failed.length}</span></h2>
              </div>
              <ul class="test-list">
                ${failed.map((item) => testItem(item, root, false, fingerprints))}
              </ul>
            </div>`
      }
      ${
        attention.length === 0
          ? null
          : html`<div class="block block-attention" data-group="attention">
              <div class="block-head">
                <h2>
                  ${attentionTitle} <span class="count" data-group-count>${attention.length}</span>
                </h2>
              </div>
              <ul class="test-list">
                ${attention.map((item) => testItem(item, root, false, fingerprints))}
              </ul>
            </div>`
      }
      ${
        clean.length === 0
          ? null
          : html`<details
              class="passed-group"
              data-group="passed"
              data-passed-group
              ${hasProblems ? null : raw('open')}
            >
              <summary class="passed-summary">
                <span class="passed-title">
                  <span class="ic" aria-hidden="true">✓</span>
                  <span data-group-count>${clean.length}</span>
                  ${clean.length === 1 ? 'test passed without issues' : 'tests passed without issues'}
                </span>
                <span class="passed-action">
                  <span class="when-closed">Show</span><span class="when-open">Hide</span>
                  <span class="chev" aria-hidden="true">›</span>
                </span>
              </summary>
              <div class="passed-campaigns">
                ${cleanByCampaign.map(
                  (camp) =>
                    html`<div class="passed-campaign" data-subgroup>
                      <h3>
                        ${camp.name}
                        <span class="muted">(${camp.items.length})</span>
                      </h3>
                      <ul class="test-list">
                        ${camp.items.map((item) => testItem(item, root, true, fingerprints))}
                      </ul>
                    </div>`,
                )}
              </div>
            </details>`
      }
    </div>
    <div data-panel="split" hidden></div>
    <div data-panel="alt" hidden></div>
    <p class="empty" hidden>No test matches.</p>
  </section>`;
}

/** Passed, skipped, failed: the two colors that some eyes confuse are kept apart when they can be. */
const bar = (summary: Summary): Html =>
  html`<div
    class="bar"
    role="img"
    aria-label="${summary.passed} passed, ${summary.skipped} skipped, ${summary.failed} failed"
  >
    ${(['passed', 'skipped', 'failed'] as const)
      .filter((status) => summary[status] > 0)
      .map((status) => html`<span class="${status}" style="flex-grow:${summary[status]}"></span>`)}
  </div>`;

function verdict(summary: Summary): string {
  const { total, failed, passed, skipped } = summary;
  if (failed > 0) return `${plural(failed, 'test')} failed out of ${String(total)}`;
  if (passed === 0) return 'No test ran';
  if (skipped > 0) return `No failure, but ${plural(skipped, 'test')} skipped`;
  return total === 1 ? 'The test passed' : `All ${String(total)} tests passed`;
}

function verdictMeta(summary: Summary): { cls: string; icon: string; label: string } {
  if (summary.failed > 0) return { cls: 'is-failed', icon: '✕', label: 'Needs attention' };
  if (summary.passed === 0) return { cls: 'is-skipped', icon: '–', label: 'Nothing ran' };
  if (summary.flaky > 0 || summary.crashed > 0 || summary.skipped > 0) {
    return { cls: 'is-passed', icon: '✓', label: 'Passed with a note' };
  }
  return { cls: 'is-passed', icon: '✓', label: 'All clear' };
}

function verdictSummarySentence(manifest: Manifest, summary: Summary): string {
  const parts: string[] = [];
  if (summary.failed > 0) {
    const failedCampaigns = manifest.campaigns
      .map((c) => ({
        name: c.name,
        count: c.suites.flatMap((s) => s.tests).filter((t) => t.status === 'failed').length,
      }))
      .filter((c) => c.count > 0);
    if (failedCampaigns.length === 1 && failedCampaigns[0]) {
      parts.push(`All failures are in ${failedCampaigns[0].name}.`);
    } else if (failedCampaigns.length > 1) {
      const names = failedCampaigns.map((c) => `${c.name} (${String(c.count)})`);
      const last = names.pop();
      parts.push(`Failures are in ${names.join(', ')} and ${String(last)}.`);
    }
    if (summary.passed > 0) parts.push(`${plural(summary.passed, 'other test')} passed.`);
    if (summary.skipped > 0) parts.push(`${String(summary.skipped)} skipped.`);
  } else if (summary.passed > 0) {
    const notes: string[] = [];
    if (summary.flaky > 0) {
      notes.push(`${plural(summary.flaky, 'test')} passed on a second attempt (flaky)`);
    }
    if (summary.crashed > 0) {
      notes.push(`the browser crashed in ${plural(summary.crashed, 'test')} (not an app bug)`);
    }
    const pureWarned = testsOf(manifest).filter(
      (t) => t.status === 'passed' && !t.flaky && !hasCrash(t) && (t.warnings?.length ?? 0) > 0,
    ).length;
    if (pureWarned > 0) {
      const other = notes.length > 0 ? 'other ' : '';
      notes.push(
        `${String(pureWarned)} ${other}${pureWarned === 1 ? 'test' : 'tests'} logged a warning`,
      );
    }
    if (notes.length > 0) {
      const joined =
        notes.length === 1 ? notes[0] : `${notes.slice(0, -1).join(', ')} and ${notes.at(-1)}`;
      parts.push(`${String(joined).charAt(0).toUpperCase()}${String(joined).slice(1)}.`);
    } else if (summary.skipped === 0) {
      parts.push('No failures, retries, or warnings.');
    }
  }
  return parts.join(' ');
}

function meterLine(summary: Summary): string {
  const items: string[] = [];
  if (summary.passed > 0) items.push(`${String(summary.passed)} passed`);
  if (summary.skipped > 0) items.push(`${String(summary.skipped)} skipped`);
  if (summary.failed > 0) items.push(`${String(summary.failed)} failed`);
  return items.join(' · ');
}

type Tone = 'better' | 'worse' | 'same';

interface Comparison {
  tone: Tone;
  headline: string;
  detail: string;
  /** Every difference, each with its own tone: a run can fail more and skip less. */
  changes: { tone: Tone; text: string }[];
}

/** None of what is counted here is good news when there is more of it. */
const change = (by: number, label: string): Comparison['changes'] =>
  by === 0
    ? []
    : [
        {
          tone: by > 0 ? 'worse' : 'better',
          text: `${by > 0 ? '+' : '−'}${String(Math.abs(by))} ${label}`,
        },
      ];

const said = (now: number, before: number, what: string): string[] =>
  now === before
    ? []
    : [
        `${plural(Math.abs(now - before), `${now > before ? 'more' : 'fewer'} ${what}`)} (was ${String(before)}, now ${String(now)})`,
      ];

function compareRuns(current: RunEntry, previous: RunEntry): Comparison {
  const cur = current.summary;
  const prev = previous.summary;
  const durDiff =
    current.duration_s !== null && previous.duration_s !== null
      ? current.duration_s - previous.duration_s
      : null;
  const speedNote =
    durDiff === null || Math.abs(durDiff) < 0.5
      ? ''
      : durDiff < 0
        ? ` (${duration(-durDiff)} faster)`
        : ` (${duration(durDiff)} slower)`;

  const results = [
    ...change(cur.failed - prev.failed, 'failed'),
    ...change(cur.skipped - prev.skipped, 'skipped'),
  ];
  const signals = [
    ...change(cur.flaky - prev.flaky, 'flaky'),
    ...change(cur.crashed - prev.crashed, 'crash'),
    ...change(cur.warned - prev.warned, 'warned'),
  ];
  // The failures come first: they set the tone when several things changed.
  const [main] = results;
  if (main) {
    const details = [
      ...said(cur.failed, prev.failed, 'failure'),
      ...said(cur.skipped, prev.skipped, 'skipped test'),
      ...signals.map(({ text }) => text),
    ];
    return {
      tone: main.tone,
      headline: main.tone === 'worse' ? 'Worse than previous run' : 'Better than previous run',
      detail: `${details.join(', ')}${speedNote}.`,
      changes: [...results, ...signals],
    };
  }
  if (signals.length > 0) {
    const worse = signals.some(({ tone }) => tone === 'worse');
    return {
      tone: worse ? 'worse' : 'better',
      headline: worse ? 'Slightly worse than previous run' : 'Slightly better than previous run',
      detail: `Same failures (${String(cur.failed)}), ${signals.map(({ text }) => text).join(', ')}${speedNote}.`,
      changes: signals,
    };
  }
  return {
    tone: 'same',
    headline: 'Same as previous run',
    detail: `Still ${String(cur.failed)} failed, ${String(cur.passed)} passed${cur.skipped > 0 ? `, ${String(cur.skipped)} skipped` : ''}${speedNote}.`,
    changes: [{ tone: 'same', text: 'Same' }],
  };
}

function comparisonLine(
  manifest: Manifest,
  summary: Summary,
  runs: readonly RunEntry[],
): Html | null {
  if (runs.length < 2) return null;
  const index = runs.findIndex((entry) => entry.run_id === manifest.run.run_id);
  const current: RunEntry = runs[index] ?? {
    run_id: manifest.run.run_id,
    started_at: manifest.run.started_at,
    duration_s: manifest.run.duration_s,
    summary,
  };
  const previous = index >= 0 ? runs[index + 1] : undefined;
  if (previous === undefined) {
    return html`<p class="delta is-same">
      Oldest run in history — no earlier run to compare.
      <a href="#history">See all ${runs.length} runs</a>
    </p>`;
  }
  const cmp = compareRuns(current, previous);
  const arrow = cmp.tone === 'better' ? '▲' : cmp.tone === 'worse' ? '▼' : '●';
  return html`<p class="delta is-${cmp.tone}">
    <span class="ic" aria-hidden="true">${arrow}</span
    ><strong>${cmp.headline}:</strong> ${cmp.detail}
    <a href="#history">Compare ${runs.length} runs</a>
  </p>`;
}

function environmentLine(manifest: Manifest): string {
  const { adapter, browser, workers, headless } = manifest.run;
  const parts = [
    browser === null ? null : adapter === null ? browser : `${browser} via ${adapter}`,
    workers === null ? null : plural(workers, 'worker'),
    headless === null ? null : headless ? 'headless' : 'with a window',
  ].filter((part): part is string => part !== null);
  return parts.length === 0 ? '' : `Ran in ${parts.join(', ')}.`;
}

const history = ({ runs, flaky, manifest, root }: PageOptions): Html | null =>
  runs.length < 2
    ? null
    : html`<section id="history" class="history">
        <div class="block-head">
          <h2>Last ${runs.length} runs</h2>
        </div>
        <div class="scroll" tabindex="0" role="region" aria-label="Last runs">
          <table>
            <thead>
              <tr>
                <th>Run (UTC)</th>
                <th>vs previous</th>
                <th>Result</th>
                <th class="n">Failed</th>
                <th class="n">Passed</th>
                <th class="n">Skipped</th>
                <th class="n">Flaky</th>
                <th class="n">Crash</th>
                <th class="n">Warnings</th>
                <th class="n">Duration</th>
              </tr>
            </thead>
            <tbody>
              ${runs.map((run, i) => {
                const prev = runs[i + 1];
                const cmp = prev ? compareRuns(run, prev) : null;
                const isCurrent = run.run_id === manifest.run.run_id;
                return html`<tr ${isCurrent ? raw('aria-current="true"') : null}>
                  <th scope="row">
                    <a href="${root}runs/${run.run_id}/index.html"
                      >${run.started_at === null ? run.run_id : utc(run.started_at)}</a
                    >${isCurrent ? html` <span class="here">Viewing</span>` : null}
                  </th>
                  <td>
                    ${
                      cmp === null
                        ? html`<span class="muted">Baseline</span>`
                        : cmp.changes.map(
                            ({ tone, text }) => html`<span class="trend is-${tone}">${text}</span>`,
                          )
                    }
                  </td>
                  <td>${bar(run.summary)}</td>
                  <td class="n${run.summary.failed > 0 ? ' num-failed' : ''}">
                    ${run.summary.failed}
                  </td>
                  <td class="n num-passed">${run.summary.passed}</td>
                  <td class="n">${run.summary.skipped}</td>
                  <td class="n">${run.summary.flaky}</td>
                  <td class="n">${run.summary.crashed}</td>
                  <td class="n">${run.summary.warned}</td>
                  <td class="n">${duration(run.duration_s)}</td>
                </tr>`;
              })}
            </tbody>
          </table>
        </div>
        ${
          flaky.length === 0
            ? html`<p class="muted">No test was flaky in these runs.</p>`
            : html`<h3 class="subhead">Recurring flaky tests</h3>
                <ol class="flaky-list">
                  ${flaky.map(
                    (entry) =>
                      html`<li>
                        <span class="name">${nameOf(entry)}</span>
                        <span class="muted">${entry.campaign} › ${entry.suite}</span>
                        <span>Flaky in ${entry.flaky} of ${plural(entry.runs, 'run')}</span>
                      </li>`,
                  )}
                </ol>`
        }
      </section>`;

/**
 * Runs before anything is drawn. The page is written with its defaults: when the address or a kept choice asks for
 * something else, they are not shown, and the main script ends the wait. An error ends it too: never a blank page.
 * The controls hold their place from the start, so that nothing jumps when they work; they go if they never will.
 */
const ARRIVAL = `(() => {
  const root = document.documentElement;
  const kept = (key) => { try { return localStorage.getItem('ocarina-dashboard-' + key); } catch { return null; } };
  const theme = kept('theme');
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
  root.dataset.arriving = location.hash.includes('=') || kept('layout') === 'split' ? 'other' : 'default';
  root.classList.add('js');
  addEventListener('error', () => {
    if (/^(other|default)$/.test(root.dataset.arriving ?? '')) root.classList.remove('js');
    delete root.dataset.arriving;
  });
})()`;

/** The verdict in the browser's tab: a color, and a drawing for those who do not see it. */
function favicon(cls: string, theme: ResolvedTheme): string {
  const drawing =
    cls === 'is-failed'
      ? 'M11 11 21 21M21 11 11 21'
      : cls === 'is-skipped'
        ? 'M10 16H22'
        : 'M9.5 16.5 14 21 22.5 11.5';
  const color =
    theme.light[cls === 'is-failed' ? 'failed' : cls === 'is-skipped' ? 'skipped' : 'passed'];
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${color}"/><path d="${drawing}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  )}`;
}

export function renderPage(options: PageOptions): string {
  const { manifest, theme, root, runs, script, fingerprints } = options;
  const { run } = manifest;
  const summary = summarize(manifest);
  const latest = runs[0];
  const meta = verdictMeta(summary);
  const subSentence = verdictSummarySentence(manifest, summary);
  const env = environmentLine(manifest);
  const when = `${utc(run.started_at)} · ${duration(run.duration_s)}`;

  return html`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light dark" />
        <title>${verdict(summary)} · ${theme.title}</title>
        <meta name="description" content="${subSentence}" />
        <meta name="theme-color" content="${theme.light.surface}" />
        <link rel="icon" href="${favicon(meta.cls, theme)}" />
        <script>
          ${raw(ARRIVAL)};
        </script>
        <style>
          ${raw(themeCss(theme) + STYLE)}
        </style>
      </head>
      <body>
        <a class="skip-link" href="#content">Skip to the results</a>
        <header class="top">
          <div class="top-inner">
            <p class="current-view" data-current-view></p>
            <div class="nav-panel" id="nav-panel">
              ${navTabs(manifest)}
              <div class="top-meta">
                <span class="run-when">${when}</span>
                ${runs.length >= 2 ? html`<a class="top-link" href="#history">History</a>` : null}
              </div>
            </div>
            <div class="top-tools js-only">
              <button
                type="button"
                class="icon-btn layout-btn"
                data-layout-toggle
                aria-label="Switch to split view"
              ></button>
              <button
                type="button"
                class="icon-btn theme"
                data-theme-toggle
                aria-label="Switch theme"
                title="Switch theme"
              ></button>
              <button
                type="button"
                class="icon-btn menu-btn"
                data-menu-toggle
                aria-controls="nav-panel"
                aria-expanded="false"
                aria-label="Menu"
              ></button>
            </div>
          </div>
        </header>
        <main id="content" tabindex="-1">
          ${options.note === undefined ? null : html`<p class="note">${options.note}</p>`}
          ${
            latest === undefined || latest.run_id === run.run_id
              ? null
              : html`<p class="older">
                  This is an older run. <a href="${root}index.html">See the latest one</a>
                </p>`
          }
          <section class="verdict ${meta.cls}" aria-labelledby="run-verdict">
            <div class="verdict-main">
              <p class="verdict-when">${when}</p>
              <p class="eyebrow ${meta.cls}">
                <span class="ic" aria-hidden="true">${meta.icon}</span>${meta.label}
              </p>
              <h1 id="run-verdict">${verdict(summary)}</h1>
              ${subSentence ? html`<p class="verdict-sub">${subSentence}</p>` : null}
              ${comparisonLine(manifest, summary, runs)}
            </div>
            <div class="verdict-stats">
              ${
                summary.total === 0
                  ? null
                  : html`${bar(summary)} <span class="meter-text">${meterLine(summary)}</span>`
              }
              <a class="raw-json" href="${root}runs/${run.run_id}/data.json">Raw JSON</a>
            </div>
          </section>
          ${testSections(manifest, summary, root, fingerprints)} ${history(options)}
        </main>
        <footer>
          <div class="foot-meta">
            <p>${env ? html`${env} ` : null}Run ${run.run_id}.</p>
            ${runs.length < 2 ? null : html`<a href="${root}reports.json">All runs</a>`}
          </div>
        </footer>
        <script type="module">
          ${raw(script.replaceAll('</script', '<\\/script'))};
        </script>
      </body>
    </html> `.text;
}
