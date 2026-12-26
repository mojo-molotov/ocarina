import { isPhoneOrTablet } from './device.ts';
import { playEffect } from './site-sound.ts';

const motionQuery = '(prefers-reduced-motion: no-preference)';
const slideClass = 'home-pager-slide';
const leavingClass = 'home-pager-leaving';
const waitClass = 'home-pager-wait';
const durationMs = 460;
const staggerMs = 55;
// The last card looks still this long before its transition ends.
const tailMs = 170;
const scrollMs = 400;
// The pagination may come this close to a card that is still leaving.
const nearPx = 12;
const ease = 'cubic-bezier(0.33, 0, 0.2, 1)';

let installed = false;
let sliding = false;
let slides = 0;
let glide: undefined | Glide;

/* Moves the list's height and the page's scroll in the same frames, so the
   pagination travels in one line from where it was to where it will be. */
type Glide = {
  list: HTMLElement;
  stop: () => void;
  freed: boolean;
};
let allowNative = false;
let nativeScrollTo: typeof window.scrollTo | undefined;

export function installHomePager(): void {
  if (typeof window === 'undefined' || installed || isPhoneOrTablet()) return;
  installed = true;
  nativeScrollTo = window.scrollTo.bind(window);
  window.scrollTo = patchedScrollTo;
  document.addEventListener('click', onPagerClick, true);
}

/* Returns when the new cards may come in: the old ones are out and the page is
   back at its top. */
function startGlide(outgoing: HTMLElement[], incoming: HTMLElement[], span: number, back: boolean): number {
  glide?.stop();
  glide = undefined;
  const out = exitDuration(outgoing.length);
  const pager = pagerElement();
  const list = listElement();
  if (!pager || !list) return out;

  list.style.height = '';
  const goal = pagerOffset(list, pager);
  list.style.height = `${span}px`;

  const start = window.scrollY;
  const rise = Math.max(0, span - start - goal);
  const wait = clearTime(outgoing, pager, back) - scrollMs * Math.cbrt(nearPx / (4 * Math.max(nearPx, start + rise)));
  const delay = start + rise > nearPx ? Math.max(0, wait) : 0;
  const scrollEnd = start > 0 ? Math.max(out, delay + scrollMs) : out;
  const from = span - start;
  const last = scrollEnd + exitDuration(incoming.length);
  const total = goal > from ? Math.min(last, ...aheadTimes(incoming, pager, list, { scrollEnd, delay, back, from, goal })) : last;

  const controller = new AbortController();
  const current: Glide = {
    stop: () => {
      controller.abort();
    },
    freed: false,
    list
  };
  glide = current;

  // Whoever scrolls during the slide takes the page back.
  const free = (): void => {
    current.freed = true;
  };
  for (const type of ['wheel', 'touchmove'] as const) {
    window.addEventListener(type, free, { signal: controller.signal, passive: true });
  }

  const started = performance.now();
  const frame = (): void => {
    if (controller.signal.aborted) return;
    const elapsed = performance.now() - started;
    const share = easeInOut((elapsed - delay) / (total - delay));
    const scroll = Math.round(start * (1 - easeInOut((elapsed - delay) / (scrollEnd - delay))));
    if (!current.freed) callNativeScroll({ behavior: 'instant', top: scroll });
    list.style.height = `${Math.max(0, from + (goal - from) * share + scroll)}px`;
    if (elapsed < total) requestAnimationFrame(frame);
  };
  frame();
  return scrollEnd;
}

/* A copy of the old cards leaves while the new ones already wait, unseen, in the
   list: where the pagination has to end up is known from the first frame. */
async function runSlide(button: HTMLButtonElement): Promise<void> {
  sliding = true;
  slides += 1;
  const slide = slides;
  const html = document.documentElement;
  const focused = document.activeElement;
  const back = button.classList.contains('btn-prev');
  const previousKey = cardKey(listCards());
  const list = listElement();
  const pager = pagerElement();
  const span = list && pager ? pagerOffset(list, pager) : 0;
  html.classList.add(slideClass);
  const leaving = copyList(list);
  if (list) list.style.height = `${span}px`;
  document.body.style.minHeight = `${document.body.offsetHeight}px`;
  html.classList.add(waitClass);
  lockPager();

  try {
    // A button ignores a click made from within its own click.
    await nextFrame();
    allowNative = true;
    button.disabled = false;
    button.click();
    allowNative = false;
    lockPager();

    const incoming = await waitForNewCards(previousKey);
    lockPager();
    clearCardStyles(incoming);
    const outgoing = [...(leaving?.querySelectorAll<HTMLElement>('.blog-item') ?? [])];
    const arrival = startGlide(outgoing, incoming, span, back);
    animateOut(outgoing, back);
    await wait(arrival);
    await waitForTop();

    placeIncoming(incoming, back);
    leaving?.remove();
    html.classList.remove(waitClass);
    await animateIn(incoming);
  } finally {
    allowNative = false;
    leaving?.remove();
    html.classList.remove(slideClass, waitClass);
    unlockPager();
    if (focused instanceof HTMLElement && focused.closest('.sugar-pagination')) focused.focus({ preventScroll: true });
    sliding = false;
  }

  // A click during the tail starts the next slide from where the cards are.
  await wait(tailMs + 32);
  if (slide !== slides) return;
  clearCardStyles(listCards());
  endGlide();
}

/* On its way down, the pagination has to be below each new card before that card
   reaches it: how long the whole way may take, seen from each of them. */
function aheadTimes(
  items: HTMLElement[],
  pager: HTMLElement,
  list: HTMLElement,
  way: { scrollEnd: number; delay: number; back: boolean; from: number; goal: number }
): number[] {
  const { right, left } = pagerSides(pager);
  const width = document.documentElement.clientWidth;
  const top = list.getBoundingClientRect().top;
  return items.map((item, index) => {
    const card = item.getBoundingClientRect();
    const share = way.back ? (width + 24 - right) / (width + 24 - card.left) : (left + 24) / (card.right + 24);
    const reached = way.scrollEnd + index * staggerMs + durationMs * easeTime(Math.min(1, Math.max(0, share)));
    const passed = (card.bottom - top + 4 - way.from) / (way.goal - way.from);
    if (passed <= 0) return Infinity;
    return way.delay + (reached - way.delay) / easeInOutTime(Math.min(1, passed));
  });
}

function copyList(list: HTMLElement | null): HTMLElement | undefined {
  if (!list) return undefined;
  const copy = list.cloneNode(true) as HTMLElement;
  const cards = listCards();
  copy.querySelectorAll<HTMLElement>('.blog-item').forEach((card, index) => {
    const from = cards[index];
    card.style.transition = 'none';
    if (from) card.style.transform = `translateX(${shiftOf(from)}px)`;
  });
  copy.classList.add(leavingClass);
  copy.inert = true;
  copy.style.top = `${list.offsetTop}px`;
  copy.style.left = `${list.offsetLeft}px`;
  copy.style.width = `${list.offsetWidth}px`;
  list.parentElement?.append(copy);
  void copy.offsetWidth;
  return copy;
}

/* When the last card to leave has gone past the pagination. */
function clearTime(items: HTMLElement[], pager: HTMLElement, back: boolean): number {
  const { right, left } = pagerSides(pager);
  const times = items.map((item, index) => {
    const card = item.getBoundingClientRect();
    const needed = back ? card.right - left : right - card.left;
    const share = Math.min(1, Math.max(0, needed / Math.abs(exitDistance(item, back) - shiftOf(item))));
    return index * staggerMs + durationMs * easeTime(share);
  });
  return Math.max(0, ...times);
}

function onPagerClick(event: MouseEvent): void {
  if (allowNative) return;
  const button = pagerButton(event.target);
  if (!button || button.disabled) return;
  if (listCards().length === 0) return;
  if (!sliding) playEffect('home-transition');
  if (!window.matchMedia(motionQuery).matches) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  if (sliding) return;
  void runSlide(button);
}

function placeIncoming(items: HTMLElement[], back: boolean): void {
  const viewport = document.documentElement.clientWidth;
  items.forEach((item) => {
    const { right, left } = item.getBoundingClientRect();
    const distance = back ? viewport - left + 24 : -(right + 24);
    item.style.transition = 'none';
    item.style.transform = `translateX(${distance}px)`;
  });
  void document.body.offsetWidth;
}

function unlockPager(): void {
  const current = currentPagerPage();
  const last = lastPagerPage();
  for (const button of pagerButtons()) {
    button.disabled = button.classList.contains('btn-prev') ? current <= 1 : current >= last;
  }
  const pager = pagerElement();
  const input = pager?.querySelector('input');
  if (input) input.disabled = false;
  if (pager) pager.inert = false;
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

/* The time at which `ease` has covered a share of the way. */
function easeTime(share: number): number {
  let low = 0;
  let high = 1;
  for (let step = 0; step < 20; step += 1) {
    const t = (low + high) / 2;
    if (t * t * (3 - 2 * t) < share) low = t;
    else high = t;
  }
  const t = high;
  return 3 * 0.33 * (1 - t) ** 2 * t + 3 * 0.2 * (1 - t) * t ** 2 + t ** 3;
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

function pagerSides(pager: HTMLElement): { right: number; left: number } {
  const parts = [...pager.children].map((part) => part.getBoundingClientRect());
  return { right: Math.max(...parts.map((part) => part.right)), left: Math.min(...parts.map((part) => part.left)) };
}

async function animateIn(items: HTMLElement[]): Promise<void> {
  items.forEach((item, index) => {
    item.style.transition = slideTransition(index);
    item.style.transform = 'translateX(0)';
  });
  await wait(Math.max(0, exitDuration(items.length) - tailMs - 32));
}

function patchedScrollTo(x: number, y: number): void;
function patchedScrollTo(options?: ScrollToOptions): void;
function patchedScrollTo(xOrOptions?: ScrollToOptions | number, y?: number): void {
  if (sliding && scrollsToTop(xOrOptions, y)) {
    return;
  }
  if (typeof xOrOptions === 'object') callNativeScroll(xOrOptions);
  else callNativeScroll(xOrOptions ?? 0, y ?? 0);
}
function currentPagerPage(): number {
  const active = document.querySelector('.blog-list-wrapper .sugar-pagination .sugar-pager li.is-active');
  const page = Number(active?.textContent?.trim() ?? '1');
  return Number.isFinite(page) && page > 0 ? page : 1;
}

function listCards(): HTMLElement[] {
  const cards: HTMLElement[] = [];
  for (const node of document.querySelectorAll(`.blog-list-wrapper > ul:not(.${leavingClass}) .blog-item`)) {
    if (node instanceof HTMLElement) cards.push(node);
  }
  return cards;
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
function exitDistance(item: HTMLElement, back: boolean): number {
  const { right, left } = item.getBoundingClientRect();
  const shift = shiftOf(item);
  return back ? -(right - shift + 24) : document.documentElement.clientWidth - (left - shift) + 24;
}

/* Arrows, page numbers and the "Go to" field, for the mouse and the keyboard. */
function lockPager(): void {
  for (const button of pagerButtons()) button.disabled = true;
  const pager = pagerElement();
  const input = pager?.querySelector('input');
  if (input) input.disabled = true;
  if (pager) pager.inert = true;
}
/* Next sends the cards to the right, Previous sends them back to the left. */
function animateOut(items: HTMLElement[], back: boolean): void {
  items.forEach((item, index) => {
    item.style.transition = slideTransition(index);
    item.style.transform = `translateX(${exitDistance(item, back)}px)`;
  });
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
  while (window.scrollY > 1 && !glide?.freed && Date.now() - started < 2000) {
    await nextFrame();
  }
}

function pagerOffset(list: HTMLElement, pager: HTMLElement): number {
  return pager.getBoundingClientRect().top - list.getBoundingClientRect().top;
}
function endGlide(): void {
  glide?.stop();
  if (glide) glide.list.style.height = '';
  document.body.style.minHeight = '';
  glide = undefined;
}
function easeInOut(ratio: number): number {
  const t = Math.min(1, Math.max(0, ratio));
  return t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
}
function slideTransition(index: number): string {
  const delay = index * staggerMs;
  return `transform ${durationMs}ms ${ease} ${delay}ms`;
}
function listElement(): HTMLElement | null {
  return document.querySelector<HTMLElement>(`.blog-list-wrapper > ul:not(.${leavingClass})`);
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

function pagerElement(): HTMLElement | null {
  return document.querySelector<HTMLElement>('.blog-list-wrapper .sugar-pagination');
}

function exitDuration(count: number): number {
  if (count <= 0) return 0;
  return durationMs + (count - 1) * staggerMs + 32;
}

function easeInOutTime(share: number): number {
  return share < 0.5 ? Math.cbrt(share / 4) : 1 - Math.cbrt((1 - share) / 4);
}

function cardKey(items: HTMLElement[]): string {
  return items.map((item) => item.getAttribute('href') ?? '').join('|');
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function shiftOf(item: HTMLElement): number {
  return new DOMMatrixReadOnly(getComputedStyle(item).transform).m41;
}
