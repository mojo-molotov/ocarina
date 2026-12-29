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
  /** Optional 256-byte grayscale fingerprints keyed by screenshot site path. */
  fingerprints?: ReadonlyMap<string, Uint8Array>;
}

interface IndexedTest {
  campaign: string;
  suite: string;
  test: TestCase;
}

const CAUSE: Record<Cause, string> = {
  infra_crash: 'Browser crash (not an app bug)',
  app_or_test: 'Application or test',
};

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

const time = (iso: string): string => new Date(iso).toISOString().slice(11, 19);

const splitMessage = (text: string | null | undefined): { lead: string; rest: string } => {
  if (!text) return { lead: '', rest: '' };
  const lines = withoutAnsi(text).split('\n');
  const lead = lines[0]?.trim() ?? '';
  const rest = lines.slice(1).join('\n').trim();
  return { lead, rest };
};

interface ShotView {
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

const shortStepLabel = (shot: Screenshot, atFailure = false): string => {
  if (shot.step === null) return time(shot.at);
  return atFailure ? `✕ Step ${String(shot.step)}` : `Step ${String(shot.step)}`;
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

const thumbGrid = (list: readonly ShotView[], name: string, root: string): Html | null =>
  list.length === 0
    ? null
    : html`<ul class="shots">
        ${list.map(
          ({ path, label, number }) =>
            html`<li>
              ${
                path === null
                  ? html`<span class="missing">Screenshot missing</span>`
                  : html`<a
                      class="shot"
                      href="${root}${path}"
                      data-title="${name}: ${label}"
                      data-shot="${number ?? ''}"
                      >${lazyImg(`${root}${path}`, label)}</a
                    >`
              }<span class="caption">${label}</span>
            </li>`,
        )}
      </ul>`;

interface AttemptView {
  index: number | null;
  passed: boolean | null;
  cause: Cause | null;
  error: string | null;
  message: string | null;
  took: number | null;
  log: string | null;
}

/** The attempts followed by another one, then the last. */
function attemptsOf(test: TestCase): AttemptView[] {
  const retries = test.retries.map((retry) => ({
    index: retry.attempt,
    passed: false,
    cause: retry.cause,
    error: retry.error_type,
    message: retry.error_message,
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

const SIMILARITY_THRESHOLD = 98;

const similarityNote = (similar: number, total: number): Html =>
  html`<div class="sim-warning">
    <span class="ic" aria-hidden="true">⚠</span>
    <div>
      <p class="sim-title">
        ${similar} of ${total} screenshots look almost the same as the one before
      </p>
      <p>
        Often normal when they are taken in a burst. Open them to be sure: a small change can hide
        in a large page.
      </p>
    </div>
  </div>`;

const similarityTag = (percent: number): Html =>
  html`<span class="frame-sim">${percent}% similar</span>`;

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

/** Visual sequence up to the final/failing screenshot. Each `<img>` appears once in the HTML. */
function screenshotSequence(
  test: TestCase,
  attempts: readonly AttemptView[],
  root: string,
  fingerprints?: ReadonlyMap<string, Uint8Array>,
): Html | null {
  const { key, keyIndex, all } = splitKeyScreenshot(test, attempts);
  if (key === null) return null;
  const isFailure = test.status === 'failed';
  const heroLabel = shotLabel(key, isFailure);
  const hasSequence = all.length > 1;
  const sims = hasSequence ? consecutiveSimilarities(all, fingerprints) : [];
  const similarCount = sims.filter((s) => s !== null && s >= SIMILARITY_THRESHOLD).length;

  // Build step trail chips (deduplicating consecutive identical step numbers while keeping all frames in the filmstrip).
  const stepTrail: { step: number; isFail: boolean }[] = [];
  for (const s of all) {
    if (s.step !== null && stepTrail.at(-1)?.step !== s.step) {
      stepTrail.push({ step: s.step, isFail: isFailure && s.step === test.step });
    }
  }
  if (isFailure && test.step !== null && stepTrail.at(-1)?.step !== test.step) {
    stepTrail.push({ step: test.step, isFail: true });
  }

  return html`<div class="seq" data-sequence>
    ${
      hasSequence && stepTrail.length > 1
        ? html`<div class="seq-rail" aria-label="Captured steps sequence">
            <span class="seq-rail-label">Sequence</span>
            <ol class="seq-steps">
              ${stepTrail.map(
                (entry, i) =>
                  html`<li>
                    ${i > 0 ? html`<span class="seq-arrow" aria-hidden="true">→</span>` : null}
                    <button
                      type="button"
                      class="seq-pill${entry.isFail ? ' is-fail' : ''}"
                      data-step-jump="${String(entry.step)}"
                    >
                      ${entry.isFail ? `✕ Step ${String(entry.step)}` : `Step ${String(entry.step)}`}
                    </button>
                  </li>`,
              )}
            </ol>
          </div>`
        : null
    }
    <figure class="hero-shot">
      ${
        key.path === null
          ? html`<span class="missing hero-missing">Screenshot missing</span>`
          : html`<a
              class="shot hero-shot-link"
              href="${root}${key.path}"
              data-title="${test.name}: ${heroLabel}"
              data-shot="${numberOf(key)}"
              data-stage-link
              >${lazyImg(`${root}${key.path}`, heroLabel)}</a
            >`
      }
      <figcaption>
        <span data-stage-caption>${heroLabel}</span>${
          key.path === null ? null : html`<span class="muted"> · Click image to zoom</span>`
        }
      </figcaption>
    </figure>
    ${
      hasSequence
        ? html`<div class="filmstrip-wrap">
            ${similarCount === 0 ? null : similarityNote(similarCount, all.length)}
            <p class="filmstrip-label">
              ${all.length} frames${test.step !== null ? ` up to step ${String(test.step)}` : ''}
            </p>
            <ul class="filmstrip">
              ${all.map((shot, idx) => {
                const isKey = idx === keyIndex;
                const isFailShot = isFailure && isKey;
                const fullLabel = shotLabel(shot, isFailShot);
                const chip = shortStepLabel(shot, isFailShot);
                const simPct = sims[idx] ?? null;
                const simTag =
                  simPct !== null && simPct >= SIMILARITY_THRESHOLD ? similarityTag(simPct) : null;
                if (isKey) {
                  // Do not emit a second <img> for the key frame already shown in the stage above.
                  return html`<li class="frame is-active${isFailShot ? ' is-fail' : ''}">
                    <button
                      type="button"
                      class="frame-btn is-stage-ref"
                      data-frame-src="${shot.path ? `${root}${shot.path}` : ''}"
                      data-frame-label="${fullLabel}"
                      data-frame-number="${numberOf(shot)}"
                      data-frame-step="${shot.step === null ? '' : String(shot.step)}"
                      aria-current="true"
                    >
                      <span class="frame-current"
                        >${isFailShot ? '✕ Failure screen' : 'Final screen'}</span
                      >
                      <span class="frame-cap">${chip} · ${time(shot.at)}</span>${simTag}
                    </button>
                  </li>`;
                }
                if (shot.path === null) {
                  return html`<li class="frame">
                    <span class="missing frame-missing">Screenshot missing</span>
                    <span class="frame-cap">${chip} · ${time(shot.at)}</span>
                  </li>`;
                }
                return html`<li class="frame">
                  <a
                    class="shot frame-shot"
                    href="${root}${shot.path}"
                    data-title="${test.name}: ${fullLabel}"
                    data-shot="${numberOf(shot)}"
                    data-frame-src="${root}${shot.path}"
                    data-frame-label="${fullLabel}"
                    data-frame-number="${numberOf(shot)}"
                    data-frame-step="${shot.step === null ? '' : String(shot.step)}"
                    >${lazyImg(`${root}${shot.path}`, fullLabel)}</a
                  >
                  <span class="frame-cap">${chip} · ${time(shot.at)}</span>${simTag}
                </li>`;
              })}
            </ul>
          </div>`
        : null
    }
  </div>`;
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
      ${attempt.cause === null ? null : html`<span class="muted">· ${CAUSE[attempt.cause]}</span>`}
      ${attempt.took === null ? null : html`<span class="muted">· ${duration(attempt.took)}</span>`}
      ${last ? null : html`<span class="muted">· retried</span>`}
    </h4>
    ${
      attempt.error === null
        ? null
        : html`<pre
            class="error-pre"
            tabindex="0"
          ><b>${attempt.error}</b>${'\n'}${attempt.message}</pre>`
    }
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
    ${
      attempt.log === null
        ? null
        : html`<details class="log" open>
            <summary>Terminal log excerpt</summary>
            <pre tabindex="0">${logLines(attempt.log)}</pre>
          </details>`
    }
    ${emissions.map(
      (emission) =>
        html`<div class="emission">
          <p><b>${emission.watcher}</b> noticed at ${time(emission.at)} UTC: ${emission.message}</p>
          ${thumbGrid(
            emission.screenshots.map((path) => ({ path, label: `Seen by ${emission.watcher}` })),
            test.name,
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
      Passed on attempt ${attempts.length} after attempt 1 failed${why ? ` (${why})` : ''}.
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
  if (kind === 'warning') return { icon: '⚠', cls: 'is-warning' };
  if (kind === 'success') return { icon: '✓', cls: 'is-passed' };
  if (kind === 'info') return { icon: 'ℹ', cls: 'is-info' };
  return { icon: '·', cls: 'is-debug' };
};

interface StepGroup {
  step: number | null;
  entries: LogEntry[];
  shots: Screenshot[];
  tone: 'passed' | 'failed' | 'warning' | 'info';
}

function groupStepLog(
  entries: readonly LogEntry[],
  allShots: readonly Screenshot[],
  attemptIndex: number | null,
  singleAttempt: boolean,
  usedShots: Set<Screenshot>,
): StepGroup[] {
  const groups: StepGroup[] = [];
  for (const entry of entries) {
    const prev = groups.at(-1);
    if (prev && prev.step === entry.step && entry.step !== null) {
      prev.entries.push(entry);
    } else {
      groups.push({ step: entry.step, entries: [entry], shots: [], tone: 'info' });
    }
  }
  const lastGroupByStep = new Map<number, StepGroup>();
  for (const group of groups) {
    if (group.step !== null) lastGroupByStep.set(group.step, group);
    if (group.entries.some((e) => isErrorKind(e.kind))) group.tone = 'failed';
    else if (group.entries.some((e) => e.kind === 'warning')) group.tone = 'warning';
    else if (group.entries.some((e) => e.kind === 'success')) group.tone = 'passed';
    else group.tone = 'info';
  }
  for (const shot of allShots) {
    if (usedShots.has(shot) || shot.step === null) continue;
    const sameAttempt =
      shot.attempt === attemptIndex ||
      (singleAttempt && (shot.attempt === null || attemptIndex === null));
    if (!sameAttempt) continue;
    const target = lastGroupByStep.get(shot.step);
    if (target) {
      target.shots.push(shot);
      usedShots.add(shot);
    }
  }
  return groups;
}

function renderStepShots(
  shots: readonly Screenshot[],
  testName: string,
  root: string,
  featured: boolean,
  fingerprints?: ReadonlyMap<string, Uint8Array>,
): Html | null {
  if (shots.length === 0) return null;
  if (!featured) {
    return html`<ul class="step-shots">
      ${shots.map((shot) => {
        const label = shotLabel(shot, false);
        return html`<li>
          ${
            shot.path === null
              ? html`<span class="missing step-missing">Screenshot missing</span>`
              : html`<a
                  class="shot"
                  href="${root}${shot.path}"
                  data-title="${testName}: ${label}"
                  data-shot="${numberOf(shot)}"
                  >${lazyImg(`${root}${shot.path}`, label)}</a
                >`
          }<span class="caption">${time(shot.at)} UTC</span>
        </li>`;
      })}
    </ul>`;
  }
  // Featured (broken step): big uncropped screenshot + filmstrip when multiple frames exist.
  let keyIndex = shots.length - 1;
  for (let i = shots.length - 1; i >= 0; i -= 1) {
    if (shots[i]?.path !== null) {
      keyIndex = i;
      break;
    }
  }
  const key = shots[keyIndex];
  if (!key) return null;
  const heroLabel = shotLabel(key, true);
  const hasMultiple = shots.length > 1;
  const sims = hasMultiple ? consecutiveSimilarities(shots, fingerprints) : [];
  const similarCount = sims.filter((s) => s !== null && s >= SIMILARITY_THRESHOLD).length;
  return html`<div class="seq step-featured-shots" data-sequence>
    <figure class="hero-shot">
      ${
        key.path === null
          ? html`<span class="missing hero-missing">Screenshot missing</span>`
          : html`<a
              class="shot hero-shot-link"
              href="${root}${key.path}"
              data-title="${testName}: ${heroLabel}"
              data-shot="${numberOf(key)}"
              data-stage-link
              >${lazyImg(`${root}${key.path}`, heroLabel)}</a
            >`
      }
      <figcaption>
        <span data-stage-caption>${heroLabel}</span>${
          key.path === null ? null : html`<span class="muted"> · Click image to zoom</span>`
        }
      </figcaption>
    </figure>
    ${
      hasMultiple
        ? html`<div class="filmstrip-wrap">
            ${similarCount === 0 ? null : similarityNote(similarCount, shots.length)}
            <p class="filmstrip-label">${shots.length} frames at this step</p>
            <ul class="filmstrip">
              ${shots.map((shot, idx) => {
                const isKey = idx === keyIndex;
                const fullLabel = shotLabel(shot, isKey);
                const chip = shortStepLabel(shot, isKey);
                const simPct = sims[idx] ?? null;
                const simTag =
                  simPct !== null && simPct >= SIMILARITY_THRESHOLD ? similarityTag(simPct) : null;
                if (isKey) {
                  return html`<li class="frame is-active is-fail">
                    <button
                      type="button"
                      class="frame-btn is-stage-ref"
                      data-frame-src="${shot.path ? `${root}${shot.path}` : ''}"
                      data-frame-label="${fullLabel}"
                      data-frame-number="${numberOf(shot)}"
                      data-frame-step="${shot.step === null ? '' : String(shot.step)}"
                      aria-current="true"
                    >
                      <span class="frame-current">✕ Failure screen</span>
                      <span class="frame-cap">${chip} · ${time(shot.at)}</span>${simTag}
                    </button>
                  </li>`;
                }
                if (shot.path === null) {
                  return html`<li class="frame">
                    <span class="missing frame-missing">Screenshot missing</span>
                    <span class="frame-cap">${chip} · ${time(shot.at)}</span>
                  </li>`;
                }
                return html`<li class="frame">
                  <a
                    class="shot frame-shot"
                    href="${root}${shot.path}"
                    data-title="${testName}: ${fullLabel}"
                    data-shot="${numberOf(shot)}"
                    data-frame-src="${root}${shot.path}"
                    data-frame-label="${fullLabel}"
                    data-frame-number="${numberOf(shot)}"
                    data-frame-step="${shot.step === null ? '' : String(shot.step)}"
                    >${lazyImg(`${root}${shot.path}`, fullLabel)}</a
                  >
                  <span class="frame-cap">${chip} · ${time(shot.at)}</span>${simTag}
                </li>`;
              })}
            </ul>
          </div>`
        : null
    }
  </div>`;
}

function renderStepStory(
  groups: readonly StepGroup[],
  options: {
    testName: string;
    root: string;
    quietPrior: boolean;
    featuredBroken: boolean;
    recoveredStep: number | null;
    topErrorMessage?: string | null;
    fingerprints: ReadonlyMap<string, Uint8Array> | undefined;
  },
): Html {
  const {
    testName,
    root,
    quietPrior,
    featuredBroken,
    recoveredStep,
    topErrorMessage = null,
    fingerprints,
  } = options;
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
          ? { icon: '⚠', cls: 'is-warning' }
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
        ${renderStepShots(group.shots, testName, root, featuredBroken && isBroken, fingerprints)}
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
  const usedShots = new Set<Screenshot>();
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
            .sort((a, b) => a - b)
            .map((index) => ({
              index,
              passed: null,
              cause: null,
              error: null,
              message: null,
              took: null,
              log: null,
            }));

    const firstAttemptIndex = attemptList[0]?.index ?? 1;
    const firstFailedStep =
      entries.find((e) => e.attempt === firstAttemptIndex && isErrorKind(e.kind))?.step ?? null;

    const cards = attemptList.map((attempt, i) => {
      const isLast = i === attemptList.length - 1;
      const mineEntries = entries.filter((e) => e.attempt === attempt.index);
      const groups = groupStepLog(mineEntries, allShots, attempt.index, false, usedShots);
      const leftoverShots = allShots.filter(
        (s) => !usedShots.has(s) && s.attempt === attempt.index,
      );
      for (const s of leftoverShots) usedShots.add(s);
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
            ${[
              attempt.cause ? CAUSE[attempt.cause] : null,
              attempt.took !== null ? duration(attempt.took) : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </header>
        ${
          groups.length > 0
            ? renderStepStory(groups, {
                testName: test.name,
                root,
                quietPrior: !attempt.passed,
                featuredBroken: test.status === 'failed' && isLast,
                recoveredStep: i > 0 && attempt.passed ? firstFailedStep : null,
                fingerprints,
              })
            : html`<p class="muted log-missing">No step details recorded for this attempt.</p>`
        }
        ${
          leftoverShots.length === 0
            ? null
            : thumbGrid(
                leftoverShots.map((s) => ({
                  path: s.path,
                  number: numberOf(s),
                  label: shotLabel(s, false),
                })),
                test.name,
                root,
              )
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
                test.name,
                root,
              )}
            </div>`,
        )}
        ${
          attempt.log === null
            ? null
            : html`<details class="log">
                <summary>Raw terminal log excerpt</summary>
                <pre tabindex="0">${logLines(attempt.log)}</pre>
              </details>`
        }
      </section>`;
    });

    const unlinkedShots = allShots.filter((s) => !usedShots.has(s));
    return html`<div class="logged-story">
      <div class="attempt-compare${attemptList.length === 2 ? ' is-two' : ''}">${cards}</div>
      ${
        unlinkedShots.length === 0
          ? null
          : html`<div class="unlinked-shots">
              <p class="muted">Other screenshots</p>
              ${thumbGrid(
                unlinkedShots.map((s) => ({
                  path: s.path,
                  number: numberOf(s),
                  label: shotLabel(s, false),
                })),
                test.name,
                root,
              )}
            </div>`
      }
    </div>`;
  }

  // Single-attempt test with step log.
  const attemptIndex = attempts[0]?.index ?? entries[0]?.attempt ?? 1;
  const groups = groupStepLog(entries, allShots, attemptIndex, true, usedShots);
  const unlinkedShots = allShots.filter((s) => !usedShots.has(s));
  const emissions = test.watcher_emissions ?? [];
  const isFailure = test.status === 'failed';
  const hasWarn = !isFailure && (logHasWarnings || extraWarnings.length > 0);
  const isClean = isCleanPass(test) && !hasWarn;

  const stepList = renderStepStory(groups, {
    testName: test.name,
    root,
    quietPrior: isFailure || hasWarn,
    featuredBroken: isFailure,
    recoveredStep: null,
    topErrorMessage: isFailure ? test.error_message : null,
    fingerprints,
  });

  const extraBlocks = html`${
    unlinkedShots.length === 0
      ? null
      : html`<div class="unlinked-shots">
          <p class="muted">Additional screenshots</p>
          ${thumbGrid(
            unlinkedShots.map((s) => ({
              path: s.path,
              number: numberOf(s),
              label: shotLabel(s, false),
            })),
            test.name,
            root,
          )}
        </div>`
  }${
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
          test.name,
          root,
        )}
      </div>`,
  )}`;

  // On a clean passed test, keep the steps folded.
  if (isClean) {
    return html`<div class="logged-story">
      <details class="steps-fold">
        <summary>
          <span>Steps (${groups.length})</span>
          <span class="muted">All ${plural(groups.length, 'step')} passed</span>
        </summary>
        <div class="steps-fold-body">${stepList}${extraBlocks}</div>
      </details>
    </div>`;
  }

  // On a failed or warned test, show the step story directly (quiet before the failure/warning).
  return html`<div class="logged-story">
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
    ${extraBlocks}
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
                ${test.cause ? html`<span>${CAUSE[test.cause]}</span>` : null}
              </span>
            </div>
            <p class="story-plain">${lead || test.error_type || 'Test failed'}</p>
            <button type="button" class="copy-btn js-only" data-copy="${copyPayload}">
              Copy error
            </button>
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
                  Attempt 1
                  failed${test.retries[0]?.error_message ? ` (“${splitMessage(test.retries[0].error_message).lead}”)` : ''},
                  then retry passed. Counted as passed with a warning.
                </p>
              </div>`
            : hasCrash(test)
              ? html`<div class="note-callout is-passed">
                  <p class="story-step is-passed">
                    ✓ Passed on attempt ${attempts.length} after a browser crash
                  </p>
                  <p class="story-plain">
                    The browser closed unexpectedly during attempt 1 (test-environment issue, not an
                    app bug), then retry passed.
                  </p>
                </div>`
              : null
    }
    ${
      hasLog
        ? renderLoggedStory(test, attempts, root, fingerprints)
        : html`${screenshotSequence(test, attempts, root, fingerprints)}${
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
                  test.name,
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
              : null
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
  const gallery = numberShots(test).map((shot) => [
    `${root}${String(shot.path)}`,
    shotLabel(shot, test.status === 'failed' && shot === key),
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
          <span class="name">${test.name}</span>
          ${note}
        </div>
        <div class="row-right">
          <span class="took">${test.duration_s === null ? '' : duration(test.duration_s)}</span>
          <span class="chev" aria-hidden="true">›</span>
        </div>
      </summary>
      ${testStory(campaign, suite, test, attempts, root, fingerprints)}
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
  const tags = [...new Set(testsOf(manifest).flatMap((test) => test.tags))].sort();
  const activeViews = VIEWS.filter(([view]) => summary[view] > 0 && summary[view] < summary.total);
  return html`<form class="filters js-only" role="search" aria-label="Filter and search tests">
    <div class="filter-bar">
      <label class="search-field"
        ><span class="sr-only">Search tests</span>
        <input
          type="search"
          name="q"
          autocomplete="off"
          placeholder="Search tests, campaigns, suites, or errors…"
      /></label>
      ${
        tags.length === 0
          ? null
          : html`<label class="tag-field"
              ><span class="sr-only">Filter by tag</span>
              <select name="tag">
                <option value="">Tag: Any</option>
                ${tags.map((tag) => html`<option>${tag}</option>`)}
              </select></label
            >`
      }
      <label class="sort-field"
        ><span class="sr-only">Sort tests</span>
        <select name="sort">
          <option value="status">Sort: Status</option>
          <option value="slowest">Sort: Slowest</option>
          <option value="fastest">Sort: Fastest</option>
          <option value="name">Sort: Name (A–Z)</option>
          <option value="chrono">Sort: Execution order</option>
        </select></label
      >
      ${
        activeViews.length === 0
          ? null
          : html`<div class="views" role="group" aria-label="Filter by status">
              <button type="button" data-view="" aria-pressed="true" aria-describedby="tip-all">
                All <span class="pill-n">${summary.total}</span>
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
                    ${label} <span class="pill-n">${summary[view]}</span>
                  </button>`,
              )}
              ${['all', ...activeViews.map(([view]) => view)].map(
                (view) => html`<span id="tip-${view}" hidden>${STATUS_TIP[view] ?? ''}</span>`,
              )}
            </div>`
      }
      <button type="button" class="clear-btn" data-clear-inline hidden>Clear</button>
    </div>
    <p class="shown" role="status"></p>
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
    .sort((a, b) => attentionRank(a.test) - attentionRank(b.test));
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
                <span class="passed-action">Show ›</span>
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
    <p class="empty" hidden>
      No test matches. <button type="button" data-clear>Clear filters</button>
    </p>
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

interface Comparison {
  tone: 'better' | 'worse' | 'same';
  headline: string;
  detail: string;
  short: string;
}

function compareRuns(current: RunEntry, previous: RunEntry): Comparison {
  const cur = current.summary;
  const prev = previous.summary;
  const df = cur.failed - prev.failed;
  const dp = cur.passed - prev.passed;
  const ds = cur.skipped - prev.skipped;
  const dfl = cur.flaky - prev.flaky;
  const dc = cur.crashed - prev.crashed;
  const dw = cur.warned - prev.warned;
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

  if (df < 0) {
    const fewer = -df;
    return {
      tone: 'better',
      headline: 'Better than previous run',
      detail: `${plural(fewer, 'fewer failure')} (was ${String(prev.failed)}, now ${String(cur.failed)})${speedNote}.`,
      short: `−${String(fewer)} failed`,
    };
  }
  if (df > 0) {
    return {
      tone: 'worse',
      headline: 'Worse than previous run',
      detail: `${plural(df, 'more failure')} (was ${String(prev.failed)}, now ${String(cur.failed)})${speedNote}.`,
      short: `+${String(df)} failed`,
    };
  }
  if (dp > 0 && ds < 0) {
    return {
      tone: 'better',
      headline: 'Better than previous run',
      detail: `${plural(dp, 'more test')} passed (was ${String(prev.passed)}, now ${String(cur.passed)})${speedNote}.`,
      short: `+${String(dp)} passed`,
    };
  }
  if (dp < 0 && ds > 0) {
    return {
      tone: 'worse',
      headline: 'Worse than previous run',
      detail: `${plural(ds, 'more test')} skipped (was ${String(prev.skipped)}, now ${String(cur.skipped)})${speedNote}.`,
      short: `+${String(ds)} skipped`,
    };
  }
  const signalChanges: string[] = [];
  if (dfl !== 0) signalChanges.push(`${dfl > 0 ? '+' : '−'}${String(Math.abs(dfl))} flaky`);
  if (dc !== 0) signalChanges.push(`${dc > 0 ? '+' : '−'}${String(Math.abs(dc))} crash`);
  if (dw !== 0) signalChanges.push(`${dw > 0 ? '+' : '−'}${String(Math.abs(dw))} warned`);

  if (signalChanges.length > 0) {
    const worse = dfl > 0 || dc > 0 || dw > 0;
    return {
      tone: worse ? 'worse' : 'better',
      headline: worse ? 'Slightly worse than previous run' : 'Slightly better than previous run',
      detail: `Same failures (${String(cur.failed)}), ${signalChanges.join(', ')}${speedNote}.`,
      short: signalChanges[0] ?? 'Changed',
    };
  }
  return {
    tone: 'same',
    headline: 'Same as previous run',
    detail: `Still ${String(cur.failed)} failed, ${String(cur.passed)} passed${cur.skipped > 0 ? `, ${String(cur.skipped)} skipped` : ''}${speedNote}.`,
    short: 'Same',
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
          <p class="muted">Select a date to open that run.</p>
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
                        : html`<span class="trend is-${cmp.tone}">${cmp.short}</span>`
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
                        <span class="name">${entry.name}</span>
                        <span class="muted">${entry.campaign} › ${entry.suite}</span>
                        <span>Flaky in ${entry.flaky} of ${plural(entry.runs, 'run')}</span>
                      </li>`,
                  )}
                </ol>`
        }
      </section>`;

export function renderPage(options: PageOptions): string {
  const { manifest, theme, root, runs, script, fingerprints } = options;
  const { run } = manifest;
  const summary = summarize(manifest);
  const latest = runs[0];
  const meta = verdictMeta(summary);
  const subSentence = verdictSummarySentence(manifest, summary);
  const env = environmentLine(manifest);

  return html`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light dark" />
        <title>${verdict(summary)}, ${theme.title}</title>
        <link rel="icon" href="data:," />
        <style>
          ${raw(themeCss(theme) + STYLE)}
        </style>
      </head>
      <body>
        <header class="top">
          <div class="top-inner">
            ${navTabs(manifest)}
            <div class="top-meta">
              <span class="run-when">${utc(run.started_at)} · ${duration(run.duration_s)}</span>
              ${runs.length >= 2 ? html`<a class="top-link" href="#history">History</a>` : null}
              <span class="top-sep js-only" aria-hidden="true"></span>
              <button
                type="button"
                class="icon-btn layout-btn js-only"
                data-layout-toggle
                aria-pressed="false"
                aria-label="Switch to split view"
                title="Split view"
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                  <rect
                    x="2"
                    y="3"
                    width="14"
                    height="12"
                    rx="2"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                  <line x1="7.5" y1="3" x2="7.5" y2="15" stroke="currentColor" stroke-width="1.5" />
                </svg>
              </button>
              <button
                type="button"
                class="icon-btn theme js-only"
                data-theme-toggle
                aria-label="Switch theme"
                title="Switch theme"
              ></button>
            </div>
          </div>
        </header>
        <main>
          ${
            latest === undefined || latest.run_id === run.run_id
              ? null
              : html`<p class="older">
                  This is an older run. <a href="${root}index.html">See the latest one</a>
                </p>`
          }
          <section class="verdict ${meta.cls}" aria-labelledby="run-verdict">
            <div class="verdict-main">
              <p class="eyebrow ${meta.cls}">
                <span class="ic" aria-hidden="true">${meta.icon}</span>${meta.label}
              </p>
              <h1 id="run-verdict">${verdict(summary)}</h1>
              ${subSentence ? html`<p class="verdict-sub">${subSentence}</p>` : null}
              ${comparisonLine(manifest, summary, runs)}
            </div>
            ${
              summary.total === 0
                ? null
                : html`<div class="verdict-stats">
                    ${bar(summary)}
                    <span class="meter-text">${meterLine(summary)}</span>
                  </div>`
            }
          </section>
          ${testSections(manifest, summary, root, fingerprints)} ${history(options)}
        </main>
        <footer>
          <p class="foot-meta">
            ${env ? html`${env} ` : null}Run ${run.run_id}.
            <a href="${root}runs/${run.run_id}/data.json">Run data</a> ·
            <a href="${root}reports.json">All runs</a>
          </p>
        </footer>
        <script type="module">
          ${raw(script.replaceAll('</script', '<\\/script'))};
        </script>
      </body>
    </html> `.text;
}
