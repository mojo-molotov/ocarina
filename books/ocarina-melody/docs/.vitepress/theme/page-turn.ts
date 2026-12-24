import type { Component, App } from 'vue';
import type { Router } from 'vitepress';
import type {} from 'vitepress/client';

import { withBase } from 'vitepress';
import { render, h } from 'vue';

import { canHover } from './touch-hover.ts';
import coverUrl from './assets/bg.png';

const desktopQuery = '(min-width: 60rem)';
const motionQuery = '(prefers-reduced-motion: no-preference)';
const articleSelector = '.VPDoc .content-container';
const metaSelector = '.VPDoc .meta-des';
const maxTilt = 0.3;
const bezier = { x1: 0.37, x2: 0.22, y1: 0.0, y2: 1 } as const;

/* A page alone takes `aloneMs`. Several take their time, each leaving `gapAt`
   behind the one before: close enough for one book, far enough apart to count
   them. The more there are, the faster each one goes. One that starts late
   hurries until it has caught up. */
const aloneMs = 1680;
const slowMs = 3600;
const fastMs = 3200;
const stepMs = 70;
const gapAt = 0.05;
const hurry = 1;
const inertiaMs = 110;
const patienceMs = 700;

/* Several pages go one too far: that last leaf brakes on its way to `beyondAt`,
   hangs there, then comes back and lays the target down. Past either end of the
   book is its cover. */
const beyondAt = 0.32;
const brake = 0.75;
const hangMs = 340;
const returnMs = 3000;
const returnAloneMs = 2200;

/* A click that sends a page the other way is a hesitation: the page brakes, stays
   in the air for a moment, then leaves again slowly. */
const hesitateMs = 650;
const haltMs = 110;

/* The first moments of a leaf hardly show: several pages go through them faster. */
const rushUntil = 0.12;
const rush = 1.5;
const cover = '';

/* The text of pages that only pass by is softened: at full strength it flickers. */
const passingFrom = 3;

/* Shadows fade over this last stretch, so nothing is left to vanish at the edge. */
const fadePx = 320;

/* A stack of leaves lying on `base`. Leaf n shows pages[n], its back shows
   pages[n + 1], and the base shows the last page. */
type Turn = {
  articles: Map<string, Article>;
  direction: TurnDirection;
  under: HTMLElement;
  signature: string;
  over: HTMLElement;
  base: HTMLElement;
  root: HTMLElement;
  settled: boolean;
  beyond: boolean;
  pages: string[];
  target: string;
  leaves: Leaf[];
  count: number;
  shade: number;
  since: number;
  box: DOMRect;
};

type Leaf = {
  shadow: HTMLElement;
  sheet: HTMLElement;
  paper: HTMLElement;
  shade: HTMLElement;
  hesitates: boolean;
  back: HTMLElement;
  over: HTMLElement;
  turned: number;
  pause: number;
  speed: number;
};

type Article = { element: HTMLElement; scroll: number; width: number; left: number; top: number };

type TurnDirection = 'forward' | 'back';

type Point = { x: number; y: number };

const built = new Map<string, Promise<HTMLElement | undefined>>();
const flat = 'polygon(0 0, 100% 0, 100% 100%, 0 100%)';

let installed = false;
let shown = '';
let request = 0;
let vueApp: undefined | App;
let current: undefined | Turn;
let coverImage: HTMLImageElement | undefined;

export function installPageTurn(router: Router, app: App): void {
  if (typeof window === 'undefined' || installed) return;
  installed = true;
  vueApp = app;
  shown = normalizePath(location.pathname);

  const go = router.go.bind(router);
  router.go = async (href, options) => {
    const target = new URL(href, location.origin);
    await navigate(target, async () => {
      await go(href, options);
    });
  };

  window.addEventListener(
    'popstate',
    () => {
      const target = new URL(location.href);
      void navigate(target, async () => {
        await waitForRoute(router, normalizePath(target.pathname));
      });
    },
    true
  );

  // Hovering the list is enough notice to have the pages in between ready.
  document.addEventListener(
    'pointerover',
    (event) => {
      if (!(event.target instanceof Element) || !event.target.closest('.VPSidebar') || !canTurn()) return;
      for (const path of docLinks().keys()) void builtArticle(path);
      void loadCover();
    },
    { passive: true }
  );
}

/* Moves every leaf by one frame. Returns false once the target lies flat. */
function advance(turn: Turn, elapsed: number): boolean {
  const { leaves, pages } = turn;
  const landing = pages.indexOf(turn.target);
  if (turn.beyond && (leaves[landing]?.turned ?? 1) >= beyondAt) turn.beyond = false;
  const goal = turn.beyond ? landing + 1 : landing;
  const pace = 1 / (turn.count > 1 ? Math.max(fastMs, slowMs - stepMs * (turn.count - 2)) : aloneMs);

  // The first leaf waits until every page can be shown.
  const ready = pages.slice(1, goal + 1).every((path) => isReady(turn, path));
  // Shadows that close together would add up: the stack shares one.
  const moving = leaves.filter((leaf) => leaf.turned > 0).length;
  turn.shade += (Math.max(1, moving) ** -0.4 - turn.shade) * Math.min(1, elapsed / inertiaMs);
  leaves.forEach((leaf, index) => {
    const previous = leaves[index - 1];
    const ahead = index < goal;
    const limit = previous && previous.turned < 1 ? previous.turned - gapAt : 1;
    const waits = leaf.turned === 0 && (limit <= 0 || !ready);
    if (ahead ? waits : leaf.turned === 0) {
      leaf.speed = 0;
      return;
    }

    // Measured from the first leaf, so that latecomers close in as one block.
    const late = Math.max(0, (leaves[0]?.turned ?? 0) - index * gapAt - leaf.turned);
    const last = turn.count > 1 && index === landing;
    const braking = last && turn.beyond ? 1 - brake * Math.min(1, leaf.turned / beyondAt) : 1;
    leaf.pause = Math.max(0, leaf.pause - elapsed);
    const drive = ahead ? pace * (1 + hurry * late) * braking : -1 / (turn.count > 1 ? returnMs : returnAloneMs);
    const rushes = turn.count > 1 && (ahead || landing === -1) && !last;
    const wanted = leaf.pause > 0 ? 0 : drive * (rushes ? 1 + rush * Math.max(0, 1 - leaf.turned / rushUntil) : 1);
    const inertia = leaf.pause > 0 ? haltMs : last || leaf.hesitates ? hangMs : inertiaMs;
    leaf.speed = leaf.turned === 0 ? wanted : leaf.speed + (wanted - leaf.speed) * Math.min(1, elapsed / inertia);
    const next = Math.min(1, Math.max(0, leaf.turned + leaf.speed * elapsed));
    leaf.turned = ahead ? Math.max(leaf.turned, Math.min(limit, next)) : next;
    applyTurn(turn, leaf);
  });

  while (leaves[0]?.turned === 1 && goal > 0 && pages[0] !== turn.target) {
    removeLeaf(leaves.shift());
    pages.shift();
  }
  while (leaves.length > 0 && leaves.at(-1)?.turned === 0 && leaves.length > Math.max(0, pages.indexOf(turn.target) + (turn.beyond ? 1 : 0))) {
    const leaf = leaves.pop();
    pages.pop();
    // The page that has just landed is handed over as it is: drawn again, it would blink.
    if (leaf) {
      turn.base.dataset['page'] = pages.at(-1) ?? turn.target;
      turn.base.replaceChildren(...leaf.sheet.childNodes);
    }
    removeLeaf(leaf);
  }

  // Only the first leaf still lying flat can be seen, through the ones above it.
  let covered = false;
  for (const leaf of leaves) {
    leaf.sheet.hidden = covered;
    if (leaf.turned === 0) covered = true;
  }
  turn.base.hidden = covered;
  followPage(turn);

  if (leaves.length > 0) return true;
  if (pages[0] !== turn.target) {
    aim(turn);
    return true;
  }
  return !turn.settled;
}

function applyTurn(turn: Turn, leaf: Leaf): void {
  leaf.over.hidden = leaf.turned === 0;
  leaf.shadow.hidden = leaf.turned === 0;
  if (leaf.turned === 0) {
    leaf.sheet.style.clipPath = flat;
    return;
  }

  const { height, width } = turn.box;
  const progress = easeBezier(leaf.turned);
  const tilt = maxTilt * (1 - progress);
  const normal = { x: Math.cos(tilt), y: Math.sin(tilt) };
  const fold = (width * normal.x + height * normal.y) * (1 - progress);
  const depth = (point: Point): number => point.x * normal.x + point.y * normal.y - fold;
  const flip = (point: Point): Point => ({ x: width - point.x, y: point.y });
  const place = (point: Point): Point => (turn.direction === 'forward' ? point : flip(point));
  const reflect = (point: Point): Point => {
    const over = 2 * depth(point);
    return { x: point.x - over * normal.x, y: point.y - over * normal.y };
  };

  const page = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { y: height, x: width },
    { y: height, x: 0 }
  ];
  const lying = keepSide(page, (point) => -depth(point));
  const lifted = keepSide(page, depth);
  const folded = polygon(lifted.map((point) => place(reflect(point))));

  leaf.sheet.style.clipPath = polygon(lying.map(place));
  leaf.shadow.style.clipPath = polygon(lifted.map(place));
  leaf.paper.style.clipPath = folded;
  leaf.shade.style.clipPath = folded;

  // The back is printed the other way round, so folding it over makes it readable.
  const print2d = (point: Point): Point => place(reflect(place(flip(point))));
  const origin = print2d({ x: 0, y: 0 });
  const across = print2d({ x: 1, y: 0 });
  const down = print2d({ x: 0, y: 1 });
  const matrix = [across.x - origin.x, across.y - origin.y, down.x - origin.x, down.y - origin.y, origin.x, origin.y];
  leaf.back.style.clipPath = polygon(lifted.map((point) => flip(place(point))));
  leaf.back.style.transform = `matrix(${matrix.join(', ')})`;

  const fade = String(turn.shade * Math.min(1, fold / fadePx));
  leaf.over.style.setProperty('--turn-fade', fade);
  leaf.shadow.style.setProperty('--turn-fade', fade);

  // Both gradients run along the fold's normal, with the fold itself at --turn-fold.
  const facing = turn.direction === 'forward' ? normal.x : -normal.x;
  for (const element of [leaf.shade, leaf.shadow]) {
    element.style.setProperty('--turn-angle', `${Math.atan2(facing, -normal.y)}rad`);
    element.style.setProperty('--turn-fold', `${fold}px`);
  }
}

function openTurn(source: HTMLElement, from: string): Turn {
  const box = sheetBox(source);
  const root = layer('page-turn-stage');
  root.setAttribute('aria-hidden', 'true');
  root.inert = true;
  root.style.top = `${box.top}px`;
  root.style.left = `${box.left}px`;
  root.style.width = `${box.width}px`;
  root.style.height = `${box.height}px`;

  const base = layer('page-turn-sheet');
  const under = layer('page-turn-pile');
  const over = layer('page-turn-pile');
  under.append(base);
  root.append(under, over);

  const turn: Turn = {
    articles: new Map([[from, copyArticle(source, box)]]),
    signature: layoutSignature(),
    since: performance.now(),
    direction: 'forward',
    settled: false,
    beyond: false,
    pages: [from],
    target: from,
    leaves: [],
    count: 1,
    shade: 1,
    under,
    base,
    root,
    over,
    box
  };
  print(turn, base, from);
  document.body.append(root);

  let last = performance.now();
  const frame = (now: number): void => {
    const elapsed = Math.min(50, Math.max(0, now - last));
    last = now;
    if (current !== turn) return;
    if (turn.signature !== layoutSignature() || !advance(turn, elapsed)) {
      root.remove();
      current = undefined;
      return;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return turn;
}

/* A click during a turn redirects the stack from where it is: nothing restarts. */
async function navigate(target: URL, update: () => Promise<void>): Promise<void> {
  const path = normalizePath(target.pathname);
  const from = shown;
  const source = document.querySelector(articleSelector);
  if (path === from || !canTurn() || !isDocPath(from) || !isDocPath(path) || !(source instanceof HTMLElement)) {
    // Leaving for the home page, or anywhere else, drops a turn under way.
    if (path !== from) closeTurn();
    await update();
    shown = normalizePath(location.pathname);
    return;
  }

  request += 1;
  const ticket = request;
  shown = path;
  current ??= openTurn(source, from);
  const turn = current;
  turn.settled = false;
  turn.since = performance.now();
  turn.target = path;
  aim(turn);

  try {
    await update();
    await nextFrame();
  } finally {
    if (ticket === request && turn === current) {
      const incoming = document.querySelector(articleSelector);
      if (incoming instanceof HTMLElement) receive(turn, path, copyArticle(incoming, turn.box));
      turn.settled = true;
    }
  }
}

async function readArticle(href: string): Promise<HTMLElement | undefined> {
  const article = import.meta.env.DEV ? await renderArticle(href) : await fetchArticle(href);
  const live = document.querySelector(articleSelector);
  if (!live || !article) return undefined;

  const line = document.querySelector(metaSelector)?.cloneNode(true);
  if (line instanceof HTMLElement) {
    for (const item of line.children) if (item instanceof HTMLElement && !item.matches('.author')) item.style.visibility = 'hidden';
    article.querySelector('h1')?.after(line);
  }

  const probe = layer('page-turn-probe');
  probe.style.width = `${live.getBoundingClientRect().width}px`;
  probe.append(article);
  document.body.append(probe);
  dropBelow(article, article, probe.getBoundingClientRect().top + window.screen.height);
  probe.remove();
  detach(article);
  return article;
}

/* From the article list to the table of contents, or to the edges of the window
   when they are closed or absent: the sheet leaves by sliding under them. */
function sheetBox(source: HTMLElement): DOMRect {
  const article = source.getBoundingClientRect();
  const { clientWidth, classList } = document.documentElement;
  const listClosed = isListClosed(classList);
  const list = listClosed ? undefined : document.querySelector('.VPSidebar')?.getBoundingClientRect();
  const contents = document.querySelector('.VPDocAsideOutline')?.getBoundingClientRect();

  const top = Math.max(0, document.querySelector('.VPNavBar')?.getBoundingClientRect().bottom ?? 0);
  const left = Math.max(0, Math.min(list?.right ?? 0, article.left));
  const right = contents && contents.width > 0 && contents.height > 0 ? Math.max(contents.left, article.right) : clientWidth;
  return new DOMRect(left, top, Math.max(0, right - left), Math.max(0, window.innerHeight - top));
}

/* Shows a page on one side of a leaf, now or as soon as its text arrives. */
function print(turn: Turn, side: HTMLElement, path: string): void {
  if (side.dataset['page'] === path && side.hasChildNodes()) return;
  side.dataset['page'] = path;
  if (path === cover) {
    side.replaceChildren(layer('page-turn-cover'));
    return;
  }
  const article = turn.articles.get(path);
  side.replaceChildren(...(article ? [article.element.cloneNode(true)] : []));
  if (article || path === turn.target) return;

  void builtArticle(path).then((element) => {
    if (!element || turn.articles.has(path) || !turn.root.isConnected) return;
    const like = turn.articles.values().next().value;
    if (!like) return;
    receive(turn, path, { top: like.top + like.scroll, width: like.width, left: like.left, scroll: 0, element });
  });
}

/* Pages on their way out or back are softened, but not the target, the page
   being left, nor the one shown past the target. */
function soften(turn: Turn): void {
  const { leaves, pages } = turn;
  const landing = pages.indexOf(turn.target);
  const passes = (index: number): boolean => turn.count >= passingFrom && index > 0 && index !== landing && !(turn.beyond && index === landing + 1);
  // What can already be read keeps its strength: it would fade under the eyes.
  const mark = (element: HTMLElement, passing: boolean, seen: boolean): void => {
    const { classList } = element;
    classList.toggle('page-turn-passing', passing && (!seen || classList.contains('page-turn-passing')));
  };
  leaves.forEach((leaf, index) => {
    mark(leaf.sheet, passes(index), (leaves[index - 1]?.turned ?? 1) > 0);
    mark(leaf.over, passes(index + 1), leaf.turned > 0);
  });
}

function aim(turn: Turn): void {
  addLeaves(turn);
  const landing = turn.pages.indexOf(turn.target);
  turn.count = turn.leaves.filter((leaf, index) => (index < landing ? leaf.turned < 1 : leaf.turned > 0)).length;
  turn.leaves.forEach((leaf, index) => {
    const ahead = index < landing + (turn.beyond ? 1 : 0);
    if (leaf.turned === 0 || (ahead ? leaf.speed >= 0 : leaf.speed <= 0)) return;
    leaf.hesitates = true;
    leaf.pause = hesitateMs;
  });
  // A target dropped before its article came is now a page like the others.
  for (const side of turn.root.querySelectorAll<HTMLElement>('[data-page]')) {
    if (!side.hasChildNodes()) print(turn, side, side.dataset['page'] ?? turn.target);
  }
  soften(turn);
}

function addLeaf(turn: Turn, front: string, behind: string): Leaf {
  const shadow = layer('page-turn-shadow');
  const sheet = layer('page-turn-sheet');
  const over = layer('page-turn-pile');
  const lift = layer('page-turn-lift');
  const paper = layer('page-turn-paper');
  const back = layer('page-turn-back');
  const shade = layer('page-turn-shade');

  lift.append(paper);
  over.append(lift, back, shade);
  turn.base.after(shadow, sheet);
  turn.over.append(over);
  print(turn, sheet, front);
  print(turn, back, behind);

  const leaf: Leaf = { hesitates: false, turned: 0, pause: 0, speed: 0, shadow, sheet, paper, shade, back, over };
  applyTurn(turn, leaf);
  return leaf;
}

/* Adds the leaves that lead to the target, unless the stack already holds it or
   has to be turned back first. */
function addLeaves(turn: Turn): void {
  const { leaves, pages } = turn;
  turn.beyond = false;
  if (!pages.includes(turn.target)) {
    const last = pages.findLast((path) => path !== cover) ?? turn.target;
    const direction = turnDirection(last, turn.target);
    if (leaves.length > 0 && direction !== turn.direction) return;
    turn.direction = direction;
    for (const path of pagesBetween(last, turn.target)) stack(turn, path);
  }

  const landing = pages.indexOf(turn.target);
  if (leaves.slice(0, landing).filter((leaf) => leaf.turned < 1).length < 2) return;
  if (landing === leaves.length) stack(turn, pageAfter(turn.target, turn.direction));
  turn.beyond = true;
}

/* The dev server has no built HTML: the page is drawn from its source instead,
   in the frame of the open one. */
async function renderArticle(href: string): Promise<HTMLElement | undefined> {
  const page = (await import(/* @vite-ignore */ href.replace(/(\.html)?$/, '.md'))) as { default: Component };
  const frame = document.querySelector(articleSelector)?.cloneNode(true);
  if (!(frame instanceof HTMLElement) || !vueApp) return undefined;

  const node = h(page.default);
  node.appContext = vueApp._context;
  const host = document.createElement('div');
  render(node, host);
  frame.querySelector('.vp-doc')?.replaceChildren(...host.cloneNode(true).childNodes);
  render(null, host);
  return frame;
}

/* The page under the stage still scrolls, and moves when its scrollbar or images
   come in: its copies follow, so nothing jumps when the stage goes. */
function followPage(turn: Turn): void {
  const article = document.querySelector(articleSelector);
  if (!turn.settled || !article) return;
  const { width, left, top } = article.getBoundingClientRect();
  for (const side of turn.root.querySelectorAll<HTMLElement>('[data-page]')) {
    const copy = side.firstElementChild;
    if (side.dataset['page'] !== turn.target || !(copy instanceof HTMLElement)) continue;
    copy.style.left = `${left - turn.box.left}px`;
    copy.style.top = `${top - turn.box.top}px`;
    copy.style.width = `${width}px`;
  }
}

function copyArticle(source: HTMLElement, box: DOMRect): Article {
  const { width, left, top } = source.getBoundingClientRect();
  const element = source.cloneNode(true) as HTMLElement;
  dropBelow(source, element, window.innerHeight * 2);
  detach(element);
  const article = { scroll: window.scrollY, left: left - box.left, top: top - box.top, element, width };
  element.classList.add('page-turn-copy');
  element.style.width = `${width}px`;
  element.style.left = `${article.left}px`;
  element.style.top = `${article.top}px`;
  return article;
}

function keepSide(points: Point[], side: (point: Point) => number): Point[] {
  const kept: Point[] = [];
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length] ?? point;
    const here = side(point);
    const there = side(next);
    if (here >= 0) kept.push(point);
    if (here * there < 0) {
      const ratio = here / (here - there);
      kept.push({ x: point.x + (next.x - point.x) * ratio, y: point.y + (next.y - point.y) * ratio });
    }
  });
  return kept;
}

function receive(turn: Turn, path: string, article: Article): void {
  const { element, width, left, top } = article;
  element.classList.add('page-turn-copy');
  element.style.width = `${width}px`;
  element.style.left = `${left}px`;
  element.style.top = `${top}px`;
  turn.articles.set(path, article);
  for (const side of turn.root.querySelectorAll<HTMLElement>('[data-page]')) {
    if (side.dataset['page'] === path) side.replaceChildren(element.cloneNode(true));
  }
}

/* Articles run to 13,000px: what starts below the window is not worth painting. */
function dropBelow(source: Element, copy: Element, limit: number): void {
  const copies = [...copy.children];
  const dropped: Element[] = [];
  [...source.children].forEach((child, index) => {
    const twin = copies[index];
    if (!twin) return;
    const { bottom, top } = child.getBoundingClientRect();
    if (top > limit) dropped.push(twin);
    else if (bottom > limit) dropBelow(child, twin, limit);
  });
  for (const element of dropped) element.remove();
}

/* Makes a copy safe to show beside the page. The theme deletes every .meta-des
   when the page changes, but not its twin. */
function detach(root: HTMLElement): void {
  for (const line of root.querySelectorAll('.meta-des')) line.classList.replace('meta-des', 'new-line-meta-des');
  root.removeAttribute('id');
  for (const node of root.querySelectorAll('[id]')) node.removeAttribute('id');
  // An image that loads or decodes on the way would pop in during the turn.
  for (const image of root.querySelectorAll('img')) {
    image.loading = 'eager';
    image.decoding = 'sync';
  }
}

function easeBezier(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  let guess = t;
  for (let step = 0; step < 6; step += 1) {
    const x = sampleBezier(guess, bezier.x1, bezier.x2) - t;
    const dx = sampleBezierDerivative(guess, bezier.x1, bezier.x2);
    if (Math.abs(x) < 0.0001 || dx === 0) break;
    guess -= x / dx;
  }
  return sampleBezier(guess, bezier.y1, bezier.y2);
}

function docLinks(): Map<string, string> {
  const links = new Map<string, string>();
  for (const link of document.querySelectorAll('.VPSidebar a[href], .recommend-container a[href]')) {
    if (!(link instanceof HTMLAnchorElement)) continue;
    const path = normalizePath(link.pathname);
    if (isDocPath(path) && !links.has(path)) links.set(path, link.pathname);
  }
  return links;
}

/* The article of a page that is not open, read from its built HTML. The line
   under the title is added by the browser, so it keeps the author and room
   for the rest. */
async function builtArticle(path: string): Promise<HTMLElement | undefined> {
  const known = built.get(path);
  if (known) return known;
  const href = docLinks().get(path);
  if (href === undefined) return undefined;

  const reading = readArticle(href).catch(() => undefined);
  built.set(path, reading);
  if (!(await reading)) built.delete(path);
  return reading;
}

async function fetchArticle(href: string): Promise<HTMLElement | undefined> {
  const response = await fetch(href);
  if (!response.ok) return undefined;
  const parsed = new DOMParser().parseFromString(await response.text(), 'text/html').querySelector(articleSelector);
  return parsed ? (document.importNode(parsed, true) as HTMLElement) : undefined;
}

function pagesBetween(from: string, to: string): string[] {
  const order = [...docLinks().keys()];
  const start = order.indexOf(from);
  const end = order.indexOf(to);
  if (start === -1 || end === -1) return [to];
  return end > start ? order.slice(start + 1, end + 1) : order.slice(end, start).reverse();
}

function normalizePath(path: string): string {
  const withoutHtml = path.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
  if (withoutHtml.length > 1 && withoutHtml.endsWith('/')) return withoutHtml.slice(0, -1);
  return withoutHtml || '/';
}

function turnDirection(from: string, to: string): TurnDirection {
  const order = [...docLinks().keys()];
  const start = order.indexOf(from);
  const end = order.indexOf(to);
  return start !== -1 && end !== -1 && end < start ? 'back' : 'forward';
}

/* The target waits for its real article. A page in between is not worth more
   than a short wait: past it, the leaf turns and its text joins it on the way. */
function isReady(turn: Turn, path: undefined | string): boolean {
  if (path === undefined || path === cover || turn.articles.has(path)) return true;
  return path === turn.target ? turn.settled : performance.now() - turn.since > patienceMs;
}

function pageAfter(path: string, direction: TurnDirection): string {
  const order = [...docLinks().keys()];
  const index = order.indexOf(path);
  return index === -1 ? cover : (order[index + (direction === 'forward' ? 1 : -1)] ?? cover);
}

function polygon(points: Point[]): string {
  if (points.length < 3) return 'polygon(0 0, 0 0, 0 0)';
  return `polygon(${points.map((point) => `${point.x.toFixed(2)}px ${point.y.toFixed(2)}px`).join(', ')})`;
}

async function waitForRoute(router: Router, path: string): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < 3000 && normalizePath(router.route.path) !== path) await nextFrame();
}

/* A tablet with a trackpad reports a fine pointer, and an iPad calls itself a Mac. */
function isPhoneOrTablet(): boolean {
  const { maxTouchPoints, userAgent } = navigator;
  return /Android|iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1);
}

/* The home pages and the 404 never turn. The site may live under a base path. */
function isDocPath(path: string): boolean {
  const others = ['/', '/fr/', '/404', '/fr/404'].map((other) => normalizePath(withBase(other)));
  return !others.includes(normalizePath(path));
}

async function loadCover(): Promise<void> {
  if (coverImage) return;
  coverImage = new Image();
  coverImage.src = coverUrl;
  await coverImage.decode().catch(() => undefined);
}

function stack(turn: Turn, path: string): void {
  turn.leaves.push(addLeaf(turn, turn.pages.at(-1) ?? path, path));
  turn.pages.push(path);
  print(turn, turn.base, path);
}

function sampleBezierDerivative(t: number, a: number, b: number): number {
  const rest = 1 - t;
  return 3 * rest * rest * a + 6 * rest * t * (b - a) + 3 * t * t * (1 - b);
}

/* A turn is measured once: resizing or opening the list ends it. */
function layoutSignature(): string {
  const { classList } = document.documentElement;
  return [window.innerWidth, window.innerHeight, isListClosed(classList)].join(' ');
}

function canTurn(): boolean {
  return window.matchMedia(desktopQuery).matches && window.matchMedia(motionQuery).matches && canHover() && !isPhoneOrTablet();
}

function sampleBezier(t: number, a: number, b: number): number {
  const rest = 1 - t;
  return 3 * rest * rest * t * a + 3 * rest * t * t * b + t * t * t;
}

function isListClosed(classList: DOMTokenList): boolean {
  return classList.contains('sidebar-collapsed') || classList.contains('sidebar-auto-hidden');
}

async function nextFrame(): Promise<void> {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

function layer(className: string): HTMLElement {
  const element = document.createElement('div');
  element.className = className;
  return element;
}

function removeLeaf(leaf: undefined | Leaf): void {
  leaf?.shadow.remove();
  leaf?.sheet.remove();
  leaf?.over.remove();
}

function closeTurn(): void {
  request += 1;
  current?.root.remove();
  current = undefined;
}
