const motionQuery = '(prefers-reduced-motion: no-preference)';
const slideClass = 'home-pager-slide';
const waitClass = 'home-pager-wait';
const durationMs = 460;
const staggerMs = 55;
const ease = 'cubic-bezier(0.33, 0, 0.2, 1)';

let installed = false;
let sliding = false;
let allowNative = false;
let nativeScrollTo: typeof window.scrollTo | undefined;

export function installHomePager(): void {
  if (typeof window === 'undefined' || installed) return;
  installed = true;
  nativeScrollTo = window.scrollTo.bind(window);
  window.scrollTo = patchedScrollTo;
  document.addEventListener('click', onPagerClick, true);
}

async function runSlide(button: HTMLButtonElement): Promise<void> {
  sliding = true;
  const html = document.documentElement;
  html.classList.add(slideClass);
  lockPagerButtons();
  scrollTopSmooth();

  try {
    const outgoing = listCards();
    const previousKey = cardKey(outgoing);
    await animateOut(outgoing);

    html.classList.add(waitClass);
    allowNative = true;
    button.disabled = false;
    button.click();
    button.disabled = true;
    allowNative = false;

    const incoming = await waitForNewCards(previousKey);
    await waitForTop();
    lockPagerButtons();
    placeIncoming(incoming);
    html.classList.remove(waitClass);
    await animateIn(incoming);
    await waitForTop();
  } finally {
    allowNative = false;
    clearCardStyles(listCards());
    html.classList.remove(slideClass, waitClass);
    unlockPagerButtons();
    sliding = false;
  }
}

async function animateOut(items: HTMLElement[]): Promise<void> {
  const viewport = document.documentElement.clientWidth;
  items.forEach((item, index) => {
    const left = item.getBoundingClientRect().left;
    const distance = viewport - left + 24;
    item.style.transition = slideTransition(index);
    item.style.transform = `translateX(${distance}px)`;
  });
  await wait(exitDuration(items.length));
}

function onPagerClick(event: MouseEvent): void {
  if (allowNative) return;
  const button = pagerButton(event.target);
  if (!button || button.disabled) return;
  if (!window.matchMedia(motionQuery).matches) return;
  if (listCards().length === 0) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  if (sliding) return;
  void runSlide(button);
}

function pagerButtons(): HTMLButtonElement[] {
  const buttons: HTMLButtonElement[] = [];
  for (const node of document.querySelectorAll('.blog-list-wrapper .sugar-pagination .btn-prev, .blog-list-wrapper .sugar-pagination .btn-next')) {
    if (node instanceof HTMLButtonElement) buttons.push(node);
  }
  return buttons;
}

function pagerButton(target: EventTarget | null): HTMLButtonElement | null {
  if (!(target instanceof Element)) return null;
  const button = target.closest('.blog-list-wrapper .sugar-pagination .btn-prev, .blog-list-wrapper .sugar-pagination .btn-next');
  return button instanceof HTMLButtonElement ? button : null;
}

async function waitForNewCards(previousKey: string): Promise<HTMLElement[]> {
  const started = Date.now();
  while (Date.now() - started < 1500) {
    const items = listCards();
    if (items.length > 0 && cardKey(items) !== previousKey) return items;
    await nextFrame();
  }
  return listCards();
}

function lastPagerPage(): number {
  let last = 1;
  for (const node of document.querySelectorAll('.blog-list-wrapper .sugar-pagination .sugar-pager li.number')) {
    const page = Number(node.textContent?.trim() ?? '');
    if (Number.isFinite(page) && page > last) last = page;
  }
  return last;
}

function patchedScrollTo(x: number, y: number): void;
function patchedScrollTo(options?: ScrollToOptions): void;
function patchedScrollTo(xOrOptions?: ScrollToOptions | number, y?: number): void {
  if (sliding && scrollsToTop(xOrOptions, y)) {
    scrollTopSmooth();
    return;
  }
  if (typeof xOrOptions === 'object') callNativeScroll(xOrOptions);
  else callNativeScroll(xOrOptions ?? 0, y ?? 0);
}

function unlockPagerButtons(): void {
  const current = currentPagerPage();
  const last = lastPagerPage();
  for (const button of pagerButtons()) {
    if (button.classList.contains('btn-prev')) button.disabled = current <= 1;
    else button.disabled = current >= last;
  }
}
function placeIncoming(items: HTMLElement[]): void {
  items.forEach((item) => {
    const right = item.getBoundingClientRect().right;
    item.style.transition = 'none';
    item.style.transform = `translateX(${-(right + 24)}px)`;
  });
  void document.body.offsetWidth;
}
function currentPagerPage(): number {
  const active = document.querySelector('.blog-list-wrapper .sugar-pagination .sugar-pager li.is-active');
  const page = Number(active?.textContent?.trim() ?? '1');
  return Number.isFinite(page) && page > 0 ? page : 1;
}

function callNativeScroll(x: number, y: number): void;
function callNativeScroll(options?: ScrollToOptions): void;
function callNativeScroll(xOrOptions?: ScrollToOptions | number, y?: number): void {
  const scroll = nativeScrollTo;
  if (!scroll) return;
  if (typeof xOrOptions === 'object') {
    scroll(xOrOptions);
    return;
  }
  scroll(xOrOptions ?? 0, y ?? 0);
}
async function animateIn(items: HTMLElement[]): Promise<void> {
  items.forEach((item, index) => {
    item.style.transition = slideTransition(index);
    item.style.transform = 'translateX(0)';
  });
  await wait(exitDuration(items.length));
}
function listCards(): HTMLElement[] {
  const cards: HTMLElement[] = [];
  for (const node of document.querySelectorAll('.blog-list-wrapper .blog-item')) {
    if (node instanceof HTMLElement) cards.push(node);
  }
  return cards;
}
function scrollsToTop(xOrOptions?: ScrollToOptions | number, y?: number): boolean {
  if (typeof xOrOptions === 'object') return (xOrOptions?.top ?? window.scrollY) === 0;
  return (y ?? 0) === 0;
}

function clearCardStyles(items: HTMLElement[]): void {
  for (const item of items) {
    item.style.transition = '';
    item.style.transform = '';
    item.style.opacity = '';
  }
}

async function waitForTop(): Promise<void> {
  const started = Date.now();
  while (window.scrollY > 1 && Date.now() - started < 2000) {
    await nextFrame();
  }
}

function slideTransition(index: number): string {
  const delay = index * staggerMs;
  return `transform ${durationMs}ms ${ease} ${delay}ms`;
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

function exitDuration(count: number): number {
  if (count <= 0) return 0;
  return durationMs + (count - 1) * staggerMs + 32;
}

function scrollTopSmooth(): void {
  if (window.scrollY <= 0) return;
  callNativeScroll({ behavior: 'smooth', top: 0 });
}

function cardKey(items: HTMLElement[]): string {
  return items.map((item) => item.getAttribute('href') ?? '').join('|');
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function lockPagerButtons(): void {
  for (const button of pagerButtons()) button.disabled = true;
}
