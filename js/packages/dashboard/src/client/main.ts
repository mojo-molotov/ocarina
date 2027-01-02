/** What the page does once JavaScript is there: theme, views, step filmstrip, filters in the URL, zoom. */

const root = document.documentElement;
root.classList.add('js');
const { t: msg, format: fmt, dir: pageDir } = ocarinaI18n;
const isRtl = pageDir === 'rtl';

const all = <T extends Element>(selector: string, from: ParentNode = document): T[] => [
  ...from.querySelectorAll<T>(selector),
];
// oxlint-disable-next-line typescript/no-unnecessary-type-parameters -- as querySelector does
const one = <T extends Element>(selector: string, from: ParentNode = document): T | null =>
  from.querySelector<T>(selector);

// Theme. A page opened from a file, or a strict browser, may refuse the storage.

const THEME_KEY = 'ocarina-dashboard-theme';
const LAYOUT_KEY = 'ocarina-dashboard-layout';
const storage = {
  read(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  write(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // The choice lasts as long as the page.
    }
  },
};
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const isDark = (): boolean =>
  root.dataset['theme'] === undefined ? systemDark.matches : root.dataset['theme'] === 'dark';
const storedTheme = storage.read(THEME_KEY);
if (storedTheme === 'light' || storedTheme === 'dark') root.dataset['theme'] = storedTheme;

const SUN_SVG =
  '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><circle cx="9" cy="9" r="3.4" stroke="currentColor" stroke-width="1.5"/><path d="M9 1.8V3.4M9 14.6V16.2M1.8 9H3.4M14.6 9H16.2M3.9 3.9L5 5M13 13L14.1 14.1M14.1 3.9L13 5M5 13L3.9 14.1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
const MOON_SVG =
  '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M14.6 10.7A5.8 5.8 0 0 1 7.3 3.4a5.9 5.9 0 1 0 7.3 7.3Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';

/** Like the theme's: the drawing is the layout that a click gives. */
const SPLIT_SVG =
  '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><rect x="2" y="3" width="14" height="12" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="M8 3V15M4.3 6.2H5.7M4.3 9H5.7M4.3 11.8H5.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
const LIST_SVG =
  '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><rect x="2" y="2.5" width="14" height="3.4" rx="1.2" stroke="currentColor" stroke-width="1.5"/><rect x="2" y="7.3" width="14" height="3.4" rx="1.2" stroke="currentColor" stroke-width="1.5"/><rect x="2" y="12.1" width="14" height="3.4" rx="1.2" stroke="currentColor" stroke-width="1.5"/></svg>';

/** A tooltip needs a real mouse. Without one, there is none at all, not even the browser's own. */
const withMouse = matchMedia('(hover: hover) and (pointer: fine)');
const nameTips = (): void => {
  for (const element of all<HTMLElement>('[title]')) {
    if (withMouse.matches) continue;
    element.dataset['tooltip'] = element.title;
    element.removeAttribute('title');
  }
  for (const element of all<HTMLElement>('[data-tooltip]')) {
    if (!withMouse.matches) continue;
    element.title = element.dataset['tooltip'] ?? '';
    delete element.dataset['tooltip'];
  }
};
withMouse.addEventListener('change', nameTips);

const toggle = one<HTMLButtonElement>('[data-theme-toggle]');
const nameToggle = (): void => {
  if (!toggle) return;
  const dark = isDark();
  toggle.innerHTML = dark ? SUN_SVG : MOON_SVG;
  const label = dark ? msg('nav.switchToLight') : msg('nav.switchToDark');
  toggle.setAttribute('aria-label', label);
  toggle.title = label;
  nameTips();
  // The color of the browser's own bar, on a phone.
  one('meta[name=theme-color]')?.setAttribute(
    'content',
    getComputedStyle(root).getPropertyValue('--oc-surface').trim(),
  );
};
toggle?.addEventListener('click', () => {
  const theme = isDark() ? 'light' : 'dark';
  root.dataset['theme'] = theme;
  storage.write(THEME_KEY, theme);
  nameToggle();
});
systemDark.addEventListener('change', nameToggle);
nameToggle();

// The bar: the widest layout that holds, whatever the names, the font and its size.

const MENU_SVG =
  '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3 5.5H17M3 10H17M3 14.5H17" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
const CLOSE_SVG =
  '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.5 4.5 15.5 15.5M15.5 4.5 4.5 15.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
const topInner = one<HTMLElement>('.top-inner');
const topTools = one<HTMLElement>('.top-tools');
const navPanel = one<HTMLElement>('.nav-panel');
const navTabs = one<HTMLElement>('.nav-tabs');
const menuButton = one<HTMLButtonElement>('[data-menu-toggle]');
const inMenu = (): boolean => root.dataset['nav'] === 'menu';

function openMenu(open: boolean): void {
  if (!navPanel || !menuButton) return;
  navPanel.classList.toggle('is-open', open);
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.innerHTML = open ? CLOSE_SVG : MENU_SVG;
}
function fitBar(): void {
  if (!topInner || !topTools) return;
  const before = root.dataset['nav'];
  for (const layout of ['full', 'short', 'menu']) {
    root.dataset['nav'] = layout;
    const innerRect = topInner.getBoundingClientRect();
    const innerStyle = getComputedStyle(topInner);
    const toolsStyle = getComputedStyle(topTools);
    const toolsRect = topTools.getBoundingClientRect();
    const fits = isRtl
      ? toolsRect.left >=
        innerRect.left +
          parseFloat(innerStyle.paddingLeft) +
          parseFloat(toolsStyle.marginLeft) -
          0.5
      : toolsRect.right <=
        innerRect.right -
          parseFloat(innerStyle.paddingRight) -
          parseFloat(toolsStyle.marginRight) +
          0.5;
    if (layout === 'menu' || fits) break;
  }
  if (root.dataset['nav'] === before) return;
  openMenu(false);
  navTabs?.setAttribute('aria-orientation', inMenu() ? 'vertical' : 'horizontal');
}
menuButton?.addEventListener('click', () => {
  const open = menuButton.getAttribute('aria-expanded') !== 'true';
  openMenu(open);
  if (open)
    one<HTMLElement>('[aria-selected=true]', navPanel ?? document)?.focus({ preventScroll: true });
});
navPanel?.addEventListener('click', (event) => {
  if (!inMenu() || !(event.target instanceof Element)) return;
  const chosen = event.target.closest('button,a');
  if (!chosen) return;
  openMenu(false);
  if (chosen instanceof HTMLButtonElement) {
    menuButton?.focus({ preventScroll: true });
    scrollTo(0, 0);
  }
});
document.addEventListener('pointerdown', (event) => {
  if (event.target instanceof Element && !event.target.closest('.top')) openMenu(false);
});
one<HTMLElement>('.top')?.addEventListener('focusout', (event) => {
  const next = event.relatedTarget;
  if (next instanceof Element && !next.closest('.top')) openMenu(false);
});
addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !navPanel?.classList.contains('is-open')) return;
  openMenu(false);
  menuButton?.focus();
});
openMenu(false);
fitBar();
if (topInner) new ResizeObserver(fitBar).observe(topInner);
if (navTabs) new ResizeObserver(fitBar).observe(navTabs);

/** Brings the failure into sight inside its strip. The page itself doesn't move. */
function showFailures(scope: ParentNode): void {
  for (const found of all<HTMLElement>('.film-frame.is-fail', scope)) {
    const strip = found.closest<HTMLElement>('.film-strip');
    if (strip) strip.scrollLeft = found.offsetLeft - (strip.clientWidth - found.offsetWidth) / 2;
  }
}

/** Wire copy buttons and the screenshot viewer inside any container (main list or split pane). */
function wireStoryInteractive(scope: ParentNode): void {
  for (const btn of all<HTMLButtonElement>('[data-copy]', scope)) {
    const label = one<HTMLElement>('.copy-label', btn) ?? btn;
    const setLabel = (words: string, state: string | null): void => {
      label.textContent = words;
      if (state === null) delete btn.dataset['state'];
      else btn.dataset['state'] = state;
    };
    btn.addEventListener('click', () => {
      const text = btn.dataset['copy'] ?? '';
      if (!text) return;
      navigator.clipboard
        ?.writeText(text)
        .then(() => {
          setLabel(msg('story.copy.copied'), 'copied');
          setTimeout(() => {
            setLabel(msg('story.copy.error'), null);
          }, 1600);
        })
        .catch(() => {
          setLabel(msg('story.copy.failed'), null);
        });
    });
  }

  for (const shot of all<HTMLAnchorElement>('.shot', scope)) {
    shot.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      zoomFrom(shot);
    });
  }
}

// Views, pagination & filters. Grounded strictly in Ocarina's manifest fields.

type Mode = 'tests' | 'campaigns' | 'timeline' | 'graphs' | 'screens';
type SortMode = 'status' | 'slowest' | 'fastest' | 'name' | 'chrono';

const PAGE_SIZE_TESTS = 10;
const PAGE_SIZE_SPLIT = 12;
const PAGE_SIZE_SUITE = 10;
const PAGE_SIZE_SCREENS = 12;
const TOP_SLOW = 5;
const PAGE_SIZE_SLOW = 10;
const PAGE_SIZE_HISTORY = 10;
/** Long enough to read the name of a test and see where it goes. Never the pace of the run itself. */
const PLAY_INTERVAL_MS = 2500;

const section = one<HTMLElement>('#tests');
const form = one<HTMLFormElement>('.filters');
const search = one<HTMLInputElement>('[name=q]');
const tagField = one<HTMLElement>('[data-tag-field]');
const tagButton = one<HTMLButtonElement>('[data-tag-toggle]');
const tagPanel = one<HTMLElement>('#tag-panel');
const tagSelectedGroup = one<HTMLElement>('[data-tag-selected]');
const tagSelectedList = one<HTMLElement>('[data-tag-selected-list]');
const tagAddTitle = one<HTMLElement>('[data-tag-add-title]');
const tagRestList = one<HTMLElement>('[data-tag-rest-list]');
const tagSearch = one<HTMLInputElement>('[data-tag-search]');
const tagBoxes = all<HTMLInputElement>('[data-tag]');
const tagClear = one<HTMLButtonElement>('[data-tag-clear]');
const sortSelect = one<HTMLSelectElement>('[name=sort]');
const resetButton = one<HTMLButtonElement>('[data-reset]');
const resetTip = document.getElementById('tip-reset');
const passedGroup = one<HTMLDetailsElement>('[data-passed-group]');
const passedDefaultOpen = passedGroup?.open ?? false;
const testsPanel = one<HTMLElement>('[data-panel="tests"]');
const splitPanel = one<HTMLElement>('[data-panel="split"]');
const altPanel = one<HTMLElement>('[data-panel="alt"]');
const layoutToggle = one<HTMLButtonElement>('[data-layout-toggle]');
const desktopSplitMedia = matchMedia('(min-width: 1024px)');

const runWorkersRaw = section?.dataset['runWorkers'] ?? '';
const runWorkers = runWorkersRaw === '' ? null : Number(runWorkersRaw);

interface GalleryShot {
  src: string;
  label: string;
  /** In percent, to the screenshot before it. Null when they are clearly different, or for the first one. */
  similar: number | null;
}

const galleryOf = (test: HTMLElement | null): GalleryShot[] =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- written by page.ts
  (JSON.parse(test?.dataset['gallery'] ?? '[]') as [string, string, number | null][]).map(
    ([src, label, similar]) => ({ src, label, similar }),
  );

interface TestEntry {
  element: HTMLElement;
  id: string;
  name: string;
  baseName: string;
  badge: Element | null;
  campaign: string;
  suite: string;
  status: string;
  startedMs: number | null;
  finishedMs: number | null;
  duration: number | null;
  tookText: string;
  why: string;
  hero: string;
  heroLabel: string;
  heroContext: string;
  /** Every screenshot of the test, in the order they were taken. */
  gallery: GalleryShot[];
  /** The place, in the gallery, of the screenshot that stands for the test. */
  heroIndex: number;
  views: string[];
  tags: string[];
  text: string;
}

const parseMs = (iso: string | undefined): number | null => {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
};

/** `name` where only text can go: a badge says which copy it is everywhere else. */
function namesOf(element: HTMLElement): Pick<TestEntry, 'name' | 'baseName' | 'badge'> {
  const baseName = element.dataset['name'] ?? '';
  const copy = element.dataset['copyNumber'] ?? '';
  return {
    name: copy === '' ? baseName : msg('tests.copy.plain', { name: baseName, number: copy }),
    baseName,
    badge: one('.copy-badge', element),
  };
}

const nameNodes = ({ badge, baseName }: TestEntry): (Node | string)[] =>
  badge === null ? [baseName] : [badge.cloneNode(true), baseName];

const tests: TestEntry[] = all<HTMLElement>('.test').map((element) => {
  const details = one<HTMLDetailsElement>('details', element);
  const durRaw = element.dataset['duration'] ?? '';
  return {
    element,
    id: details?.id ?? '',
    ...namesOf(element),
    campaign: element.dataset['campaign'] ?? '',
    suite: element.dataset['suite'] ?? '',
    status: element.dataset['status'] ?? 'passed',
    startedMs: parseMs(element.dataset['started']),
    finishedMs: parseMs(element.dataset['finished']),
    duration: durRaw === '' ? null : Number(durRaw),
    tookText: one('.took', element)?.textContent?.trim() ?? '',
    why: one('.row-why', element)?.textContent?.trim() ?? '',
    hero: element.dataset['hero'] ?? '',
    heroLabel: element.dataset['heroLabel'] ?? '',
    heroContext: element.dataset['heroContext'] ?? '',
    gallery: galleryOf(element),
    heroIndex: Math.max(0, Number(element.dataset['heroNumber'] ?? '') - 1),
    views: (element.dataset['views'] ?? '').split(' '),
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- written by page.ts
    tags: JSON.parse(element.dataset['tags'] ?? '[]') as string[],
    text: [
      one('.name', element)?.textContent,
      namesOf(element).name,
      one('.crumb', element)?.textContent,
      one('.row-why', element)?.textContent,
      ...all('.story-plain, .error-pre, .warnings, .step-story', element).map(
        (node) => node.textContent,
      ),
    ]
      .join('\n')
      .toLowerCase(),
  };
});

const state: {
  mode: Mode;
  sort: SortMode;
  layout: 'list' | 'split';
  selectedId: string;
  /** 0: the page that holds the selected test. */
  splitPage: number;
  sortedListPage: number;
  view: string;
  q: string;
  tags: string[];
  screensPage: number;
  runsPage: number;
  slowPage: number;
  slowAll: boolean;
  graphsMatchPage: number;
} = {
  mode: 'tests',
  sort: 'status',
  layout: storage.read(LAYOUT_KEY) === 'split' ? 'split' : 'list',
  selectedId: '',
  splitPage: 0,
  sortedListPage: 1,
  view: '',
  q: '',
  /** A test with one of them is shown. */
  tags: [],
  screensPage: 1,
  runsPage: 1,
  slowPage: 1,
  slowAll: false,
  graphsMatchPage: 1,
};

const groupPages = new Map<string, number>();
const suitePages = new Map<string, number>();
let cleanupAltView: (() => void) | null = null;

const resetPages = (): void => {
  groupPages.clear();
  suitePages.clear();
  state.splitPage = 0;
  state.sortedListPage = 1;
  state.screensPage = 1;
  state.slowPage = 1;
  state.slowAll = false;
  state.graphsMatchPage = 1;
};

/** Collapse all open test panels whenever the user switches tabs or filters. */
const collapseOpenDetails = (): void => {
  for (const details of all<HTMLDetailsElement>('.test details[open]')) {
    details.open = false;
  }
};

const isSortMode = (value: string | null): value is SortMode =>
  value === 'status' ||
  value === 'slowest' ||
  value === 'fastest' ||
  value === 'name' ||
  value === 'chrono';

function sortEntries(list: readonly TestEntry[]): TestEntry[] {
  if (state.sort === 'slowest') {
    return list.toSorted((a, b) => (b.duration ?? -1) - (a.duration ?? -1));
  }
  if (state.sort === 'fastest') {
    return list.toSorted(
      (a, b) => (a.duration ?? Number.MAX_SAFE_INTEGER) - (b.duration ?? Number.MAX_SAFE_INTEGER),
    );
  }
  if (state.sort === 'name') {
    return list.toSorted((a, b) => fmt.compare(a.name, b.name));
  }
  if (state.sort === 'chrono') {
    return list.toSorted(
      (a, b) => (a.startedMs ?? Number.MAX_SAFE_INTEGER) - (b.startedMs ?? Number.MAX_SAFE_INTEGER),
    );
  }
  return [...list];
}

const useSplitNow = (): boolean =>
  state.mode === 'tests' && state.layout === 'split' && desktopSplitMedia.matches;

const syncLayoutButton = (): void => {
  if (!layoutToggle) return;
  const active = state.layout === 'split';
  layoutToggle.innerHTML = active ? LIST_SVG : SPLIT_SVG;
  const label = active ? msg('nav.switchToList') : msg('nav.switchToSplit');
  layoutToggle.setAttribute('aria-label', label);
  layoutToggle.title = label;
  nameTips();
};
syncLayoutButton();

const accentOf = (t: TestEntry): string => {
  if (t.status === 'failed' || t.status === 'skipped') return t.status;
  if (t.views.includes('flaky')) return 'flaky';
  if (t.views.includes('crashed')) return 'crash';
  if (t.status === 'passed' && t.views.includes('warned')) return 'warning';
  return t.status;
};

const statusLabelOf = (t: TestEntry): string => {
  if (t.status === 'failed') return msg('status.failed');
  if (t.status === 'skipped') return msg('status.skipped');
  if (t.views.includes('flaky')) return msg('status.passedFlaky');
  if (t.views.includes('crashed')) return msg('status.passedCrash');
  if (t.views.includes('warned')) return msg('status.passedWarning');
  return msg('status.passed');
};

const viewLabelOf = (view: string): string => {
  if (view === 'failed') return msg('common.failed');
  if (view === 'flaky') return msg('common.flaky');
  if (view === 'crashed') return msg('common.browserCrash');
  if (view === 'warned') return msg('common.warnings');
  if (view === 'skipped') return msg('common.skipped');
  if (view === 'passed') return msg('common.passed');
  return view;
};

function activeFilterCriteria(): string {
  const parts: string[] = [];
  if (state.view !== '')
    parts.push(msg('filters.scope.status', { value: viewLabelOf(state.view) }));
  if (state.tags.length === 1) parts.push(msg('filters.scope.tag', { value: state.tags[0] ?? '' }));
  else if (state.tags.length > 1) {
    parts.push(msg('filters.scope.tags', { value: state.tags.join(', ') }));
  }
  const q = state.q.trim();
  if (q !== '') parts.push(msg('filters.scope.search', { value: q }));
  return parts.join(' · ');
}

function untimedNote(list: readonly TestEntry[], context: 'duration' | 'axis'): string {
  const count = list.length;
  if (count === 0) return '';
  const allSkipped = list.every((t) => t.status === 'skipped');
  if (context === 'duration') {
    return allSkipped
      ? msg('timeline.slow.untimedSkipped', { count })
      : msg('timeline.slow.untimedGeneric', { count });
  }
  return allSkipped
    ? msg('timeline.axis.untimedSkipped', { count })
    : msg('timeline.axis.untimedGeneric', { count });
}

/** Compact summary shown above Graphs and Timeline whenever a filter is active. */
function renderFilterScope(visible: readonly TestEntry[], expandable: boolean): HTMLElement | null {
  const criteria = activeFilterCriteria();
  if (criteria === '') return null;

  const text = document.createElement('div');
  text.className = 'filter-scope-text';
  const strong = document.createElement('strong');
  strong.textContent = msg('filters.scope.filtered', {
    shown: visible.length,
    total: tests.length,
  });
  const detail = document.createElement('span');
  detail.className = 'filter-scope-criteria';
  detail.textContent = ` · ${criteria}`;
  text.append(strong, detail);

  if (!expandable) {
    const bar = document.createElement('div');
    bar.className = 'filter-scope';
    const head = document.createElement('div');
    head.className = 'filter-scope-head';
    head.append(text);
    bar.append(head);
    return bar;
  }

  const box = document.createElement('details');
  box.className = 'filter-scope';
  if (state.graphsMatchPage > 1) box.open = true;
  const head = document.createElement('summary');
  head.className = 'filter-scope-head';
  const action = document.createElement('span');
  action.className = 'filter-scope-action';
  const closed = document.createElement('span');
  closed.className = 'when-closed';
  closed.textContent = msg('filters.scope.showMatching');
  const open = document.createElement('span');
  open.className = 'when-open';
  open.textContent = msg('filters.scope.hideMatching');
  action.append(closed, open, chevron());
  head.append(text, action);

  const body = document.createElement('div');
  body.className = 'filter-scope-body';

  const drawMatchPage = (): void => {
    body.replaceChildren();
    const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE_TESTS));
    const page = Math.min(totalPages, Math.max(1, state.graphsMatchPage));
    state.graphsMatchPage = page;
    const start = (page - 1) * PAGE_SIZE_TESTS;
    const slice = visible.slice(start, start + PAGE_SIZE_TESTS);
    const rowsWrap = document.createElement('div');
    rowsWrap.className = 'suite-rows';
    for (const t of slice) {
      const why = t.why ? ` — ${t.why}` : '';
      rowsWrap.append(testRow(t, `${statusLabelOf(t)} · ${t.campaign} › ${t.suite}${why}`));
    }
    body.append(rowsWrap);
    const pager = createPager(
      visible.length,
      PAGE_SIZE_TESTS,
      page,
      (nextPage) => {
        state.graphsMatchPage = nextPage;
        drawMatchPage();
        scrollIntoViewIfAbove(box);
      },
      'tests',
    );
    if (pager) body.append(pager);
  };

  drawMatchPage();
  box.append(head, body);
  return box;
}

/** Build a compact page list such as [1, '…', 4, 5, 6, '…', 12]. */
function pageWindow(current: number, totalPages: number): (number | '…')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const items: (number | '…')[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);
  if (start > 2) items.push('…');
  for (let p = start; p <= end; p += 1) items.push(p);
  if (end < totalPages - 1) items.push('…');
  items.push(totalPages);
  return items;
}

/** Consistent accessible pagination bar used across all views on desktop & mobile. */
function createPager(
  totalItems: number,
  pageSize: number,
  currentPage: number,
  onChange: (page: number) => void,
  noun: 'tests' | 'runs' = 'tests',
): HTMLElement | null {
  if (totalItems <= pageSize) return null;
  const totalPages = Math.ceil(totalItems / pageSize);
  const page = Math.min(totalPages, Math.max(1, currentPage));
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(totalItems, page * pageSize);

  const bar = document.createElement('div');
  bar.className = 'pager';
  bar.dataset['pager'] = '';

  const info = document.createElement('span');
  info.className = 'pager-info';
  info.textContent = msg(noun === 'runs' ? 'pager.runs' : 'pager.tests', {
    first,
    last,
    total: totalItems,
  });

  const nav = document.createElement('nav');
  nav.className = 'pager-nav';
  nav.setAttribute('aria-label', msg('pager.ariaLabel'));

  const mkBtn = (
    label: string,
    target: number,
    disabled: boolean,
    active = false,
  ): HTMLButtonElement => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pager-btn';
    btn.textContent = label;
    if (active) btn.setAttribute('aria-current', 'page');
    if (disabled) btn.setAttribute('aria-disabled', 'true');
    btn.addEventListener('click', () => {
      if (disabled || target === page) return;
      onChange(target);
      writeAddress(true);
    });
    return btn;
  };

  nav.append(mkBtn(msg('pager.previous'), page - 1, page <= 1));
  for (const item of pageWindow(page, totalPages)) {
    if (item === '…') {
      const gap = document.createElement('span');
      gap.className = 'pager-gap';
      gap.setAttribute('aria-hidden', 'true');
      gap.textContent = '…';
      nav.append(gap);
    } else {
      nav.append(mkBtn(fmt.number(item), item, false, item === page));
    }
  }
  nav.append(mkBtn(msg('pager.next'), page + 1, page >= totalPages));

  bar.append(info, nav);
  return bar;
}

const scrollIntoViewIfAbove = (el: Element | null): void => {
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const bar = one('.top')?.getBoundingClientRect().bottom ?? 0;
  if (rect.top < bar) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

/** Paginate visible tests inside each group of the Tests view without touching filter [hidden] state. */
function paginateTestsView(): void {
  for (const group of all<HTMLElement>('[data-group]')) {
    const key = group.dataset['group'] ?? '';
    const container = one<HTMLElement>('.passed-campaigns', group) ?? group;
    one('[data-pager]', container)?.remove();

    const matching = all<HTMLElement>('.test:not([hidden])', group);
    for (const el of all<HTMLElement>('.test', group)) {
      el.classList.remove('is-paged-out');
    }
    for (const sub of all<HTMLElement>('[data-subgroup]', group)) {
      sub.classList.remove('is-paged-out');
    }
    if (matching.length <= PAGE_SIZE_TESTS) continue;

    const totalPages = Math.ceil(matching.length / PAGE_SIZE_TESTS);
    const page = Math.min(totalPages, Math.max(1, groupPages.get(key) ?? 1));
    groupPages.set(key, page);
    const start = (page - 1) * PAGE_SIZE_TESTS;
    const end = start + PAGE_SIZE_TESTS;
    const onPage = new Set(matching.slice(start, end));

    for (const el of matching) {
      el.classList.toggle('is-paged-out', !onPage.has(el));
    }
    for (const sub of all<HTMLElement>('[data-subgroup]', group)) {
      const hasVisibleOnPage = one('.test:not([hidden]):not(.is-paged-out)', sub) !== null;
      sub.classList.toggle('is-paged-out', !hasVisibleOnPage);
    }

    const pager = createPager(
      matching.length,
      PAGE_SIZE_TESTS,
      page,
      (nextPage) => {
        groupPages.set(key, nextPage);
        paginateTestsView();
        scrollIntoViewIfAbove(group);
      },
      'tests',
    );
    if (pager) container.append(pager);
  }
}

/** A working copy of what a test holds, for a view that shows it in its own place. */
function storyOf(test: TestEntry): HTMLElement | null {
  const source = one<HTMLElement>('.story', test.element);
  if (!source) return null;
  const story = document.importNode(source, true);
  story.dataset['storyOf'] = test.id;
  wireStoryInteractive(story);
  // What is opened here is also opened in the list, and is found again after a change of layout.
  const panels = all<HTMLDetailsElement>('details', source);
  all<HTMLDetailsElement>('details', story).forEach((panel, at) => {
    panel.addEventListener('toggle', () => {
      const twin = panels[at];
      if (twin) twin.open = panel.open;
    });
  });
  return story;
}

/** Under its summary, the row shows what the test holds: the view, its sort and its filters stay. */
function opensInPlace(row: HTMLDetailsElement, test: TestEntry): void {
  const head = one<HTMLElement>(':scope > summary', row);
  const fill = (): void => {
    if (!row.open || one(':scope > .story', row)) return;
    const story = storyOf(test);
    if (!story) return;
    row.append(story);
    showFailures(story);
  };
  row.addEventListener('toggle', fill);
  head?.addEventListener('click', (event) => {
    // An open test takes the whole width, which can move it down a row: it stays under the pointer.
    event.preventDefault();
    const { top } = head.getBoundingClientRect();
    row.open = !row.open;
    fill();
    const moved = head.getBoundingClientRect().top - top;
    if (Math.abs(moved) >= 1) scrollBy({ top: moved, behavior: 'instant' });
  });
}

/** The arrow of what folds. The style turns it down once open. */
function chevron(): HTMLElement {
  const chev = document.createElement('span');
  chev.className = 'chev';
  chev.setAttribute('aria-hidden', 'true');
  chev.textContent = '›';
  return chev;
}

function testRow(test: TestEntry, subText: string): HTMLDetailsElement {
  const accent = accentOf(test);
  const row = document.createElement('details');
  row.className = `suite-row is-${accent}`;
  const head = document.createElement('summary');
  const main = document.createElement('div');
  main.className = 'suite-row-main';
  const rowName = document.createElement('span');
  rowName.className = 'suite-row-name';
  const ic = document.createElement('span');
  ic.className = 'suite-row-ic';
  ic.setAttribute('aria-hidden', 'true');
  ic.textContent =
    accent === 'failed'
      ? '✕'
      : accent === 'skipped'
        ? '–'
        : accent === 'flaky' || accent === 'warning' || accent === 'crash'
          ? '⚠️'
          : '✓';
  rowName.append(ic, ...nameNodes(test));
  main.append(rowName);
  if (subText) {
    const sub = document.createElement('span');
    sub.className = 'suite-row-sub';
    sub.textContent = subText;
    main.append(sub);
  }
  const right = document.createElement('div');
  right.className = 'row-right';
  const dur = document.createElement('span');
  dur.className = 'took';
  dur.textContent = test.tookText;
  right.append(dur, chevron());
  head.append(main, right);
  row.append(head);
  opensInPlace(row, test);
  return row;
}

/**
 * For what is too small to hold a test, such as a block of the time axis: the test opens in a place of the
 * same card. Its link is marked, a second click closes it, and closing gives the focus back.
 */
function openedPlace(
  card: HTMLElement,
  put: (place: HTMLElement, opener: HTMLElement) => void,
): { toggle: (test: TestEntry, opener: HTMLElement) => void; mark: () => void } {
  const place = document.createElement('div');
  place.className = 'opened-test';
  let shown: TestEntry | null = null;
  let from: HTMLElement | null = null;
  const mark = (): void => {
    for (const link of all<HTMLElement>('[data-opens]', card)) {
      if (link.dataset['opens'] === shown?.id) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
  };
  const close = (): void => {
    const back =
      from?.isConnected === true
        ? from
        : all<HTMLElement>('[data-opens]', card).find(
            (link) => link.dataset['opens'] === shown?.id,
          );
    shown = null;
    place.remove();
    mark();
    back?.focus({ preventScroll: true });
    back?.scrollIntoView({ block: 'nearest' });
  };
  const toggleTest = (test: TestEntry, opener: HTMLElement): void => {
    if (shown === test) {
      close();
      return;
    }
    shown = test;
    from = opener;
    const row = testRow(test, '');
    const sub = document.createElement('span');
    sub.className = 'opened-sub';
    sub.textContent = `${statusLabelOf(test)} · ${test.campaign} › ${test.suite}`;
    one('.suite-row-main', row)?.append(sub);
    place.replaceChildren(row);
    put(place, opener);
    row.open = true;
    const head = one<HTMLElement>('summary', row);
    // Before the row's own listener: here, closing takes the test away.
    row.addEventListener(
      'click',
      (event) => {
        if (!(event.target instanceof Node) || !head?.contains(event.target)) return;
        event.preventDefault();
        event.stopPropagation();
        close();
      },
      true,
    );
    mark();
    head?.focus({ preventScroll: true });
    const { top } = place.getBoundingClientRect();
    const bar = one('.top')?.getBoundingClientRect().bottom ?? 0;
    if (top < bar || top > window.innerHeight * 0.6) place.scrollIntoView({ block: 'start' });
  };
  return { toggle: toggleTest, mark };
}

/** Desktop split view: paginated test list on the left, sticky test detail on the right. */
function renderSplitView(visible: readonly TestEntry[]): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'split-view';

  let selectedIdx = visible.findIndex((t) => t.id === state.selectedId);
  if (selectedIdx < 0) {
    selectedIdx = 0;
    state.selectedId = visible[0]?.id ?? '';
  }
  if (state.splitPage === 0) state.splitPage = Math.floor(selectedIdx / PAGE_SIZE_SPLIT) + 1;

  const left = document.createElement('div');
  left.className = 'split-left';
  const list = document.createElement('div');
  list.className = 'split-list';

  const detail = document.createElement('article');
  detail.className = 'split-detail';

  const drawDetail = (): void => {
    detail.replaceChildren();
    const current = visible[selectedIdx];
    if (!current) return;

    const head = document.createElement('header');
    head.className = 'split-detail-head';

    const titleBox = document.createElement('div');
    titleBox.className = 'split-detail-title';
    const crumb = document.createElement('span');
    crumb.className = 'split-detail-crumb';
    crumb.textContent = `${statusLabelOf(current)} · ${current.campaign} › ${current.suite}${current.tookText ? ` · ${current.tookText}` : ''}`;
    const h2 = document.createElement('h2');
    h2.append(...nameNodes(current));
    titleBox.append(crumb, h2);

    const nav = document.createElement('div');
    nav.className = 'split-nav';
    const pos = document.createElement('span');
    pos.className = 'split-nav-pos';
    pos.textContent = `${fmt.number(selectedIdx + 1)} / ${fmt.number(visible.length)}`;

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.textContent = '↑';
    prevBtn.setAttribute('aria-label', msg('split.previousTest'));
    if (selectedIdx <= 0) prevBtn.setAttribute('aria-disabled', 'true');
    prevBtn.addEventListener('click', () => {
      if (selectedIdx <= 0) return;
      selectAt(selectedIdx - 1);
    });

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.textContent = '↓';
    nextBtn.setAttribute('aria-label', msg('split.nextTest'));
    if (selectedIdx >= visible.length - 1) nextBtn.setAttribute('aria-disabled', 'true');
    nextBtn.addEventListener('click', () => {
      if (selectedIdx >= visible.length - 1) return;
      selectAt(selectedIdx + 1);
    });

    nav.append(pos, prevBtn, nextBtn);
    head.append(titleBox, nav);
    detail.append(head);

    const story = storyOf(current);
    if (story) {
      detail.append(story);
      requestAnimationFrame(() => {
        showFailures(story);
      });
    }
    detail.scrollTop = 0;
  };

  const drawList = (): void => {
    list.replaceChildren();
    one('[data-pager]', left)?.remove();
    const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE_SPLIT));
    const page = Math.min(totalPages, Math.max(1, state.splitPage));
    state.splitPage = page;
    const start = (page - 1) * PAGE_SIZE_SPLIT;
    const slice = visible.slice(start, start + PAGE_SIZE_SPLIT);

    for (let i = 0; i < slice.length; i += 1) {
      const t = slice[i];
      if (!t) continue;
      const absIdx = start + i;
      const accent = accentOf(t);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `split-item is-${accent}`;
      if (absIdx === selectedIdx) btn.setAttribute('aria-current', 'true');
      btn.addEventListener('click', () => {
        selectAt(absIdx);
      });

      const top = document.createElement('span');
      top.className = 'split-item-top';
      const st = document.createElement('span');
      st.className = `split-item-status is-${accent}`;
      const ic =
        accent === 'failed'
          ? '✕'
          : accent === 'skipped'
            ? '–'
            : accent === 'flaky' || accent === 'warning' || accent === 'crash'
              ? '⚠️'
              : '✓';
      st.textContent = `${ic} ${statusLabelOf(t)}`;
      const dur = document.createElement('span');
      dur.className = 'took';
      dur.textContent = t.tookText;
      top.append(st, dur);

      const name = document.createElement('span');
      name.className = 'split-item-name';
      name.append(...nameNodes(t));

      const sub = document.createElement('span');
      sub.className = 'split-item-sub';
      sub.textContent = `${t.campaign} › ${t.suite}`;

      btn.append(top, name, sub);
      list.append(btn);
    }

    const pager = createPager(
      visible.length,
      PAGE_SIZE_SPLIT,
      page,
      (nextPage) => {
        state.splitPage = nextPage;
        drawList();
        scrollIntoViewIfAbove(section);
      },
      'tests',
    );
    if (pager) left.append(pager);
  };

  const selectAt = (idx: number): void => {
    selectedIdx = idx;
    state.selectedId = visible[idx]?.id ?? '';
    state.splitPage = Math.floor(idx / PAGE_SIZE_SPLIT) + 1;
    drawList();
    drawDetail();
    writeAddress(false);
  };

  left.append(list);
  wrap.append(left, detail);
  drawList();
  drawDetail();
  return wrap;
}

/** Campaigns → Suites → Tests, matching Ocarina's exact hierarchy, with per-suite pagination. */
function renderCampaignsView(visible: readonly TestEntry[]): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'alt-view';
  const campaigns = new Map<string, Map<string, TestEntry[]>>();
  for (const t of visible) {
    let suites = campaigns.get(t.campaign);
    if (!suites) {
      suites = new Map();
      campaigns.set(t.campaign, suites);
    }
    const list = suites.get(t.suite) ?? [];
    list.push(t);
    suites.set(t.suite, list);
  }
  const orderedCampaigns = [...campaigns.entries()].toSorted(([, sa], [, sb]) => {
    const fa = [...sa.values()].flat().filter((t) => t.status === 'failed').length;
    const fb = [...sb.values()].flat().filter((t) => t.status === 'failed').length;
    return fb - fa;
  });

  for (const [campaignName, suitesMap] of orderedCampaigns) {
    const campTests = [...suitesMap.values()].flat();
    const campFail = campTests.filter((t) => t.status === 'failed').length;
    const campBlock = document.createElement('div');
    campBlock.className = 'camp-block';

    const campHead = document.createElement('div');
    campHead.className = 'camp-head';
    const h2 = document.createElement('h2');
    h2.textContent = campaignName;
    const campSummary = document.createElement('span');
    campSummary.className = 'muted';
    campSummary.textContent =
      campFail > 0
        ? msg('campaigns.summaryFailed', { failed: campFail, total: campTests.length })
        : msg('campaigns.summaryCount', { total: campTests.length });
    campHead.append(h2, campSummary);
    campBlock.append(campHead);

    const orderedSuites = [...suitesMap.entries()].toSorted(
      ([, a], [, b]) =>
        b.filter((t) => t.status === 'failed').length -
        a.filter((t) => t.status === 'failed').length,
    );

    for (const [suiteName, items] of orderedSuites) {
      const suiteKey = `${campaignName} › ${suiteName}`;
      const failed = items.filter((t) => t.status === 'failed').length;
      const skipped = items.filter((t) => t.status === 'skipped').length;
      const passed = items.filter((t) => t.status === 'passed').length;

      const card = document.createElement('details');
      card.className = `suite-card${failed > 0 ? ' has-fail' : ''}`;
      if (failed > 0 || orderedCampaigns.length === 1) card.open = true;

      const head = document.createElement('summary');
      head.className = 'suite-head';
      const name = document.createElement('span');
      name.className = 'suite-name';
      name.textContent = suiteName;

      const right = document.createElement('div');
      right.className = 'suite-right';
      const counts = document.createElement('span');
      counts.className = 'suite-counts';
      if (failed > 0) {
        const bad = document.createElement('span');
        bad.className = 'bad';
        bad.textContent = msg('campaigns.suiteFailed', { count: failed });
        counts.append(bad);
        if (passed > 0) counts.append(` · ${msg('campaigns.suitePassed', { count: passed })}`);
        if (skipped > 0) counts.append(` · ${msg('campaigns.suiteSkipped', { count: skipped })}`);
      } else {
        const good = document.createElement('span');
        good.className = 'good';
        good.textContent = msg('campaigns.suitePassed', { count: passed });
        counts.append(good);
        if (skipped > 0) counts.append(` · ${msg('campaigns.suiteSkipped', { count: skipped })}`);
      }

      const mini = document.createElement('span');
      mini.className = 'suite-mini';
      mini.setAttribute('aria-hidden', 'true');
      for (const [cls, n] of [
        ['passed', passed],
        ['skipped', skipped],
        ['failed', failed],
      ] as const) {
        if (n > 0) {
          const seg = document.createElement('span');
          seg.className = cls;
          seg.style.flexGrow = String(n);
          mini.append(seg);
        }
      }
      right.append(counts, mini, chevron());
      head.append(name, right);

      const body = document.createElement('div');
      body.className = 'suite-body';

      const drawSuitePage = (): void => {
        body.replaceChildren();
        const orderedItems = sortEntries(items);
        const totalPages = Math.max(1, Math.ceil(orderedItems.length / PAGE_SIZE_SUITE));
        const page = Math.min(totalPages, Math.max(1, suitePages.get(suiteKey) ?? 1));
        suitePages.set(suiteKey, page);
        const start = (page - 1) * PAGE_SIZE_SUITE;
        const slice = orderedItems.slice(start, start + PAGE_SIZE_SUITE);
        const rowsWrap = document.createElement('div');
        rowsWrap.className = 'suite-rows';

        for (const t of slice) rowsWrap.append(testRow(t, t.why));
        body.append(rowsWrap);

        const pager = createPager(
          items.length,
          PAGE_SIZE_SUITE,
          page,
          (nextPage) => {
            suitePages.set(suiteKey, nextPage);
            drawSuitePage();
            scrollIntoViewIfAbove(card);
          },
          'tests',
        );
        if (pager) body.append(pager);
      };

      drawSuitePage();
      card.append(head, body);
      campBlock.append(card);
    }
    wrap.append(campBlock);
  }
  return wrap;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const svgEl = <K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
): SVGElementTagNameMap[K] => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};

const utcClock = (ms: number): string => `${new Date(ms).toISOString().slice(11, 19)} UTC`;

interface FlowEvent {
  ms: number;
  kind: 'start' | 'finish';
  test: TestEntry;
}

interface FlowSnapshot {
  queued: TestEntry[];
  running: TestEntry[];
  passed: TestEntry[];
  issues: TestEntry[];
}

const makeStage = (
  titleText: string,
  tone: 'queued' | 'running' | 'passed' | 'failed',
  count: number,
  emptyText: string,
  content: readonly HTMLElement[],
): HTMLElement => {
  const box = document.createElement('section');
  box.className = `pipe-stage is-${tone}`;
  const h3 = document.createElement('h3');
  const nameSpan = document.createElement('span');
  nameSpan.textContent = titleText;
  const countSpan = document.createElement('span');
  countSpan.className = 'pipe-count';
  countSpan.textContent = fmt.number(count);
  h3.append(nameSpan, countSpan);
  if (content.length === 0) {
    const emptyP = document.createElement('p');
    emptyP.className = 'pipe-empty';
    emptyP.textContent = emptyText;
    box.append(h3, emptyP);
  } else {
    box.append(h3, ...content);
  }
  return box;
};

/**
 * Execution flow inspired by figatellultimate's gitflow Overview:
 * a 4-stage live pipeline (Queued → Running → Passed / Failed) with a concurrency sparkline,
 * time scrubber and Replay/Play/Pause controls, followed by a paginated Slowest tests card.
 */
function renderTimelineView(visible: readonly TestEntry[]): {
  node: HTMLElement;
  cleanup: () => void;
} {
  const wrap = document.createElement('div');
  wrap.className = 'alt-view';
  const scope = renderFilterScope(visible, false);
  if (scope) wrap.append(scope);

  const cleanups: (() => void)[] = [];
  const timed = visible
    .filter((t) => t.startedMs !== null)
    .toSorted((a, b) => (a.startedMs ?? 0) - (b.startedMs ?? 0));
  const untimed = visible.filter((t) => t.startedMs === null);

  if (timed.length > 0) {
    const tip = document.createElement('div');
    tip.className = 'pipe-tip';
    tip.hidden = true;
    document.body.append(tip);
    const hideTip = (): void => {
      tip.hidden = true;
    };
    const showTip = (event: PointerEvent, text: string): void => {
      if (event.pointerType !== 'mouse' || !withMouse.matches) return;
      tip.textContent = text;
      tip.hidden = false;
      const x = Math.min(window.innerWidth - tip.offsetWidth - 12, event.clientX + 12);
      const y = Math.max(12, event.clientY - tip.offsetHeight - 12);
      tip.style.left = `${String(Math.max(12, x))}px`;
      tip.style.top = `${String(y)}px`;
    };
    cleanups.push(() => {
      tip.remove();
    });

    // 1. Tests over time, on a real UTC axis. A row only holds tests that did not overlap: the
    //    manifest does not say which worker ran a test, so a row never carries a worker's name.
    const firstMs = Math.min(...timed.map((t) => t.startedMs ?? 0));
    const lastMs = Math.max(
      ...timed.map((t) =>
        t.finishedMs !== null && t.finishedMs >= (t.startedMs ?? 0)
          ? t.finishedMs
          : (t.startedMs ?? 0),
      ),
    );
    const spanMs = Math.max(1, lastMs - firstMs);

    const laneEnds: number[] = [];
    const lanes: TestEntry[][] = [];
    for (const t of timed) {
      const start = t.startedMs ?? firstMs;
      const end = t.finishedMs !== null && t.finishedMs >= start ? t.finishedMs : start;
      let chosen = -1;
      for (let i = 0; i < laneEnds.length; i += 1) {
        if ((laneEnds[i] ?? 0) <= start + 2) {
          chosen = i;
          break;
        }
      }
      if (chosen < 0) {
        chosen = lanes.length;
        lanes.push([]);
        laneEnds.push(end);
      } else {
        laneEnds[chosen] = end;
      }
      lanes[chosen]?.push(t);
    }

    const wtCard = document.createElement('section');
    wtCard.className = 'wt-card';
    const onAxis = openedPlace(wtCard, (place) => {
      wtCard.append(place);
    });
    const wtHead = document.createElement('div');
    wtHead.className = 'card-title-row';
    const wth2 = document.createElement('h2');
    wth2.textContent = msg('timeline.axis.title');
    const wtSub = document.createElement('span');
    wtSub.className = 'card-sub';
    const axisBase = msg('timeline.axis.sub');
    wtSub.textContent =
      untimed.length > 0 ? `${axisBase} ${untimedNote(untimed, 'axis')}` : axisBase;
    wtHead.append(wth2, wtSub);

    const lanesEl = document.createElement('div');
    lanesEl.className = 'wt-lanes';
    lanesEl.dir = 'ltr';
    for (const laneTests of lanes) {
      const laneRow = document.createElement('div');
      laneRow.className = 'wt-lane';
      const track = document.createElement('div');
      track.className = 'wt-track';

      for (const t of laneTests) {
        const start = t.startedMs ?? firstMs;
        const end = t.finishedMs !== null && t.finishedMs >= start ? t.finishedMs : start;
        const leftPct = Math.max(0, Math.min(99, ((start - firstMs) / spanMs) * 100));
        const widthPct = Math.max(0.7, Math.min(100 - leftPct, ((end - start) / spanMs) * 100));
        const seg = document.createElement('a');
        seg.className = `wt-seg is-${accentOf(t)}`;
        seg.href = `#${t.id}`;
        seg.dataset['opens'] = t.id;
        seg.style.left = `${leftPct.toFixed(2)}%`;
        seg.style.width = `${widthPct.toFixed(2)}%`;
        const durText = t.tookText || msg('common.unknown');
        seg.setAttribute(
          'aria-label',
          msg('timeline.axis.ariaLabel', {
            name: t.name,
            status: statusLabelOf(t),
            duration: durText,
          }),
        );
        const tipLabel = `${t.name} · ${statusLabelOf(t)} · ${durText}`;
        seg.addEventListener('pointermove', (event) => {
          showTip(event, tipLabel);
        });
        seg.addEventListener('pointerleave', hideTip);
        seg.addEventListener('click', (event) => {
          event.preventDefault();
          hideTip();
          onAxis.toggle(t, seg);
        });
        track.append(seg);
      }

      laneRow.append(track);
      lanesEl.append(laneRow);
    }

    const axis = document.createElement('div');
    axis.className = 'wt-axis';
    axis.dir = 'ltr';
    for (const frac of [0, 0.25, 0.5, 0.75, 1]) {
      const tick = document.createElement('span');
      const ms = firstMs + spanMs * frac;
      tick.textContent = frac === 1 ? utcClock(ms) : new Date(ms).toISOString().slice(11, 19);
      axis.append(tick);
    }

    const presentAccents = new Set(timed.map(accentOf));
    const legend = document.createElement('div');
    legend.className = 'wt-legend';
    for (const [key, label] of [
      ['passed', msg('common.passed')],
      ['failed', msg('common.failed')],
      ['flaky', msg('common.flaky')],
      ['warning', msg('common.warning')],
      ['crash', msg('common.browserCrash')],
      ['skipped', msg('common.skipped')],
    ] as const) {
      if (!presentAccents.has(key)) continue;
      const item = document.createElement('span');
      item.className = 'wt-legend-item';
      const dot = document.createElement('span');
      dot.className = `wt-dot is-${key}`;
      item.append(dot, label);
      legend.append(item);
    }

    wtCard.append(wtHead, lanesEl, axis, legend);
    wrap.append(wtCard);

    const card = document.createElement('section');
    card.className = 'flow-card';
    const inFlow = openedPlace(card, (place) => {
      card.append(place);
    });

    // 2. Run flow playback (figatellultimate-inspired, one event at a time, slow enough to read).
    const events: FlowEvent[] = [];
    for (const t of timed) {
      const start = t.startedMs ?? 0;
      const finish = t.finishedMs !== null && t.finishedMs >= start ? t.finishedMs : start;
      events.push({ ms: start, kind: 'start', test: t });
      events.push({ ms: finish, kind: 'finish', test: t });
    }
    events.sort(
      (a, b) =>
        a.ms - b.ms ||
        (a.kind === b.kind ? 0 : a.kind === 'finish' ? -1 : 1) ||
        fmt.compare(a.test.name, b.test.name),
    );
    const last = events.length - 1;

    // Precompute every moment's stage membership deterministically.
    const snapshots: FlowSnapshot[] = [];
    const queuedSet = new Set<TestEntry>(timed);
    const runningSet = new Set<TestEntry>();
    const passedSet = new Set<TestEntry>();
    const issuesSet = new Set<TestEntry>();
    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      if (!ev) continue;
      if (ev.kind === 'start') {
        queuedSet.delete(ev.test);
        runningSet.add(ev.test);
      } else {
        runningSet.delete(ev.test);
        queuedSet.delete(ev.test);
        if (ev.test.status === 'passed') passedSet.add(ev.test);
        else issuesSet.add(ev.test);
      }
      const isLast = i === last;
      snapshots.push({
        queued: isLast ? [...queuedSet] : [...queuedSet, ...untimed],
        running: [...runningSet],
        passed: [...passedSet],
        issues: isLast ? [...issuesSet, ...untimed] : [...issuesSet],
      });
    }

    const activeCounts = snapshots.map((s) => s.running.length);
    const peak = Math.max(1, ...activeCounts);
    const hasSkipped = visible.some((t) => t.status === 'skipped');
    const issueStageTitle = hasSkipped
      ? msg('timeline.flow.stage.failedAndSkipped')
      : msg('timeline.flow.stage.failed');

    let seen = new Set<string>();
    let currentVisible = new Set<string>();
    const opened = new Set<string>();
    const initialIssues = snapshots[last]?.issues ?? [];
    if (initialIssues.length > 0 && initialIssues.length <= 6) opened.add('issues');

    const stages = document.createElement('div');
    stages.className = 'pipe';
    const range = document.createElement('input');
    range.type = 'range';
    range.className = 'pipe-range';
    range.min = '0';
    range.max = String(spanMs);
    range.step = 'any';
    range.id = 'run-moment';

    const date = document.createElement('p');
    date.className = 'pipe-date';
    date.setAttribute('aria-live', 'polite');

    const previous = document.createElement('button');
    previous.type = 'button';
    previous.textContent = msg('timeline.flow.previous');
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'pipe-play';
    play.textContent = msg('timeline.flow.replay');
    const next = document.createElement('button');
    next.type = 'button';
    next.textContent = msg('timeline.flow.next');

    // The curve, its cursor and the slider share one scale: milliseconds since the first test.
    const atMs = (index: number): number => (events[index]?.ms ?? firstMs) - firstMs;
    let current = last;
    const width = spanMs;
    const area = svgEl('svg', {
      class: 'pipe-area',
      viewBox: `0 0 ${String(width)} 100`,
      preserveAspectRatio: 'none',
    });
    area.setAttribute('aria-hidden', 'true');
    const pathD = `M0 100${activeCounts
      .map((count, idx) => `H${String(atMs(idx))}V${String(100 - (count / peak) * 92)}`)
      .join('')}H${String(width)}V100Z`;
    area.append(svgEl('path', { class: 'pipe-fill', d: pathD }));
    const cursor = svgEl('line', {
      class: 'pipe-cursor',
      x1: String(width),
      y1: '0',
      x2: String(width),
      y2: '100',
    });
    area.append(cursor);

    const makeMarks = (items: readonly TestEntry[], stageKey: string): HTMLElement => {
      const row = document.createElement('span');
      row.className = 'pipe-marks';
      row.setAttribute('aria-hidden', 'true');
      for (const t of items) {
        const key = `${stageKey}:${t.id}`;
        currentVisible.add(key);
        const cls =
          stageKey === 'queued'
            ? 'is-queued'
            : stageKey === 'running'
              ? 'is-running'
              : `is-${accentOf(t)}`;
        const mark = document.createElement('span');
        mark.className = `pipe-mark ${cls}${seen.size > 0 && !seen.has(key) ? ' is-new' : ''}`;
        const label = `${t.name} · ${t.campaign}${t.tookText ? ` · ${t.tookText}` : ''}`;
        mark.addEventListener('pointermove', (event) => {
          showTip(event, label);
        });
        mark.addEventListener('pointerleave', hideTip);
        row.append(mark);
      }
      return row;
    };

    const makeList = (items: readonly TestEntry[]): HTMLElement => {
      const ul = document.createElement('ul');
      ul.className = 'pipe-list';
      for (const t of items) {
        const li = document.createElement('li');
        const link = document.createElement('a');
        link.href = `#${t.id}`;
        link.dataset['opens'] = t.id;
        if (t.status === 'failed') link.className = 'is-failed';
        link.addEventListener('click', (event) => {
          event.preventDefault();
          hideTip();
          stop();
          inFlow.toggle(t, link);
        });
        const nameSpan = document.createElement('span');
        nameSpan.className = 'pipe-item-name';
        nameSpan.append(...nameNodes(t));
        const metaSpan = document.createElement('span');
        metaSpan.className = 'pipe-item-meta';
        metaSpan.textContent = t.tookText || statusLabelOf(t);
        link.append(nameSpan, metaSpan);
        li.append(link);
        ul.append(li);
      }
      return ul;
    };

    const makeGroup = (
      key: string,
      label: string,
      items: readonly TestEntry[],
      stageKey: string,
    ): HTMLElement => {
      const box = document.createElement('details');
      box.className = 'pipe-group';
      box.open = opened.has(key);
      box.addEventListener('toggle', () => {
        if (box.open) opened.add(key);
        else opened.delete(key);
      });
      const sum = document.createElement('summary');
      const lab = document.createElement('span');
      lab.className = 'pipe-label';
      lab.textContent = label;
      sum.append(lab, makeMarks(items, stageKey));
      box.append(sum, makeList(items));
      return box;
    };

    let timer = 0;
    const stop = (): void => {
      if (timer !== 0) {
        window.clearInterval(timer);
        timer = 0;
      }
      play.textContent = current >= last ? msg('timeline.flow.replay') : msg('timeline.flow.play');
    };
    cleanups.push(stop);

    const draw = (at: number): void => {
      const snap = snapshots[at];
      const ev = events[at];
      if (!snap || !ev) return;
      const isEnd = at >= last;

      currentVisible = new Set<string>();
      stages.replaceChildren();

      // 1. Queued
      const queuedContent =
        snap.queued.length === 0
          ? []
          : [
              makeGroup(
                'queued',
                msg('timeline.flow.stage.waiting', { count: snap.queued.length }),
                snap.queued,
                'queued',
              ),
            ];

      // 2. Running — directly lists active tests so playback shows parallel workers live
      const runningContent: HTMLElement[] = [];
      if (snap.running.length > 0) {
        const activeList = document.createElement('div');
        activeList.className = 'pipe-running-list';
        for (const t of snap.running) {
          currentVisible.add(`running:${t.id}`);
          const a = document.createElement('a');
          a.className = 'pipe-running-item';
          a.href = `#${t.id}`;
          a.dataset['opens'] = t.id;
          a.addEventListener('click', (event) => {
            event.preventDefault();
            hideTip();
            stop();
            inFlow.toggle(t, a);
          });
          const strong = document.createElement('strong');
          strong.append(...nameNodes(t));
          const sub = document.createElement('span');
          sub.textContent = `${t.campaign} › ${t.suite}`;
          a.append(strong, sub);
          activeList.append(a);
        }
        runningContent.push(activeList);
      }

      // 3. Passed — grouped by campaign (matches Ocarina's real campaigns)
      const passedByCampaign = new Map<string, TestEntry[]>();
      for (const t of snap.passed) {
        const arr = passedByCampaign.get(t.campaign) ?? [];
        arr.push(t);
        passedByCampaign.set(t.campaign, arr);
      }
      const passedContent = [...passedByCampaign.entries()].map(([campName, items]) =>
        makeGroup(`passed:${campName}`, `${campName} (${String(items.length)})`, items, 'passed'),
      );

      // 4. Failed (& skipped)
      const issuesContent =
        snap.issues.length === 0
          ? []
          : [
              makeGroup(
                'issues',
                `${issueStageTitle} (${String(snap.issues.length)})`,
                snap.issues,
                'issues',
              ),
            ];

      stages.append(
        makeStage(
          msg('timeline.flow.stage.queued'),
          'queued',
          snap.queued.length,
          msg('timeline.flow.stage.queuedEmpty'),
          queuedContent,
        ),
        makeStage(
          msg('timeline.flow.stage.running'),
          'running',
          snap.running.length,
          msg('timeline.flow.stage.runningEmpty'),
          runningContent,
        ),
        makeStage(
          msg('timeline.flow.stage.passed'),
          'passed',
          snap.passed.length,
          msg('timeline.flow.stage.passedEmpty'),
          passedContent,
        ),
        makeStage(
          issueStageTitle,
          'failed',
          snap.issues.length,
          hasSkipped
            ? msg('timeline.flow.stage.failedAndSkippedEmpty')
            : msg('timeline.flow.stage.failedEmpty'),
          issuesContent,
        ),
      );

      inFlow.mark();
      seen = currentVisible;
      current = at;
      range.value = String(atMs(at));
      cursor.setAttribute('x1', String(atMs(at)));
      cursor.setAttribute('x2', String(atMs(at)));

      date.replaceChildren();
      const leadStrong = document.createElement('strong');
      if (isEnd) {
        leadStrong.textContent = msg('timeline.flow.endOfRun', { time: utcClock(ev.ms) });
        const doneCount = snap.passed.length + snap.issues.length;
        const summaryNote =
          untimed.length > 0
            ? msg('timeline.flow.endSummaryUntimed', {
                started: timed.length,
                neverStarted: untimed.length,
              })
            : msg('timeline.flow.endSummaryFinished', {
                done: doneCount,
                total: visible.length,
              });
        date.append(leadStrong, summaryNote);
      } else {
        leadStrong.textContent = utcClock(ev.ms);
        const verb =
          ev.kind === 'start'
            ? msg('timeline.flow.verb.started')
            : ev.test.status === 'failed'
              ? msg('timeline.flow.verb.failed')
              : ev.test.status === 'skipped'
                ? msg('timeline.flow.verb.skipped')
                : msg('timeline.flow.verb.passed');
        date.append(leadStrong, ` · ${verb}: ${ev.test.name} (${ev.test.campaign})`);
      }

      range.setAttribute(
        'aria-valuetext',
        msg('timeline.flow.valueText', {
          date: date.textContent ?? '',
          running: snap.running.length,
        }),
      );
      previous.setAttribute('aria-disabled', String(at <= 0));
      next.setAttribute('aria-disabled', String(at >= last));
      if (timer === 0) {
        play.textContent = isEnd ? msg('timeline.flow.replay') : msg('timeline.flow.play');
      }
    };

    const step = (delta: number): void => {
      const target = current + delta;
      if (target < 0 || target > last) return;
      stop();
      date.setAttribute('aria-live', 'polite');
      draw(target);
    };

    previous.addEventListener('click', () => {
      step(-1);
    });
    next.addEventListener('click', () => {
      step(1);
    });
    play.addEventListener('click', () => {
      if (timer !== 0) {
        stop();
        return;
      }
      date.setAttribute('aria-live', 'off');
      let at = current;
      if (at >= last) {
        at = 0;
        draw(at);
      }
      play.textContent = msg('timeline.flow.pause');
      timer = window.setInterval(() => {
        at += 1;
        draw(at);
        if (at >= last) stop();
      }, PLAY_INTERVAL_MS);
    });
    range.addEventListener('input', () => {
      date.setAttribute('aria-live', 'off');
      stop();
      const wanted = Number(range.value);
      let at = 0;
      while (at < last && atMs(at + 1) <= wanted) at += 1;
      draw(at);
    });
    // One key press moves by one event: a millisecond would not be seen.
    range.addEventListener('keydown', (event) => {
      const delta = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
      if (delta === undefined) return;
      event.preventDefault();
      step(delta);
    });

    const head = document.createElement('div');
    head.className = 'flow-head';
    const headText = document.createElement('div');
    headText.className = 'flow-head-text';
    const h2 = document.createElement('h2');
    h2.textContent = msg('timeline.flow.title');
    const note = document.createElement('p');
    note.className = 'card-sub';
    note.textContent = msg('timeline.flow.sub');
    headText.append(h2, note);
    head.append(headText);
    if (last > 0) {
      const ctls = document.createElement('div');
      ctls.className = 'pipe-controls';
      ctls.append(previous, play, next);
      head.append(ctls);
    }

    const timeBox = document.createElement('div');
    timeBox.className = 'pipe-time';
    const cap = document.createElement('p');
    cap.className = 'pipe-time-cap';
    cap.textContent = msg('timeline.flow.runningAtOnce', {
      peak,
      hasWorkers: runWorkers !== null ? 'yes' : 'no',
      workers: runWorkers ?? 0,
    });
    const scrubBox = document.createElement('div');
    scrubBox.dir = 'ltr';
    const bounds = document.createElement('div');
    bounds.className = 'pipe-bounds';
    const firstEv = events[0];
    const lastEv = events[last];
    const startBound = document.createElement('span');
    startBound.textContent = firstEv ? utcClock(firstEv.ms) : '';
    const endBound = document.createElement('span');
    endBound.textContent = lastEv ? utcClock(lastEv.ms) : '';
    const rangeLabel = document.createElement('label');
    rangeLabel.className = 'field-label';
    rangeLabel.htmlFor = range.id;
    rangeLabel.textContent = msg('timeline.flow.runMoment');
    bounds.append(startBound, rangeLabel, endBound);
    scrubBox.append(area, range, bounds);
    timeBox.append(cap, scrubBox);

    const frame = document.createElement('div');
    frame.className = 'pipe-frame';
    frame.append(stages);

    if (typeof ResizeObserver !== 'undefined') {
      let height = 0;
      let anim: Animation | undefined;
      const ro = new ResizeObserver(() => {
        const nextHeight = stages.offsetHeight;
        if (nextHeight === height) return;
        const from = anim?.playState === 'running' ? frame.offsetHeight : height;
        anim?.cancel();
        height = nextHeight;
        if (!from || !height || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        anim = frame.animate(
          [
            { height: `${String(from)}px`, overflow: 'clip' },
            { height: `${String(height)}px`, overflow: 'clip' },
          ],
          { duration: 280, easing: 'ease-out' },
        );
      });
      ro.observe(stages);
      cleanups.push(() => {
        ro.disconnect();
      });
    }

    card.append(head, date, ...(last > 0 ? [timeBox] : []), frame);
    draw(last);
    wrap.append(card);
  }

  // Slowest tests: top N by default, expandable to all matching tests (including untimed/skipped).
  if (visible.length > 0) {
    const withDuration = visible
      .filter((t) => t.duration !== null)
      .toSorted((a, b) => (b.duration ?? 0) - (a.duration ?? 0));
    const withoutDuration = visible
      .filter((t) => t.duration === null)
      .toSorted((a, b) => fmt.compare(a.name, b.name));
    const ordered = [...withDuration, ...withoutDuration];
    const maxDur = Math.max(0.1, withDuration[0]?.duration ?? 0.1);
    const previewCount =
      withDuration.length > 0
        ? Math.min(TOP_SLOW, withDuration.length)
        : Math.min(TOP_SLOW, ordered.length);
    const canExpand = ordered.length > TOP_SLOW;

    const slowCard = document.createElement('section');
    slowCard.className = 'slow-card';

    const slowHead = document.createElement('div');
    slowHead.className = 'slow-head';
    const slowHeadText = document.createElement('div');
    slowHeadText.className = 'slow-head-text';
    const sh2 = document.createElement('h2');
    sh2.textContent = msg('timeline.slow.title');
    const slowSub = document.createElement('p');
    slowSub.className = 'card-sub';
    slowHeadText.append(sh2, slowSub);
    slowHead.append(slowHeadText);

    const listWrap = document.createElement('div');
    listWrap.className = 'tl-list';

    const drawSlow = (): void => {
      listWrap.replaceChildren();
      one('[data-pager]', slowCard)?.remove();
      for (const old of all('[data-slow-toggle]', slowCard)) old.remove();

      const untimedSuffix =
        withoutDuration.length > 0 ? ` · ${untimedNote(withoutDuration, 'duration')}` : '';
      if (withDuration.length === 0) {
        slowSub.textContent = msg('timeline.slow.noDuration', { count: ordered.length });
      } else if (!canExpand) {
        slowSub.textContent = `${msg('timeline.slow.countLongest', { count: ordered.length })}${untimedSuffix}`;
      } else if (!state.slowAll) {
        slowSub.textContent = `${msg('timeline.slow.topOf', { top: previewCount, total: ordered.length })}${untimedSuffix}`;
      } else {
        slowSub.textContent = `${msg('timeline.slow.allOf', { total: ordered.length })}${untimedSuffix}`;
      }

      if (canExpand && state.slowAll) {
        const collapseBtn = document.createElement('button');
        collapseBtn.type = 'button';
        collapseBtn.className = 'slow-toggle';
        collapseBtn.dataset['slowToggle'] = '';
        collapseBtn.textContent = msg('timeline.slow.showTop', { count: previewCount });
        collapseBtn.addEventListener('click', () => {
          state.slowAll = false;
          state.slowPage = 1;
          drawSlow();
          writeAddress(false);
        });
        slowHead.append(collapseBtn);
      }

      let slice: TestEntry[];
      let page = 1;
      if (canExpand && !state.slowAll) {
        slice = ordered.slice(0, previewCount);
      } else {
        const totalPages = Math.max(1, Math.ceil(ordered.length / PAGE_SIZE_SLOW));
        page = Math.min(totalPages, Math.max(1, state.slowPage));
        state.slowPage = page;
        const start = (page - 1) * PAGE_SIZE_SLOW;
        slice = ordered.slice(start, start + PAGE_SIZE_SLOW);
      }

      for (const t of slice) {
        const untimedRow = t.duration === null;
        const row = document.createElement('details');
        row.className = `tl-row is-${accentOf(t)}${untimedRow ? ' is-untimed' : ''}`;
        const head = document.createElement('summary');
        const top = document.createElement('div');
        top.className = 'tl-top';
        const name = document.createElement('span');
        name.className = 'tl-name';
        name.append(...nameNodes(t));
        const dur = document.createElement('span');
        dur.className = untimedRow ? 'tl-dur is-muted' : 'tl-dur';
        dur.textContent = untimedRow
          ? t.status === 'skipped'
            ? msg('common.skipped')
            : msg('timeline.slow.noDurationLabel')
          : t.tookText || msg('common.unknown');
        const right = document.createElement('div');
        right.className = 'row-right';
        right.append(dur, chevron());
        top.append(name, right);

        const meta = document.createElement('span');
        meta.className = 'tl-meta';
        meta.textContent =
          untimedRow && t.status === 'skipped'
            ? msg('timeline.slow.didNotRun', { where: `${t.campaign} › ${t.suite}` })
            : `${statusLabelOf(t)} · ${t.campaign} › ${t.suite}`;

        head.append(top, meta);
        if (!untimedRow) {
          const track = document.createElement('div');
          track.className = 'tl-track';
          const barEl = document.createElement('div');
          barEl.className = 'tl-bar';
          const pct = Math.max(2, Math.round(((t.duration ?? 0) / maxDur) * 100));
          barEl.style.insetInlineStart = '0';
          barEl.style.width = `${String(pct)}%`;
          track.append(barEl);
          head.append(track);
        }
        row.append(head);
        opensInPlace(row, t);
        listWrap.append(row);
      }

      if (canExpand && !state.slowAll) {
        const expandBtn = document.createElement('button');
        expandBtn.type = 'button';
        expandBtn.className = 'slow-toggle';
        expandBtn.dataset['slowToggle'] = '';
        expandBtn.textContent = msg('timeline.slow.showAll', { count: ordered.length });
        expandBtn.addEventListener('click', () => {
          state.slowAll = true;
          state.slowPage = 1;
          drawSlow();
          writeAddress(false);
        });
        slowCard.append(expandBtn);
      } else {
        const pager = createPager(
          ordered.length,
          PAGE_SIZE_SLOW,
          page,
          (nextPage) => {
            state.slowPage = nextPage;
            drawSlow();
            scrollIntoViewIfAbove(slowCard);
          },
          'tests',
        );
        if (pager) slowCard.append(pager);
      }
    };

    slowCard.append(slowHead, listWrap);
    drawSlow();
    wrap.append(slowCard);
  }

  return {
    node: wrap,
    cleanup: () => {
      for (const fn of cleanups) fn();
    },
  };
}

const fmtSec = (s: number): string => fmt.duration(s, msg('common.unknown'));

/** Pure-SVG Graphs view grounded strictly in Ocarina's manifest fields. */
function renderGraphsView(visible: readonly TestEntry[]): HTMLElement {
  const outer = document.createElement('div');
  outer.className = 'alt-view';
  const scope = renderFilterScope(visible, true);
  if (scope) outer.append(scope);

  const grid = document.createElement('div');
  grid.className = 'graphs-grid';
  const withoutDuration = visible.filter((t) => t.duration === null);

  const total = visible.length;
  const passed = visible.filter((t) => t.status === 'passed').length;
  const failed = visible.filter((t) => t.status === 'failed').length;
  const skipped = visible.filter((t) => t.status === 'skipped').length;
  const flaky = visible.filter((t) => t.views.includes('flaky')).length;
  const crashed = visible.filter((t) => t.views.includes('crashed')).length;
  const warned = visible.filter((t) => t.views.includes('warned')).length;

  // 1. Pass rate donut + status breakdown
  {
    const card = document.createElement('section');
    card.className = 'graph-card';
    const h2 = document.createElement('h2');
    h2.textContent = msg('graphs.status.title');

    const wrap = document.createElement('div');
    wrap.className = 'graph-donut-wrap';
    const r = 56;
    const circ = 2 * Math.PI * r;
    const svg = svgEl('svg', { class: 'donut-svg', viewBox: '0 0 148 148', role: 'img' });
    svg.setAttribute('aria-label', msg('verdict.meter.barLabel', { passed, failed, skipped }));
    svg.append(svgEl('circle', { class: 'donut-track', cx: '74', cy: '74', r: String(r) }));

    let offset = 0;
    for (const [cls, n] of [
      ['is-passed', passed],
      ['is-skipped', skipped],
      ['is-failed', failed],
    ] as const) {
      if (n <= 0 || total === 0) continue;
      const len = (n / total) * circ;
      svg.append(
        svgEl('circle', {
          class: `donut-seg ${cls}`,
          cx: '74',
          cy: '74',
          r: String(r),
          'stroke-dasharray': `${len.toFixed(2)} ${circ.toFixed(2)}`,
          'stroke-dashoffset': (-offset).toFixed(2),
          transform: 'rotate(-90 74 74)',
        }),
      );
      offset += len;
    }

    const pct = total === 0 ? 0 : (passed / total) * 100;
    const pctText = svgEl('text', {
      class: 'donut-pct',
      x: '74',
      y: '72',
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
    });
    pctText.textContent = fmt.percent(
      total === 0 ? 0 : passed / total,
      pct === 100 || pct === 0 ? 0 : 1,
    );
    const subText = svgEl('text', {
      class: 'donut-sub',
      x: '74',
      y: '95',
      'text-anchor': 'middle',
    });
    subText.textContent = msg('graphs.status.ofTotal', { total });
    svg.append(pctText, subText);

    const legend = document.createElement('div');
    legend.className = 'graph-legend';
    for (const [cls, label, count] of [
      ['is-passed', msg('common.passed'), passed],
      ['is-failed', msg('common.failed'), failed],
      ['is-skipped', msg('common.skipped'), skipped],
      ['is-flaky', msg('graphs.status.legendFlaky'), flaky],
      ['is-crash', msg('graphs.status.legendCrash'), crashed],
      ['is-warning', msg('graphs.status.legendWarned'), warned],
    ] as const) {
      if (count === 0 && cls !== 'is-passed' && cls !== 'is-failed') continue;
      const row = document.createElement('div');
      row.className = 'graph-legend-row';
      const key = document.createElement('span');
      key.className = 'graph-legend-key';
      const dot = document.createElement('span');
      dot.className = `wt-dot ${cls}`;
      key.append(dot, label);
      const val = document.createElement('span');
      val.className = 'graph-legend-val';
      val.textContent = fmt.number(count);
      row.append(key, val);
      legend.append(row);
    }

    wrap.append(svg, legend);
    card.append(h2, wrap);
    grid.append(card);
  }

  // 2. Results by campaign
  {
    const card = document.createElement('section');
    card.className = 'graph-card';
    const h2 = document.createElement('h2');
    h2.textContent = msg('graphs.campaign.title');

    const byCamp = new Map<
      string,
      { passed: number; failed: number; skipped: number; total: number }
    >();
    for (const t of visible) {
      const cur = byCamp.get(t.campaign) ?? { passed: 0, failed: 0, skipped: 0, total: 0 };
      cur.total += 1;
      if (t.status === 'failed') cur.failed += 1;
      else if (t.status === 'skipped') cur.skipped += 1;
      else cur.passed += 1;
      byCamp.set(t.campaign, cur);
    }
    const ordered = [...byCamp.entries()].toSorted(
      ([, a], [, b]) => b.failed - a.failed || b.total - a.total,
    );

    const list = document.createElement('div');
    list.className = 'hbar-list';
    for (const [name, c] of ordered) {
      const item = document.createElement('div');
      item.className = 'hbar-item';
      const top = document.createElement('div');
      top.className = 'hbar-top';
      const nm = document.createElement('span');
      nm.className = 'hbar-name';
      nm.textContent = name;
      const val = document.createElement('span');
      val.className = 'hbar-val';
      const parts: string[] = [];
      if (c.failed > 0) parts.push(msg('campaigns.suiteFailed', { count: c.failed }));
      if (c.passed > 0) parts.push(msg('campaigns.suitePassed', { count: c.passed }));
      if (c.skipped > 0) parts.push(msg('campaigns.suiteSkipped', { count: c.skipped }));
      val.textContent = parts.join(' · ');
      top.append(nm, val);

      const track = document.createElement('div');
      track.className = 'hbar-track';
      for (const [cls, n] of [
        ['is-passed', c.passed],
        ['is-skipped', c.skipped],
        ['is-failed', c.failed],
      ] as const) {
        if (n <= 0) continue;
        const seg = document.createElement('span');
        seg.className = `hbar-seg ${cls}`;
        seg.style.flexGrow = String(n);
        track.append(seg);
      }
      item.append(top, track);
      list.append(item);
    }

    card.append(h2, list);
    grid.append(card);
  }

  // 3. Duration distribution
  {
    const durations = visible
      .map((t) => t.duration)
      .filter((d): d is number => d !== null)
      .toSorted((a, b) => a - b);
    const card = document.createElement('section');
    card.className = 'graph-card';
    const head = document.createElement('div');
    head.className = 'card-title-row';
    const h2 = document.createElement('h2');
    h2.textContent = msg('graphs.duration.title');
    head.append(h2);

    if (durations.length === 0) {
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent =
        withoutDuration.length > 0 && withoutDuration.every((t) => t.status === 'skipped')
          ? msg('graphs.duration.noneSkipped')
          : msg('graphs.duration.none');
      card.append(head, p);
    } else {
      const median = durations[Math.floor(durations.length / 2)] ?? 0;
      const maxDur = durations.at(-1) ?? 0;
      const sub = document.createElement('span');
      sub.className = 'card-sub';
      const extra =
        withoutDuration.length > 0 ? ` · ${untimedNote(withoutDuration, 'duration')}` : '';
      sub.textContent = `${msg('graphs.duration.stats', {
        median: fmtSec(median),
        max: fmtSec(maxDur),
      })}${extra}`;
      head.append(sub);

      const buckets: { label: string; min: number; max: number; count: number }[] = [
        { label: `< ${fmt.seconds(2)}`, min: 0, max: 2, count: 0 },
        { label: `${fmt.number(2)}–${fmt.seconds(5)}`, min: 2, max: 5, count: 0 },
        { label: `${fmt.number(5)}–${fmt.seconds(15)}`, min: 5, max: 15, count: 0 },
        { label: `${fmt.number(15)}–${fmt.seconds(30)}`, min: 15, max: 30, count: 0 },
        { label: `> ${fmt.seconds(30)}`, min: 30, max: Infinity, count: 0 },
      ];
      for (const d of durations) {
        const b = buckets.find((x) => d >= x.min && d < x.max) ?? buckets.at(-1);
        if (b) b.count += 1;
      }
      // Trim trailing empty buckets above max duration for clarity.
      while (buckets.length > 2 && buckets.at(-1)?.count === 0) buckets.pop();
      const maxCount = Math.max(1, ...buckets.map((b) => b.count));

      const hist = document.createElement('div');
      hist.className = 'hist-grid';
      for (const b of buckets) {
        const col = document.createElement('div');
        col.className = 'hist-col';
        const cnt = document.createElement('span');
        cnt.className = 'hist-count';
        cnt.textContent = fmt.number(b.count);
        const barWrap = document.createElement('div');
        barWrap.className = 'hist-bar-wrap';
        if (b.count > 0) {
          const bar = document.createElement('div');
          bar.className = 'hist-bar';
          bar.style.height = `${String(Math.max(8, Math.round((b.count / maxCount) * 100)))}%`;
          barWrap.append(bar);
        }
        const lab = document.createElement('span');
        lab.className = 'hist-label';
        lab.textContent = b.label;
        col.append(cnt, barWrap, lab);
        hist.append(col);
      }
      card.append(head, hist);
    }
    grid.append(card);
  }

  // 4. Run trend (when history has ≥2 runs) OR Total time by campaign
  {
    const historyRows = all<HTMLTableRowElement>('#history tbody tr');
    const card = document.createElement('section');
    card.className = 'graph-card';
    const head = document.createElement('div');
    head.className = 'card-title-row';
    const h2 = document.createElement('h2');
    head.append(h2);

    if (historyRows.length >= 2) {
      h2.textContent = msg('graphs.trend.title');
      const parsed = historyRows
        .map((tr) => {
          const label = one('th a', tr)?.textContent?.trim().slice(5, 16) ?? '';
          const tds = all<HTMLElement>('td', tr);
          const f = Number(tds[2]?.dataset['n'] ?? tds[2]?.textContent?.trim() ?? '0') || 0;
          const p = Number(tds[3]?.dataset['n'] ?? tds[3]?.textContent?.trim() ?? '0') || 0;
          const s = Number(tds[4]?.dataset['n'] ?? tds[4]?.textContent?.trim() ?? '0') || 0;
          return { label, f, p, s, total: f + p + s };
        })
        .toReversed()
        .slice(-10);
      const sub = document.createElement('span');
      sub.className = 'card-sub';
      sub.textContent =
        activeFilterCriteria() !== ''
          ? msg('graphs.trend.subNotFiltered', { count: parsed.length })
          : msg('graphs.trend.sub', { count: parsed.length });
      head.append(sub);
      const maxTotal = Math.max(1, ...parsed.map((r) => r.total));
      const hist = document.createElement('div');
      hist.className = 'hist-grid';
      for (const r of parsed) {
        const col = document.createElement('div');
        col.className = 'hist-col';
        const cnt = document.createElement('span');
        cnt.className = 'hist-count';
        cnt.textContent = r.f > 0 ? `${fmt.number(r.f)}✕` : `${fmt.number(r.p)}✓`;
        const barWrap = document.createElement('div');
        barWrap.className = 'hist-bar-wrap';
        const stack = document.createElement('div');
        stack.className = 'hist-stack';
        stack.style.height = `${String(Math.max(12, Math.round((r.total / maxTotal) * 100)))}%`;
        for (const [cls, n] of [
          ['is-passed', r.p],
          ['is-skipped', r.s],
          ['is-failed', r.f],
        ] as const) {
          if (n <= 0) continue;
          const seg = document.createElement('span');
          seg.className = cls;
          seg.style.flexGrow = String(n);
          stack.append(seg);
        }
        barWrap.append(stack);
        const lab = document.createElement('span');
        lab.className = 'hist-label';
        lab.textContent = r.label;
        col.append(cnt, barWrap, lab);
        hist.append(col);
      }
      card.append(head, hist);
    } else {
      h2.textContent = msg('graphs.timeByCampaign.title');
      if (withoutDuration.length > 0) {
        const sub = document.createElement('span');
        sub.className = 'card-sub';
        sub.textContent = untimedNote(withoutDuration, 'duration');
        head.append(sub);
      }
      const byCampDur = new Map<string, number>();
      for (const t of visible) {
        if (t.duration === null) continue;
        byCampDur.set(t.campaign, (byCampDur.get(t.campaign) ?? 0) + t.duration);
      }
      const ordered = [...byCampDur.entries()].toSorted(([, a], [, b]) => b - a);
      if (ordered.length === 0) {
        const p = document.createElement('p');
        p.className = 'muted';
        p.textContent = msg('graphs.duration.none');
        card.append(head, p);
      } else {
        const maxDur = Math.max(0.1, ordered[0]?.[1] ?? 0.1);
        const list = document.createElement('div');
        list.className = 'hbar-list';
        for (const [name, sec] of ordered) {
          const item = document.createElement('div');
          item.className = 'hbar-item';
          const top = document.createElement('div');
          top.className = 'hbar-top';
          const nm = document.createElement('span');
          nm.className = 'hbar-name';
          nm.textContent = name;
          const val = document.createElement('span');
          val.className = 'hbar-val';
          val.textContent = fmtSec(sec);
          top.append(nm, val);
          const track = document.createElement('div');
          track.className = 'hbar-track';
          const seg = document.createElement('span');
          seg.className = 'hbar-seg is-accent';
          seg.style.width = `${String(Math.max(4, Math.round((sec / maxDur) * 100)))}%`;
          track.append(seg);
          item.append(top, track);
          list.append(item);
        }
        card.append(head, list);
      }
    }
    grid.append(card);
  }

  outer.append(grid);
  return outer;
}

/** Flat sorted & paginated list when user chooses a custom sort (Slowest / Fastest / Name / Execution order) in Tests list view. */
function renderSortedTestsView(visible: readonly TestEntry[]): HTMLElement {
  const ordered = sortEntries(visible);
  const wrap = document.createElement('div');
  wrap.className = 'alt-view';

  const drawPage = (): void => {
    wrap.replaceChildren();
    const totalPages = Math.max(1, Math.ceil(ordered.length / PAGE_SIZE_TESTS));
    const page = Math.min(totalPages, Math.max(1, state.sortedListPage));
    state.sortedListPage = page;
    const start = (page - 1) * PAGE_SIZE_TESTS;
    const slice = ordered.slice(start, start + PAGE_SIZE_TESTS);

    const list = document.createElement('div');
    list.className = 'test-list';
    for (const t of slice) {
      const why = t.why ? ` — ${t.why}` : '';
      list.append(testRow(t, `${statusLabelOf(t)} · ${t.campaign} › ${t.suite}${why}`));
    }

    wrap.append(list);
    const pager = createPager(
      ordered.length,
      PAGE_SIZE_TESTS,
      page,
      (nextPage) => {
        state.sortedListPage = nextPage;
        drawPage();
        scrollIntoViewIfAbove(section);
      },
      'tests',
    );
    if (pager) wrap.append(pager);
  };

  drawPage();
  return wrap;
}

const SCREEN_GROUPS = [
  { key: 'failed', titleKey: 'screens.group.failed' },
  { key: 'look', titleKey: 'screens.group.look' },
  { key: 'passed', titleKey: 'screens.group.passed' },
] as const;

const screenGroupOf = (t: TestEntry): (typeof SCREEN_GROUPS)[number]['key'] =>
  t.status === 'failed' ? 'failed' : accentOf(t) === 'passed' ? 'passed' : 'look';

/** One card per test: its result, its name, what it was doing, then the page it was on. */
function renderScreensView(visible: readonly TestEntry[]): HTMLElement {
  const withScreens = visible.filter((t) => t.hero !== '');
  if (withScreens.length === 0) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = msg('screens.empty');
    return p;
  }
  const ordered =
    state.sort === 'status'
      ? SCREEN_GROUPS.flatMap(({ key }) => withScreens.filter((t) => screenGroupOf(t) === key))
      : sortEntries(withScreens);

  const wrap = document.createElement('div');
  wrap.className = 'alt-view';
  const underCards = openedPlace(wrap, (place, opener) => {
    // After the last card of the same row: no card moves sideways.
    const card = opener.closest<HTMLElement>('.gal-card');
    place.remove();
    const cards = all<HTMLElement>('.gal-card', card?.parentElement ?? wrap);
    cards
      .filter((other) => other.offsetTop === card?.offsetTop)
      .at(-1)
      ?.after(place);
  });

  const makeCard = (t: TestEntry): HTMLElement => {
    const card = document.createElement('article');
    card.className = `gal-card is-${accentOf(t)}`;

    const meta = document.createElement('div');
    meta.className = 'gal-meta';
    const line = (className: string, text: string): void => {
      if (!text) return;
      const el = document.createElement('p');
      el.className = className;
      el.textContent = text;
      meta.append(el);
    };
    line('gal-status', statusLabelOf(t));
    const title = document.createElement('a');
    title.className = 'gal-title';
    title.href = `#${t.id}`;
    title.dataset['opens'] = t.id;
    title.append(...nameNodes(t));
    title.addEventListener('click', (event) => {
      event.preventDefault();
      underCards.toggle(t, title);
    });
    meta.append(title);
    if (t.status === 'failed') line('gal-why', t.why);
    line('gal-sub', t.heroContext || t.heroLabel);

    const imgBtn = document.createElement('button');
    imgBtn.type = 'button';
    imgBtn.className = 'gal-img-btn';
    const count =
      t.gallery.length > 1
        ? msg('screens.seeAll', { count: t.gallery.length })
        : msg('screens.enlarge');
    imgBtn.setAttribute('aria-label', `${count}: ${t.name}`);
    const img = document.createElement('img');
    img.src = t.hero;
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    const more = document.createElement('span');
    more.className = 'gal-more';
    more.textContent = count;
    imgBtn.append(img, more);
    imgBtn.addEventListener('click', () => {
      zoom(t.name, t.gallery, t.heroIndex, imgBtn, whyHere(t));
    });

    card.append(meta, imgBtn);
    return card;
  };

  const makeGrid = (entries: readonly TestEntry[]): HTMLElement => {
    const grid = document.createElement('div');
    grid.className = 'gallery';
    grid.append(...entries.map(makeCard));
    return grid;
  };

  const drawScreensPage = (): void => {
    wrap.replaceChildren();
    const totalPages = Math.max(1, Math.ceil(ordered.length / PAGE_SIZE_SCREENS));
    const page = Math.min(totalPages, Math.max(1, state.screensPage));
    state.screensPage = page;
    const start = (page - 1) * PAGE_SIZE_SCREENS;
    const slice = ordered.slice(start, start + PAGE_SIZE_SCREENS);

    if (state.sort === 'status') {
      for (const { key, titleKey } of SCREEN_GROUPS) {
        const here = slice.filter((t) => screenGroupOf(t) === key);
        if (here.length === 0) continue;
        const group = document.createElement('section');
        group.className = 'gal-group';
        const head = document.createElement('div');
        head.className = `gal-head is-${key}`;
        const h2 = document.createElement('h2');
        h2.textContent = `${msg(titleKey)} ${fmt.number(ordered.filter((t) => screenGroupOf(t) === key).length)}`;
        head.append(h2);
        group.append(head, makeGrid(here));
        wrap.append(group);
      }
    } else {
      wrap.append(makeGrid(slice));
    }
    const pager = createPager(
      ordered.length,
      PAGE_SIZE_SCREENS,
      page,
      (nextPage) => {
        state.screensPage = nextPage;
        drawScreensPage();
        scrollIntoViewIfAbove(section);
      },
      'tests',
    );
    if (pager) wrap.append(pager);
  };

  drawScreensPage();
  return wrap;
}

// Paginate history table when more than PAGE_SIZE_HISTORY runs are kept.
let drawRuns: (() => void) | null = null;
(() => {
  const historySection = one<HTMLElement>('#history');
  if (!historySection) return;
  const rows = all<HTMLTableRowElement>('tbody tr', historySection);
  if (rows.length <= PAGE_SIZE_HISTORY) return;
  const scrollWrap = one<HTMLElement>('.scroll', historySection);
  const drawHistoryPage = (): void => {
    one('[data-pager]', historySection)?.remove();
    const totalPages = Math.ceil(rows.length / PAGE_SIZE_HISTORY);
    const page = Math.min(totalPages, Math.max(1, state.runsPage));
    state.runsPage = page;
    const start = (page - 1) * PAGE_SIZE_HISTORY;
    const end = start + PAGE_SIZE_HISTORY;
    rows.forEach((row, idx) => {
      row.classList.toggle('is-paged-out', idx < start || idx >= end);
    });
    const pager = createPager(
      rows.length,
      PAGE_SIZE_HISTORY,
      page,
      (nextPage) => {
        state.runsPage = nextPage;
        drawHistoryPage();
        scrollIntoViewIfAbove(historySection);
      },
      'runs',
    );
    if (pager && scrollWrap) scrollWrap.after(pager);
  };
  drawRuns = drawHistoryPage;
  drawHistoryPage();
})();

/**
 * The button names the chosen tags. With no tag checked, each tag shows its own count under the
 * current search and status filter. Once at least one tag is checked, checked tags keep their own
 * count while unchecked tags show the `+N` tests they would add (`+0` muted when already covered).
 */
function syncTagGroupVisibility(): void {
  const hasTags = state.tags.length > 0;
  if (tagSelectedGroup) {
    tagSelectedGroup.hidden =
      !hasTags || !one('.tag-option:not([hidden])', tagSelectedList ?? tagSelectedGroup);
  }
  if (tagAddTitle) {
    tagAddTitle.hidden = !hasTags || !one('.tag-option:not([hidden])', tagRestList ?? document);
  }
}

function drawTags(own: ReadonlyMap<string, number>, added: ReadonlyMap<string, number>): void {
  if (!tagButton) return;
  const hasTags = state.tags.length > 0;
  tagButton.textContent = hasTags ? state.tags.join(', ') : msg('filters.tagsAny');
  tagButton.classList.toggle('is-on', hasTags);
  tagClear?.setAttribute('aria-disabled', String(!hasTags));
  const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const selectedRows: HTMLElement[] = [];
  const restRows: HTMLElement[] = [];
  for (const box of tagBoxes) {
    const tag = box.dataset['tag'] ?? '';
    const checked = state.tags.includes(tag);
    box.checked = checked;
    const row = box.closest<HTMLElement>('.tag-option');
    if (row) (checked ? selectedRows : restRows).push(row);
    const count = row?.querySelector('.tag-n');
    if (!count) continue;
    const visual = document.createElement('span');
    visual.setAttribute('aria-hidden', 'true');
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    if (!hasTags || checked) {
      const n = own.get(tag) ?? 0;
      visual.textContent = fmt.number(n);
      sr.textContent = ` ${msg('filters.tagsCountOwn', { count: n })}`;
      count.classList.remove('is-zero');
    } else {
      const delta = added.get(tag) ?? 0;
      visual.textContent = `+${fmt.number(delta)}`;
      sr.textContent = ` ${msg('filters.tagsCountAdded', { count: delta })}`;
      count.classList.toggle('is-zero', delta === 0);
    }
    count.replaceChildren(visual, sr);
  }
  if (tagSelectedList && tagRestList) {
    tagSelectedList.replaceChildren(...selectedRows);
    tagRestList.replaceChildren(...restRows);
    if (focused && tagPanel?.contains(focused)) focused.focus();
  }
  syncTagGroupVisibility();
}

function show(): void {
  if (cleanupAltView) {
    cleanupAltView();
    cleanupAltView = null;
  }

  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const filtering = state.view !== '' || state.q !== '' || state.tags.length > 0;
  const visibleTests: TestEntry[] = [];
  const own = new Map<string, number>();
  const added = new Map<string, number>();
  // What each status would list with this search and these tags. '' is the "All" button.
  const inView = new Map<string, number>();
  for (const test of tests) {
    const found = words.every((word) => test.text.includes(word));
    const tagged = state.tags.some((tag) => test.tags.includes(tag));
    if (found && (tagged || state.tags.length === 0)) {
      for (const view of ['', ...test.views]) inView.set(view, (inView.get(view) ?? 0) + 1);
    }
    const others = found && (state.view === '' || test.views.includes(state.view));
    const chosen = others && tagged;
    const visible = chosen || (others && state.tags.length === 0);
    // `own` is each tag's own count under search + status; `added` counts tests not already brought by a checked tag.
    if (others) {
      for (const tag of test.tags) {
        own.set(tag, (own.get(tag) ?? 0) + 1);
        if (!chosen) added.set(tag, (added.get(tag) ?? 0) + 1);
      }
    }
    test.element.hidden = !visible;
    if (visible) visibleTests.push(test);
  }
  for (const subgroup of all<HTMLElement>('[data-subgroup]')) {
    subgroup.hidden = one('.test:not([hidden])', subgroup) === null;
  }
  for (const group of all<HTMLElement>('[data-group]')) {
    const visibleInGroup = all('.test:not([hidden])', group).length;
    group.hidden = visibleInGroup === 0;
    const passedCount = one('[data-passed-count]', group);
    if (passedCount) {
      passedCount.textContent = msg('tests.group.passedTitle', { count: visibleInGroup });
    } else {
      const count = one('[data-group-count]', group);
      if (count) count.textContent = fmt.number(visibleInGroup);
    }
  }
  if (passedGroup) {
    passedGroup.open = filtering ? !passedGroup.hidden : passedDefaultOpen;
  }

  paginateTestsView();

  for (const tab of all('[data-mode]')) {
    const selected = tab.getAttribute('data-mode') === state.mode;
    tab.setAttribute('aria-selected', String(selected));
    tab.setAttribute('tabindex', selected ? '0' : '-1');
    const name = one('[data-current-view]');
    if (selected && name) name.textContent = tab.textContent.trim();
  }
  for (const button of all('[data-view]')) {
    const view = button.getAttribute('data-view') ?? '';
    button.setAttribute('aria-pressed', String(view === state.view));
    const listed = inView.get(view) ?? 0;
    // Marked, never disabled: a disabled button would lose the focus.
    button.setAttribute('aria-disabled', String(listed === 0));
    const count = one('.pill-n', button);
    if (count) count.textContent = fmt.number(listed);
  }
  if (search) {
    if (search.value !== state.q) search.value = state.q;
    search.placeholder =
      state.mode === 'graphs'
        ? msg('filters.searchPlaceholderGraphs')
        : state.mode === 'timeline'
          ? msg('filters.searchPlaceholderTimeline')
          : msg('filters.searchPlaceholder');
  }
  drawTags(own, added);
  if (sortSelect) sortSelect.value = state.sort;
  // Disabled, not hidden: nothing moves in the bar.
  if (sortSelect) sortSelect.disabled = state.mode === 'timeline' || state.mode === 'graphs';
  const pristine = !filtering && state.sort === 'status';
  resetButton?.setAttribute('aria-disabled', String(pristine));
  if (resetTip) {
    resetTip.textContent = pristine ? msg('filters.resetNone') : msg('filters.resetReady');
  }
  const status = one('.shown [role=status]');
  if (status) {
    status.textContent = msg('filters.shown', {
      shown: visibleTests.length,
      total: tests.length,
    });
  }

  if (testsPanel && altPanel && splitPanel) {
    if (state.mode === 'tests') {
      if (useSplitNow() && visibleTests.length > 0) {
        testsPanel.hidden = true;
        altPanel.hidden = true;
        altPanel.replaceChildren();
        splitPanel.hidden = false;
        splitPanel.replaceChildren(renderSplitView(sortEntries(visibleTests)));
      } else if (state.sort !== 'status' && visibleTests.length > 0) {
        testsPanel.hidden = true;
        splitPanel.hidden = true;
        splitPanel.replaceChildren();
        altPanel.hidden = false;
        altPanel.replaceChildren(renderSortedTestsView(visibleTests));
      } else {
        splitPanel.hidden = true;
        splitPanel.replaceChildren();
        altPanel.hidden = true;
        altPanel.replaceChildren();
        testsPanel.hidden = false;
      }
    } else {
      testsPanel.hidden = true;
      splitPanel.hidden = true;
      splitPanel.replaceChildren();
      altPanel.hidden = visibleTests.length === 0;
      if (visibleTests.length > 0) {
        if (state.mode === 'campaigns') {
          altPanel.replaceChildren(renderCampaignsView(visibleTests));
        } else if (state.mode === 'timeline') {
          const rendered = renderTimelineView(visibleTests);
          cleanupAltView = rendered.cleanup;
          altPanel.replaceChildren(rendered.node);
        } else if (state.mode === 'graphs') {
          altPanel.replaceChildren(renderGraphsView(visibleTests));
        } else {
          altPanel.replaceChildren(renderScreensView(visibleTests));
        }
      } else {
        altPanel.replaceChildren();
      }
    }
  }

  const empty = one<HTMLElement>('.empty');
  if (empty) empty.hidden = visibleTests.length > 0;
  if (form) form.dataset['count'] = placeOfCount();
}

/** On a phone, the count shares the line of the first heading. Without one, its line is kept for it. */
function placeOfCount(): 'heading' | 'line' | 'none' {
  if (one<HTMLElement>('.empty')?.hidden === false) return 'none';
  const panel = [testsPanel, altPanel].find((side) => side && !side.hidden);
  const from = panel === altPanel ? panel?.firstElementChild : panel;
  const first = [...(from?.children ?? [])].find(
    (child) => !(child instanceof HTMLElement && child.hidden),
  );
  return first?.matches('.block,.gal-group') ? 'heading' : 'line';
}

/** On a phone, the status filters are tabs: as few rows as possible, and as even as possible. Never one tab alone. */
const statusTabs = one<HTMLElement>('.views');
const narrowTabs = matchMedia('(max-width: 640px)');
function balanceTabs(): void {
  if (!statusTabs) return;
  for (const old of statusTabs.querySelectorAll('.tab-break')) old.remove();
  if (!narrowTabs.matches) return;
  const tabs = [...statusTabs.querySelectorAll<HTMLElement>('[data-view]')];
  const widths = tabs.map((tab) => {
    const text = document.createRange();
    text.selectNodeContents(tab);
    return text.getBoundingClientRect().width + 16;
  });
  const room = statusTabs.clientWidth;
  // A row that is much shorter than another costs more: the squares choose the even ones.
  const best = (from: number, rows: number): { cost: number; starts: number[] } => {
    let found = { cost: Infinity, starts: [] as number[] };
    let width = 0;
    for (let end = from; end < tabs.length; end += 1) {
      width += widths[end] ?? 0;
      if (width > room && end > from) break;
      const last = end === tabs.length - 1;
      if (last !== (rows === 1)) continue;
      const rest = last ? { cost: 0, starts: [] } : best(end + 1, rows - 1);
      const cost = width ** 2 + rest.cost;
      if (cost < found.cost) found = { cost, starts: last ? [] : [end + 1, ...rest.starts] };
    }
    return found;
  };
  for (let rows = 1; rows <= tabs.length; rows += 1) {
    const { cost, starts } = best(0, rows);
    if (cost === Infinity) continue;
    for (const start of starts) {
      const line = document.createElement('span');
      line.className = 'tab-break';
      tabs[start]?.before(line);
    }
    return;
  }
}
balanceTabs();
if (statusTabs) new ResizeObserver(balanceTabs).observe(statusTabs);

/** The view that the address names: changing it adds a step to the browser's Back button. */
let savedMode: Mode = 'tests';

const pagesOf = (pages: ReadonlyMap<string, number>): [string, number][] =>
  [...pages].map(([key, page]) => [`page.${key}`, page]);

const withoutAccents = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const badgeOf = (event: Event): HTMLElement | null =>
  event.target instanceof Element ? event.target.closest<HTMLElement>('.copy-badge') : null;

/** Which page of which list: `page` for the only list of a view, `page.passed` for one of several. */
function pagesNow(): [string, number][] {
  if (state.mode === 'campaigns') return pagesOf(suitePages);
  if (state.mode === 'screens') return [['page', state.screensPage]];
  if (state.mode === 'graphs') return [['page', state.graphsMatchPage]];
  if (state.mode !== 'tests') return [['page', state.slowPage]];
  if (useSplitNow()) return [['page', state.splitPage]];
  return state.sort === 'status' ? pagesOf(groupPages) : [['page', state.sortedListPage]];
}

/** What is shown, as an address. What a page shows anyway is never written. */
function addressNow(): string {
  const entries: [string, string][] = [];
  if (state.mode !== 'tests') entries.push(['mode', state.mode]);
  if (state.layout === 'split') entries.push(['layout', 'split']);
  if (state.sort !== 'status') entries.push(['sort', state.sort]);
  if (state.view !== '') entries.push(['view', state.view]);
  for (const tag of [...state.tags].toSorted()) entries.push(['tag', tag]);
  if (state.q !== '') entries.push(['q', state.q]);
  if (useSplitNow() && state.selectedId !== '') entries.push(['test', state.selectedId]);
  for (const [name, page] of [...pagesNow(), ['runs', state.runsPage] as const]) {
    if (page > 1) entries.push([name, String(page)]);
  }
  const hash = new URLSearchParams(entries).toString();
  return hash === '' ? location.pathname + location.search : `#${hash}`;
}

/** Another view or another page adds a step to the Back button. A filter does not. */
function writeAddress(step: boolean): void {
  if (step) history.pushState(null, '', addressNow());
  else history.replaceState(null, '', addressNow());
}

function save(): void {
  const step = state.mode !== savedMode;
  savedMode = state.mode;
  show();
  writeAddress(step);
}

function clearFilters(): void {
  resetPages();
  collapseOpenDetails();
  Object.assign(state, { sort: 'status', view: '', q: '', tags: [] });
  save();
}

const isMode = (value: string | null): value is Mode =>
  value === 'tests' ||
  value === 'campaigns' ||
  value === 'timeline' ||
  value === 'graphs' ||
  value === 'screens';

/** `#t-…` opens a test, `#mode=campaigns&view=failed` sets view & filters. */
function follow(arriving = false): void {
  const hash = location.hash.slice(1);
  if (hash.startsWith('t-')) {
    const details = document.getElementById(hash);
    if (!(details instanceof HTMLDetailsElement)) return;
    resetPages();
    const testEl = details.closest<HTMLElement>('.test');
    const group = testEl?.closest<HTMLElement>('[data-group]');
    if (testEl && group) {
      const key = group.dataset['group'] ?? '';
      const idx = all<HTMLElement>('.test', group).indexOf(testEl);
      if (idx >= 0) groupPages.set(key, Math.floor(idx / PAGE_SIZE_TESTS) + 1);
    }
    Object.assign(state, { mode: 'tests', view: '', q: '', tags: [] });
    savedMode = 'tests';
    show();
    for (let parent = details.parentElement; parent; parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement) parent.open = true;
    }
    details.open = true;
    details.scrollIntoView();
    one<HTMLElement>('summary', details)?.focus({ preventScroll: true });
    return;
  }
  const given = new URLSearchParams(hash);
  const m = given.get('mode');
  const s = given.get('sort');
  const view = given.get('view') ?? '';
  const pageOf = (name: string): number => {
    const text = given.get(name) ?? '';
    return /^[1-9]\d{0,5}$/.test(text) ? Number(text) : 1;
  };
  resetPages();
  state.mode = isMode(m) ? m : 'tests';
  savedMode = state.mode;
  // Without a word on the layout, a page that opens takes the last one the reader chose.
  if (given.has('layout') || !arriving) {
    state.layout = given.get('layout') === 'split' ? 'split' : 'list';
    syncLayoutButton();
  }
  state.sort = isSortMode(s) ? s : 'status';
  state.view = all('[data-view]').some((tab) => tab.getAttribute('data-view') === view) ? view : '';
  const tags = given.getAll('tag');
  state.tags = tagBoxes.map((box) => box.dataset['tag'] ?? '').filter((tag) => tags.includes(tag));
  state.q = given.get('q') ?? '';
  state.selectedId = given.get('test') ?? '';
  const page = pageOf('page');
  state.splitPage = given.has('page') ? page : 0;
  state.sortedListPage = state.screensPage = state.slowPage = state.graphsMatchPage = page;
  state.slowAll = state.mode === 'timeline' && page > 1;
  for (const name of given.keys()) {
    if (!name.startsWith('page.')) continue;
    (state.mode === 'campaigns' ? suitePages : groupPages).set(name.slice(5), pageOf(name));
  }
  state.runsPage = pageOf('runs');
  drawRuns?.();
  show();
}

form?.addEventListener('submit', (event) => {
  event.preventDefault();
});
search?.addEventListener('input', () => {
  resetPages();
  collapseOpenDetails();
  state.q = search.value;
  save();
});
// The tags: several at a time, the list stays open.
{
  const openTags = (open: boolean): void => {
    if (!tagPanel || !tagButton || tagPanel.hidden !== open) return;
    tagPanel.hidden = !open;
    tagButton.setAttribute('aria-expanded', String(open));
    if (!open) return;
    if (tagSearch) {
      tagSearch.value = '';
      findTags();
    }
    // Not on a phone: its keyboard would cover the list.
    if (withMouse.matches) (tagSearch ?? tagBoxes[0])?.focus();
  };
  const findTags = (): void => {
    const wanted = withoutAccents(tagSearch?.value.trim() ?? '');
    let found = 0;
    for (const box of tagBoxes) {
      const row = box.closest<HTMLElement>('.tag-option');
      if (!row) continue;
      row.hidden = !withoutAccents(box.dataset['tag'] ?? '').includes(wanted);
      if (!row.hidden) found += 1;
    }
    const none = one<HTMLElement>('.tag-none', tagPanel ?? document);
    if (none) none.hidden = found > 0;
    syncTagGroupVisibility();
  };
  const choose = (tags: string[]): void => {
    resetPages();
    collapseOpenDetails();
    state.tags = tags;
    save();
  };
  tagButton?.addEventListener('click', () => {
    openTags(Boolean(tagPanel?.hidden));
  });
  tagSearch?.addEventListener('input', findTags);
  for (const box of tagBoxes) {
    box.addEventListener('change', () => {
      choose(tagBoxes.filter((tag) => tag.checked).map((tag) => tag.dataset['tag'] ?? ''));
    });
  }
  tagClear?.addEventListener('click', () => {
    if (state.tags.length > 0) choose([]);
  });
  tagField?.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && tagPanel?.hidden === false) {
      event.preventDefault();
      openTags(false);
      tagButton?.focus();
      return;
    }
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
      event.preventDefault();
      if (event.target.type === 'checkbox') event.target.click();
      return;
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step === undefined || tagPanel?.hidden !== false) return;
    const stops = all<HTMLElement>('input,button', tagPanel).filter((stop) => stop.offsetParent);
    const at = stops.findIndex((stop) => stop === document.activeElement);
    event.preventDefault();
    stops[Math.min(stops.length - 1, Math.max(0, at + step))]?.focus();
  });
  document.addEventListener('pointerdown', (event) => {
    if (event.target instanceof Node && !tagField?.contains(event.target)) openTags(false);
  });
  tagField?.addEventListener('focusout', (event) => {
    if (event.relatedTarget instanceof Node && !tagField.contains(event.relatedTarget)) {
      openTags(false);
    }
  });
}
sortSelect?.addEventListener('change', () => {
  resetPages();
  collapseOpenDetails();
  const s = sortSelect.value;
  state.sort = isSortMode(s) ? s : 'status';
  save();
});
for (const tab of all<HTMLElement>('[data-mode]')) {
  tab.addEventListener('keydown', (event) => {
    const tabs = all<HTMLElement>('[data-mode]');
    const at = tabs.indexOf(tab);
    const nextKey = inMenu() ? 'ArrowDown' : isRtl ? 'ArrowLeft' : 'ArrowRight';
    const prevKey = inMenu() ? 'ArrowUp' : isRtl ? 'ArrowRight' : 'ArrowLeft';
    const target = {
      [nextKey]: (at + 1) % tabs.length,
      [prevKey]: (at - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    tabs[target]?.focus();
    // In the menu, a choice closes it: the arrows only move.
    if (!inMenu()) tabs[target]?.click();
  });
  tab.addEventListener('click', () => {
    const mode = tab.dataset['mode'] ?? 'tests';
    if (isMode(mode)) {
      resetPages();
      collapseOpenDetails();
      state.mode = mode;
      save();
    }
  });
}
for (const button of all<HTMLElement>('[data-view]')) {
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-disabled') === 'true') return;
    const view = button.dataset['view'] ?? '';
    resetPages();
    collapseOpenDetails();
    state.view = state.view === view ? '' : view;
    save();
  });
}
// What a filter means: on hover with a mouse, on focus with the keyboard. Escape hides it.
{
  const tip = document.createElement('div');
  tip.className = 'filter-tip';
  tip.setAttribute('aria-hidden', 'true');
  tip.hidden = true;
  document.body.append(tip);
  let timer = 0;
  const hide = (): void => {
    window.clearTimeout(timer);
    tip.hidden = true;
  };
  const showTip = (button: HTMLElement): void => {
    if (!withMouse.matches) return;
    const text = document.getElementById(
      button.getAttribute('aria-describedby') ?? button.dataset['tip'] ?? '',
    );
    if (!text) return;
    tip.textContent = text.textContent;
    tip.hidden = false;
    const box = button.getBoundingClientRect();
    const left = Math.min(box.left, document.documentElement.clientWidth - tip.offsetWidth - 12);
    const below = box.bottom + 8;
    const fits = below + tip.offsetHeight <= window.innerHeight;
    tip.style.left = `${String(Math.max(12, left))}px`;
    tip.style.top = `${String(fits ? below : box.top - tip.offsetHeight - 8)}px`;
  };
  for (const button of all<HTMLElement>('[data-view],[data-reset]')) {
    button.addEventListener('click', hide);
    button.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse') return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        showTip(button);
      }, 150);
    });
    button.addEventListener('pointerleave', hide);
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) showTip(button);
    });
    button.addEventListener('blur', hide);
  }
  // The badges of the copies come and go with the views.
  document.addEventListener('pointerover', (event) => {
    const badge = badgeOf(event);
    if (!badge || event.pointerType !== 'mouse') return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      showTip(badge);
    }, 150);
  });
  document.addEventListener('pointerout', (event) => {
    if (badgeOf(event)) hide();
  });
  addEventListener('scroll', hide, { passive: true });
  addEventListener('keydown', (event) => {
    if (event.key === 'Escape') hide();
  });
}
resetButton?.addEventListener('click', () => {
  if (resetButton.getAttribute('aria-disabled') !== 'true') clearFilters();
});
const isOpen = (test: TestEntry): boolean =>
  one<HTMLDetailsElement>(':scope > details', test.element)?.open ?? false;

/** From the list to the split view, or back: the test being read stays open, with its panels. */
function changeLayout(): void {
  const inSight = tests.filter((test) => test.element.offsetParent !== null && isOpen(test));
  const wasSplit = splitPanel !== null && !splitPanel.hidden;
  const passedOpen = passedGroup?.open ?? false;
  if (!wasSplit && inSight.length > 0 && !inSight.some((test) => test.id === state.selectedId)) {
    state.selectedId = inSight[0]?.id ?? '';
  }
  const read = tests.find((test) => test.id === state.selectedId);
  const group = read?.element.closest<HTMLElement>('[data-group]');
  if (wasSplit && read && group) {
    const at = all<HTMLElement>('.test:not([hidden])', group).indexOf(read.element);
    if (at >= 0) groupPages.set(group.dataset['group'] ?? '', Math.floor(at / PAGE_SIZE_TESTS) + 1);
  }
  show();
  if (passedGroup) passedGroup.open = passedOpen;
  if (!wasSplit || !read || testsPanel?.hidden !== false) return;
  for (let part: Element | null = one(':scope > details', read.element); part;) {
    if (part instanceof HTMLDetailsElement) part.open = true;
    part = part.parentElement;
  }
  const { top } = read.element.getBoundingClientRect();
  if (top < 0 || top > window.innerHeight) read.element.scrollIntoView();
}
layoutToggle?.addEventListener('click', () => {
  state.layout = state.layout === 'split' ? 'list' : 'split';
  storage.write(LAYOUT_KEY, state.layout);
  syncLayoutButton();
  if (state.layout === 'split' && state.mode !== 'tests') {
    state.mode = 'tests';
    save();
    return;
  }
  changeLayout();
  writeAddress(false);
});
desktopSplitMedia.addEventListener('change', () => {
  // The list is the same at every width: only the split view comes and goes.
  if (state.mode === 'tests' && state.layout === 'split') changeLayout();
});
addEventListener('hashchange', () => {
  // A link to a place of this page, such as #history, keeps the view and its filters.
  const place = location.hash.slice(1);
  if (place !== '' && !place.startsWith('t-') && document.getElementById(place)) return;
  follow();
});
wireStoryInteractive(document);
for (const details of all<HTMLDetailsElement>('.test > details')) {
  details.addEventListener('toggle', () => {
    if (details.open) showFailures(details);
  });
}
follow(true);
// What is right shows at once, without sliding from the default.
root.dataset['arriving'] = 'done';
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    delete root.dataset['arriving'];
  });
});
// The address says what is shown, even after a wrong one. A link to a place stays as it is.
if (!location.hash.startsWith('#t-') && !document.getElementById(location.hash.slice(1))) {
  writeAddress(false);
}

// Screenshots.

// Heard on the way down, since the error of an image does not bubble: the copies of a test are covered too.
document.addEventListener(
  'error',
  (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement)) return;
    const missing = document.createElement('span');
    missing.className = 'missing';
    missing.textContent = msg('story.shots.missing');
    image.closest('.shot')?.replaceWith(missing);
  },
  true,
);

interface Reason {
  failed: boolean;
  text: string;
}

/** Why the viewer opens on the screenshot that stands for the test, and not on the first one. */
const whyHere = (t: TestEntry): Reason =>
  t.status === 'failed'
    ? { failed: true, text: msg('zoom.whyFailed') }
    : { failed: false, text: msg('zoom.whyLast') };

/** Opens the viewer on the screenshot that was selected, among all those of its test. */
function zoomFrom(opener: HTMLAnchorElement): void {
  const copyOf = opener.closest<HTMLElement>('[data-story-of]')?.dataset['storyOf'];
  const entry = tests.find((t) =>
    copyOf === undefined ? t.element.contains(opener) : t.id === copyOf,
  );
  const number = Number(opener.dataset['shot'] ?? '');
  if (entry && number >= 1 && number <= entry.gallery.length) {
    zoom(entry.name, entry.gallery, number - 1, opener);
    return;
  }
  // Seen by a watcher: not one of the numbered screenshots of the test.
  const label = opener.dataset['title'] ?? '';
  zoom('', [{ src: opener.href, label, similar: null }], 0, opener);
}

/** Below this width, a page is only a strip: a very long one is not shown whole, it scrolls. */
const SMALLEST_SHOT = 320;

/** A finger that moved less than this, in pixels, never changes the screenshot, however fast it was. */
const SWIPE_LEAST = 40;
/** How far the screenshot must be going, for a part of the width, and at most in pixels. */
const SWIPE_PART = 0.4;
const SWIPE_MOST = 200;
/** How long the speed of the finger still counts once it is up, in milliseconds. */
const SWIPE_CARRIES = 180;
/** The springs that bring a screenshot into place: the way back is softer. Per millisecond. */
const SPRING_ON = 0.014;
const SPRING_BACK = 0.01;

/**
 * Where a spring takes something, one position every 1/60 s: it leaves at the speed of the finger,
 * slows down, and stops on `to` without going past it.
 */
function spring(from: number, to: number, speed: number, stiffness: number): number[] {
  const away = from - to;
  const push = speed + stiffness * away;
  const places = [from];
  for (let at = 1000 / 60; at < 1500; at += 1000 / 60) {
    const left = (away + push * at) * Math.exp(-stiffness * at);
    if (Math.abs(left) < 0.5 || Math.sign(left) !== Math.sign(away)) break;
    places.push(to + left);
  }
  return [...places, to];
}

const pillOf = (percent: number): HTMLElement => {
  const to = document.createElement('span');
  to.className = 'sim-to';
  to.textContent = msg('story.shots.simToBefore');
  const pill = document.createElement('span');
  pill.className = 'frame-sim';
  pill.append(msg('story.shots.simBadge', { percent: fmt.percent(percent / 100) }), to);
  return pill;
};

const makeButton = (label: string, text: string, act: () => void): HTMLButtonElement => {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = text;
  element.setAttribute('aria-label', label);
  element.addEventListener('click', act);
  return element;
};

function zoom(
  testName: string,
  group: readonly GalleryShot[],
  first: number,
  returnTo: HTMLElement,
  why?: Reason,
): void {
  let index = first;
  /** 1 is the size at which the viewer opens: the whole screenshot. */
  let level = 1;
  /** Ends at once the slide of a swipe, when there is one. */
  let settle: (() => void) | null = null;
  const dialog = document.createElement('dialog');
  dialog.className = 'zoom';
  const head = document.createElement('div');
  head.className = 'zoom-head';
  const title = document.createElement('h2');
  title.setAttribute('aria-live', 'polite');
  const stage = document.createElement('div');
  stage.className = 'zoom-stage';
  stage.tabIndex = 0;
  stage.setAttribute('role', 'region');
  stage.setAttribute('aria-label', msg('zoom.stageLabel'));
  const image = document.createElement('img');
  stage.append(image);
  const score = document.createElement('p');
  score.className = 'zoom-sim';
  score.hidden = group.every((shot) => shot.similar === null);
  // The widest score, never seen: it keeps the place of the others in the bar.
  const room = pillOf(100);
  room.classList.add('sim-room');
  room.setAttribute('aria-hidden', 'true');

  const draw = (): void => {
    const shot = group[index];
    if (!shot) return;
    const name = testName ? `${testName}: ${shot.label}` : shot.label;
    title.textContent =
      group.length > 1
        ? msg('zoom.titleCounter', { index: index + 1, total: group.length, name })
        : name;
    dialog.setAttribute('aria-label', name);
    // Its place in the bar is kept: from one screenshot to the next, no button moves.
    score.classList.toggle('is-none', shot.similar === null);
    score.replaceChildren(room, ...(shot.similar === null ? [] : [pillOf(shot.similar)]));
    image.src = shot.src;
    image.alt = name;
    // Marked, never disabled: a disabled button would lose the focus.
    previous.setAttribute('aria-disabled', String(index === 0));
    next.setAttribute('aria-disabled', String(index === group.length - 1));
    fit();
  };
  /** The widths of the screenshot, in pixels: as the viewer opens, the smallest and the largest. */
  const widths = (of = image): { opened: number; least: number; most: number } | null => {
    if (of.naturalWidth === 0) return null;
    const css = getComputedStyle(stage);
    const wide = stage.offsetWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
    const high = stage.offsetHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
    const whole = Math.min(wide, (high * of.naturalWidth) / of.naturalHeight, of.naturalWidth);
    const opened = Math.max(whole, Math.min(SMALLEST_SHOT, wide));
    return { opened, least: whole, most: Math.max(opened, of.naturalWidth) * 2 };
  };
  const fit = (): void => {
    const size = widths();
    if (!size) return;
    const width = Math.min(size.most, Math.max(size.least, size.opened * level));
    image.style.width = `${String(Math.floor(width))}px`;
    out.setAttribute('aria-disabled', String(width <= size.least));
    more.setAttribute('aria-disabled', String(width >= size.most));
    // Sideways, the finger is for the swipe, until there is something to see on the sides.
    stage.style.touchAction = turns() ? 'pan-y pinch-zoom' : '';
  };
  image.addEventListener('load', fit);
  // Two screenshots of a burst can be the same: the number is what shows that the page changed.
  const flash = (): void => {
    if (group.length < 2) return;
    one('.zoom-number', dialog)?.remove();
    const number = document.createElement('p');
    number.className = 'zoom-number';
    number.setAttribute('aria-hidden', 'true');
    const total = document.createElement('span');
    total.textContent = ` / ${fmt.number(group.length)}`;
    number.append(fmt.number(index + 1), total);
    number.addEventListener('animationend', () => {
      number.remove();
    });
    dialog.append(number);
  };
  const go = (step: number): void => {
    settle?.();
    const target = Math.min(group.length - 1, Math.max(0, index + step));
    if (target === index) return;
    index = target;
    one('.zoom-toast', dialog)?.classList.add('is-leaving');
    stage.scrollTo(0, 0);
    draw();
    flash();
  };
  const scale = (factor: number): void => {
    const size = widths();
    if (!size) return;
    const from = level;
    level = Math.min(size.most / size.opened, Math.max(size.least / size.opened, level * factor));
    // Never past the opening size without a stop on it.
    if ((from < 1 && level > 1) || (from > 1 && level < 1)) level = 1;
    // What is in the middle stays in the middle.
    const x = (stage.scrollLeft + stage.clientWidth / 2) / stage.scrollWidth;
    const y = (stage.scrollTop + stage.clientHeight / 2) / stage.scrollHeight;
    fit();
    stage.scrollTo(
      x * stage.scrollWidth - stage.clientWidth / 2,
      y * stage.scrollHeight - stage.clientHeight / 2,
    );
  };
  /** The arrows change the screenshot, unless they are needed to move inside it. */
  const turns = (): boolean => stage.scrollWidth <= stage.clientWidth;
  const previous = makeButton(msg('zoom.previous'), '←', () => {
    go(-1);
  });
  const next = makeButton(msg('zoom.next'), '→', () => {
    go(1);
  });
  const out = makeButton(msg('zoom.zoomOut'), '−', () => {
    scale(1 / 1.5);
  });
  const more = makeButton(msg('zoom.zoomIn'), '+', () => {
    scale(1.5);
  });
  const close = makeButton(msg('zoom.close'), '×', () => {
    dialog.close();
  });
  close.className = 'zoom-close';
  head.append(title, score, previous, next, out, more, close);
  dialog.append(head, stage);
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' && turns()) go(-1);
    if (event.key === 'ArrowRight' && turns()) go(1);
    if (event.key === 'Home' && turns()) go(-group.length);
    if (event.key === 'End' && turns()) go(group.length);
  });
  /*
   * A swipe: the screenshot follows the finger, with its neighbour beside it, then both slide into
   * place. The arrows stay immediate: that is how two screenshots that look the same are compared.
   */
  interface Swipe {
    x: number;
    y: number;
    /** Where the finger took the screenshot. Null: it has not said yet if it goes sideways. */
    by: number | null;
    /** 1 for the next screenshot, -1 for the previous one. */
    step: number;
    beside: HTMLElement | null;
    /** The last places of the finger, to know its speed. */
    trail: { x: number; at: number }[];
  }
  let swipe: Swipe | null = null;
  /** The two neighbours, loaded and decoded before a finger brings them in. By place: two can be the same file. */
  const neighbours = new Map<number, HTMLImageElement>();
  const prepare = (): void => {
    for (const place of neighbours.keys()) {
      if (Math.abs(place - index) > 1) neighbours.delete(place);
    }
    for (const place of [index + 1, index - 1]) {
      const shot = group[place];
      if (!shot || neighbours.has(place)) continue;
      const picture = document.createElement('img');
      picture.alt = '';
      picture.src = shot.src;
      // A missing file shows nothing here, and says so once it is in its place.
      picture.decode().catch(() => undefined);
      neighbours.set(place, picture);
    }
  };
  // Not before the screenshot itself: that one is being waited for.
  image.addEventListener('load', prepare);
  const besideOf = (step: number): HTMLElement | null => {
    const shot = group[index + step];
    if (!shot) return null;
    const beside = document.createElement('div');
    beside.className = 'zoom-beside';
    beside.setAttribute('aria-hidden', 'true');
    beside.style.top = `${String(stage.scrollTop)}px`;
    beside.style.width = `${String(stage.clientWidth)}px`;
    beside.style.height = `${String(stage.clientHeight)}px`;
    prepare();
    const picture = neighbours.get(index + step);
    if (!picture) return null;
    const size = (): void => {
      const found = widths(picture);
      if (!found) return;
      const width = Math.min(found.most, Math.max(found.least, found.opened * level));
      picture.style.width = `${String(Math.floor(width))}px`;
    };
    size();
    if (!picture.complete) {
      // Slower than the finger: it fades in, rather than popping up.
      picture.style.opacity = '0';
      picture.addEventListener(
        'load',
        () => {
          size();
          picture.style.opacity = '';
          picture.animate({ opacity: [0, 1] }, 180);
        },
        { once: true },
      );
    }
    beside.append(picture);
    stage.append(beside);
    return beside;
  };
  const similarAt = (place: number): number | null => group[place]?.similar ?? null;
  /** The score leaves with its screenshot, when the one that comes has none. */
  const scoreAt = (moved: Swipe, by: number): number =>
    moved.beside && similarAt(index) !== null && similarAt(index + moved.step) === null
      ? Math.max(0, 1 - Math.abs(by) / (stage.clientWidth / 2))
      : 1;
  const move = (moved: Swipe, by: number): void => {
    const step = by < 0 ? 1 : -1;
    if (moved.by === null || step !== moved.step) {
      moved.beside?.remove();
      moved.step = step;
      moved.beside = besideOf(step);
    }
    // Nothing on that side: it resists.
    moved.by = moved.beside ? by : by / 4;
    image.style.transform = `translateX(${String(moved.by)}px)`;
    score.style.opacity = String(scoreAt(moved, moved.by));
    if (moved.beside) {
      const from = moved.by + step * stage.clientWidth;
      moved.beside.style.transform = `translateX(${String(from)}px)`;
    }
  };
  const release = (moved: Swipe, turned: boolean, speed: number): void => {
    const { beside, step, by } = moved;
    if (by === null) {
      stage.classList.remove('is-sliding');
      return;
    }
    const far = turned && beside ? -step * stage.clientWidth : 0;
    const places = matchMedia('(prefers-reduced-motion:reduce)').matches
      ? [far, far]
      : spring(by, far, beside ? speed : 0, far === 0 ? SPRING_BACK : SPRING_ON);
    const timing = { duration: ((places.length - 1) * 1000) / 60, fill: 'forwards' as const };
    const slide = (element: HTMLElement, shift: number): Animation =>
      element.animate(
        places.map((place) => ({ transform: `translateX(${String(place + shift)}px)` })),
        timing,
      );
    const slides = [slide(image, 0)];
    if (beside) slides.push(slide(beside, step * stage.clientWidth));
    slides.push(
      score.animate(
        places.map((place) => ({ opacity: scoreAt(moved, place) })),
        timing,
      ),
    );
    const finish = (): void => {
      if (settle !== finish) return;
      settle = null;
      image.style.transform = '';
      score.style.opacity = '';
      if (beside) beside.style.transform = '';
      for (const animation of slides) animation.cancel();
      const clear = (): void => {
        beside?.remove();
        if (!swipe) stage.classList.remove('is-sliding');
      };
      if (far === 0 || !beside) {
        clear();
        return;
      }
      // The neighbour covers the screenshot until that one is ready: nothing blinks.
      beside.style.top = '0';
      const without = score.hidden;
      go(step);
      if (without && !score.hidden) score.animate({ opacity: [0, 1] }, 180);
      image.decode().then(() => {
        fit();
        clear();
      }, clear);
    };
    settle = finish;
    slides[0]?.finished.then(finish, () => undefined);
  };
  /** `at` is when the finger went up. Null: the swipe was interrupted, and goes back. */
  const letGo = (at: number | null): void => {
    const moved = swipe;
    swipe = null;
    if (!moved) return;
    const recent = moved.trail.filter((place) => at !== null && at - place.at < 80);
    const [from, last] = [recent[0], recent.at(-1)];
    const time = from && last ? last.at - from.at : 0;
    // A finger that stopped before it went up has no speed left.
    const speed = from && last && time > 0 ? (last.x - from.x) / time : 0;
    const by = moved.by ?? 0;
    const going = (by + speed * SWIPE_CARRIES) * Math.sign(by);
    const enough = Math.min(stage.clientWidth * SWIPE_PART, SWIPE_MOST);
    release(moved, at !== null && Math.abs(by) >= SWIPE_LEAST && going >= enough, speed);
  };
  /** Where the screenshot is on its way back, for a finger that catches it. */
  const onItsWay = (): number => new DOMMatrixReadOnly(getComputedStyle(image).transform).m41;
  stage.addEventListener(
    'touchstart',
    (event) => {
      // A second finger zooms the page: nothing turns.
      if (event.touches.length > 1) {
        letGo(null);
        return;
      }
      prepare();
      const caught = onItsWay();
      const before = index;
      settle?.();
      const finger = event.touches[0];
      if (!finger || !turns() || (visualViewport?.scale ?? 1) > 1.01) return;
      const at = { x: finger.clientX, at: event.timeStamp };
      swipe = { x: at.x, y: finger.clientY, by: null, step: 0, beside: null, trail: [at] };
      if (index === before && Math.abs(caught) > 1) {
        stage.classList.add('is-sliding');
        swipe.x -= caught;
        move(swipe, caught);
      }
    },
    { passive: true },
  );
  stage.addEventListener(
    'touchmove',
    (event) => {
      const finger = event.touches[0];
      if (!swipe || !finger) return;
      swipe.trail = [...swipe.trail.slice(-9), { x: finger.clientX, at: event.timeStamp }];
      const x = finger.clientX - swipe.x;
      const y = finger.clientY - swipe.y;
      if (swipe.by === null) {
        if (Math.max(Math.abs(x), Math.abs(y)) < 8) return;
        // Up or down, the finger scrolls a long screenshot.
        if (group.length < 2 || Math.abs(x) <= Math.abs(y)) {
          swipe = null;
          return;
        }
        stage.classList.add('is-sliding');
      }
      move(swipe, x);
    },
    { passive: true },
  );
  stage.addEventListener('touchend', (event) => {
    letGo(event.timeStamp);
  });
  stage.addEventListener('touchcancel', () => {
    letGo(null);
  });
  // A phone can hand the page behind a finger that has nothing to scroll here, whatever the CSS says.
  dialog.addEventListener(
    'touchmove',
    (event) => {
      const inside = event.target instanceof Node && stage.contains(event.target);
      const scrolls =
        stage.scrollHeight > stage.clientHeight || stage.scrollWidth > stage.clientWidth;
      const zoomed = event.touches.length > 1 || (visualViewport?.scale ?? 1) > 1.01;
      if (event.cancelable && !zoomed && !(inside && scrolls)) event.preventDefault();
    },
    { passive: false },
  );
  // Back and Forward change the view behind the viewer: it closes, and never adds a step of its own,
  // which would take away the pages that Forward leads to.
  const leave = (): void => {
    dialog.close();
  };
  dialog.addEventListener('close', () => {
    removeEventListener('popstate', leave);
    dialog.remove();
    returnTo.focus();
  });
  draw();
  document.body.append(dialog);
  dialog.showModal();
  addEventListener('popstate', leave);
  new ResizeObserver(fit).observe(stage);
  flash();
  if (why && first > 0) {
    const toast = document.createElement('div');
    toast.className = `zoom-toast is-${why.failed ? 'failed' : 'last'}`;
    toast.addEventListener('animationend', (event) => {
      if (event.target !== toast || event.animationName === 'toast-in') return;
      // The focus never falls back to the page behind the viewer.
      if (toast.contains(document.activeElement)) close.focus();
      toast.remove();
    });
    const mark = document.createElement('span');
    mark.className = 'toast-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = why.failed ? '✕' : '✓';
    const said = document.createElement('div');
    said.className = 'toast-text';
    said.setAttribute('role', 'status');
    const dismiss = makeButton(msg('zoom.dismiss'), '×', () => {
      toast.classList.add('is-leaving');
    });
    dismiss.className = 'toast-close';
    toast.append(mark, said, dismiss);
    dialog.append(toast);
    const lead = document.createElement('strong');
    lead.textContent = msg('zoom.openedOn', { index: first + 1, total: group.length });
    const reason = document.createElement('span');
    reason.textContent = why.text;
    said.append(lead, ' ', reason);
  }
  close.focus();
}
