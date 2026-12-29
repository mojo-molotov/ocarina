/** What the page does once JavaScript is there: theme, filters kept in the address, screenshots enlarged. */

const root = document.documentElement;
root.classList.add('js');

const all = <T extends Element>(selector: string, from: ParentNode = document): T[] => [
  ...from.querySelectorAll<T>(selector),
];
const one = <T extends Element>(selector: string, from: ParentNode = document): T | null =>
  from.querySelector<T>(selector);

// Theme. A page opened from a file, or a strict browser, may refuse the storage.

const THEME_KEY = 'ocarina-dashboard-theme';
const storage = {
  read(): string | null {
    try {
      return localStorage.getItem(THEME_KEY);
    } catch {
      return null;
    }
  },
  write(theme: string): void {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // The choice lasts as long as the page.
    }
  },
};
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const isDark = (): boolean =>
  root.dataset['theme'] === undefined ? systemDark.matches : root.dataset['theme'] === 'dark';
const stored = storage.read();
if (stored === 'light' || stored === 'dark') root.dataset['theme'] = stored;

const toggle = one<HTMLButtonElement>('[data-theme-toggle]');
const nameToggle = (): void => {
  if (toggle) toggle.textContent = isDark() ? 'Light theme' : 'Dark theme';
};
toggle?.addEventListener('click', () => {
  const theme = isDark() ? 'light' : 'dark';
  root.dataset['theme'] = theme;
  storage.write(theme);
  nameToggle();
});
systemDark.addEventListener('change', nameToggle);
nameToggle();

// Filters. The address has them, so that a link shows the same thing to someone else.

const form = one<HTMLFormElement>('.filters');
const search = one<HTMLInputElement>('[name=q]');
const tagSelect = one<HTMLSelectElement>('[name=tag]');
const tests = all<HTMLElement>('.test').map((element) => ({
  element,
  views: (element.dataset['views'] ?? '').split(' '),
  tags: JSON.parse(element.dataset['tags'] ?? '[]') as string[],
  text: [
    element.closest('.campaign')?.querySelector('h3')?.textContent,
    element.closest('.suite')?.querySelector('h4')?.textContent,
    one('.name', element)?.textContent,
    ...all('.error', element).map((error) => error.textContent),
  ]
    .join('\n')
    .toLowerCase(),
}));

const state = { view: '', q: '', tag: '' };

function show(): void {
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const test of tests) {
    const visible =
      (state.view === '' || test.views.includes(state.view)) &&
      (state.tag === '' || test.tags.includes(state.tag)) &&
      words.every((word) => test.text.includes(word));
    test.element.hidden = !visible;
    if (visible) shown += 1;
  }
  for (const group of all<HTMLElement>('.suite, .campaign')) {
    group.hidden = one('.test:not([hidden])', group) === null;
  }
  for (const button of all('[data-view]')) {
    button.setAttribute('aria-pressed', String(button.getAttribute('data-view') === state.view));
  }
  if (search && search.value !== state.q) search.value = state.q;
  if (tagSelect) tagSelect.value = state.tag;
  const status = one('.shown');
  if (status) status.textContent = `${String(shown)} of ${String(tests.length)} tests shown`;
  const empty = one<HTMLElement>('.empty');
  if (empty) empty.hidden = shown > 0;
}

function save(): void {
  const given = Object.entries(state).filter(([, value]) => value !== '');
  const hash = new URLSearchParams(given).toString();
  history.replaceState(null, '', hash === '' ? location.pathname + location.search : `#${hash}`);
  show();
}

/** `#t-…` opens a test, `#view=failed` filters. */
function follow(): void {
  const hash = location.hash.slice(1);
  if (hash.startsWith('t-')) {
    const details = document.getElementById(hash);
    if (!(details instanceof HTMLDetailsElement)) return;
    Object.assign(state, { view: '', q: '', tag: '' });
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
  state.view = given.get('view') ?? '';
  state.q = given.get('q') ?? '';
  state.tag = given.get('tag') ?? '';
  show();
}

form?.addEventListener('submit', (event) => {
  event.preventDefault();
});
search?.addEventListener('input', () => {
  state.q = search.value;
  save();
});
tagSelect?.addEventListener('change', () => {
  state.tag = tagSelect.value;
  save();
});
for (const button of all<HTMLElement>('[data-view]')) {
  button.addEventListener('click', () => {
    const view = button.dataset['view'] ?? '';
    state.view = state.view === view ? '' : view;
    save();
  });
}
one('[data-clear]')?.addEventListener('click', () => {
  Object.assign(state, { view: '', q: '', tag: '' });
  save();
  search?.focus();
});
for (const link of all('.kpis a')) {
  link.addEventListener('click', () => {
    one('#tests')?.scrollIntoView();
  });
}
// The same link twice does not change the address: the test must open all the same.
for (const link of all('.failures a')) link.addEventListener('click', () => setTimeout(follow));
addEventListener('hashchange', follow);
follow();

// Screenshots.

for (const image of all<HTMLImageElement>('.shot img')) {
  image.addEventListener('error', () => {
    const missing = document.createElement('span');
    missing.className = 'missing';
    missing.textContent = 'Screenshot missing';
    image.closest('.shot')?.replaceWith(missing);
  });
}

function zoom(opener: HTMLAnchorElement): void {
  // The other screenshots of the same test, in order.
  const group = all<HTMLAnchorElement>('.shot', opener.closest('.test') ?? document);
  let index = group.indexOf(opener);
  let level = 1;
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
  stage.setAttribute('aria-label', 'Screenshot');
  const image = document.createElement('img');
  stage.append(image);

  const draw = (): void => {
    const shot = group[index];
    if (!shot) return;
    const name = shot.dataset['title'] ?? '';
    title.textContent = `${name} (${String(index + 1)} of ${String(group.length)})`;
    dialog.setAttribute('aria-label', name);
    image.src = shot.href;
    image.alt = name;
    image.style.width = `${String(level * 100)}%`;
    // Marked, never disabled: a disabled button would lose the focus.
    previous.setAttribute('aria-disabled', String(index === 0));
    next.setAttribute('aria-disabled', String(index === group.length - 1));
    out.setAttribute('aria-disabled', String(level <= 0.25));
    more.setAttribute('aria-disabled', String(level >= 4));
  };
  const button = (label: string, text: string, act: () => void): HTMLButtonElement => {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = text;
    element.setAttribute('aria-label', label);
    element.addEventListener('click', act);
    return element;
  };
  const go = (step: number): void => {
    index = Math.min(group.length - 1, Math.max(0, index + step));
    stage.scrollTo(0, 0);
    draw();
  };
  const scale = (factor: number): void => {
    level = Math.min(4, Math.max(0.25, level * factor));
    draw();
  };
  const previous = button('Previous screenshot', '←', () => {
    go(-1);
  });
  const next = button('Next screenshot', '→', () => {
    go(1);
  });
  const out = button('Zoom out', '−', () => {
    scale(0.5);
  });
  const more = button('Zoom in', '+', () => {
    scale(2);
  });
  const close = button('Close', '×', () => {
    dialog.close();
  });
  head.append(title, previous, next, out, more, close);
  dialog.append(head, stage);
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' && level <= 1) go(-1);
    if (event.key === 'ArrowRight' && level <= 1) go(1);
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    opener.focus();
  });
  draw();
  document.body.append(dialog);
  dialog.showModal();
  close.focus();
}

for (const shot of all<HTMLAnchorElement>('.shot')) {
  shot.addEventListener('click', (event) => {
    // A new tab stays possible, as for any link.
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    zoom(shot);
  });
}
