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

/* A page alone takes `aloneMs`. Several take their time, each leaving `gapAt`
   behind the one before: close enough for one book, far enough apart to count
   them. The more there are, the faster each one goes. One that starts late
   hurries until it has caught up. */
const aloneMs = 1800;
const slowMs = 4700;
const fastMs = 4300;
const stepMs = 70;
const gapAt = 0.02;
const hurry = 1;
const inertiaMs = 110;
const patienceMs = 700;
const handoverMs = 120;

/* Several pages go one too far: that last leaf brakes on its way to `beyondAt`,
   hangs there, then comes back and lays the target down. */
const beyondAt = 0.26;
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
const rush = 0.8;

/* Past the first and the last page come a blank endpaper, whose other side is the
   cover, then what the book lies on. They rise higher, for the cover to be seen. */
const blank = '#blank';
const cover = '#cover';
const desk = '#desk';
const coverAt = 0.44;
const coverHoldMs = 260;

/* The text of pages that only pass by is softened: at full strength it flickers. */
const passingFrom = 3;

/* A leaf is a sheet of paper clamped at the spine: it starts out flat there, bends
   further out, and its free edge leads. It is cut into upright strips, drawn once
   and then only moved: repainting them would flicker. */
const freeAngle = 172;
const baseAngle = 96;
const bendFrom = 0.5;
const bendOver = 0.55;
const eyeAt = 2.6;

/* The paper bends most halfway: a turn slows down there, and hurries at both ends. */
const linger = 0.5;

const stripsAlone = 12;
const stripsMany = 8;

/* Shades are one tiny image that the graphics card stretches: a gradient would be
   drawn again at every size. It keeps the proportions of what it covers, or the
   browser would flatten it to one tone. */
const shadeScale = 1 / 4;
const castPx = 220;
const spinePx = 130;
const contactPx = 60;
const tints = {
  dark: { ink: 'rgb(255 255 255)', spine: 0.38, bend: 0.07, desk: 0.62, cast: 0.4 },
  light: { ink: 'rgb(0 0 0)', spine: 0.13, bend: 0.17, cast: 0.15, desk: 0.34 }
} as const;

const coverShine = 0.16;

/* Enough to have a side drawn in advance, too little to be seen. */
const unseen = '0.001';

/* A stack of leaves lying on `base`. Leaf n shows pages[n], its back shows
   pages[n + 1], and the base shows the last page. */
type Turn = {
  articles: Map<string, Article>;
  direction: TurnDirection;
  under: HTMLElement;
  spine: HTMLElement;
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
  since: number;
  box: DOMRect;
  tint: Tint;
};

type Leaf = {
  contact: HTMLElement;
  shadow: HTMLElement;
  front: HTMLElement;
  hesitates: boolean;
  back: HTMLElement;
  strips: Strip[];
  behind: string;
  turned: number;
  pause: number;
  speed: number;
  page: string;
};

type Article = { element: HTMLElement; scroll: number; width: number; left: number; top: number };

/* One side of a strip, with a shade that grows towards each of its ends. */
type Face = { element: HTMLElement; outer: HTMLElement; inner: HTMLElement; shown: boolean };

type Strip = { from: number; front: Face; back: Face; to: number };

type Tint = (typeof tints)[keyof typeof tints];

type TurnDirection = 'forward' | 'back';

/* Along the page from the spine, and above it. */
type Point = { x: number; z: number };

const shadeUrls = new Map<string, string>();
const built = new Map<string, Promise<HTMLElement | undefined>>();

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
  const ends = pages[landing + 1] === blank;
  const highest = ends ? coverAt : beyondAt;
  if (turn.beyond && (leaves[landing]?.turned ?? 1) >= highest) {
    turn.beyond = false;
    if (ends) for (const leaf of leaves.slice(landing)) leaf.pause = coverHoldMs;
  }
  const goal = goalOf(turn);
  const pace = 1 / (turn.count > 1 ? Math.max(fastMs, slowMs - stepMs * (turn.count - 2)) : aloneMs);

  // The first leaf waits until every page can be shown.
  const ready = pages.slice(1, goal + 1).every((path) => isReady(turn, path));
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
    const last = landing !== -1 && index >= landing && (turn.count > 1 || ends);
    const braking = last && turn.beyond ? 1 - brake * Math.min(1, leaf.turned / highest) : 1;
    leaf.pause = Math.max(0, leaf.pause - elapsed);
    const drive = ahead ? pace * (1 + hurry * late) * braking : -1 / (turn.count > 1 || ends ? returnMs : returnAloneMs);
    const rushes = turn.count > 1 && (ahead || landing === -1) && !last;
    const wanted = leaf.pause > 0 ? 0 : drive * (rushes ? 1 + rush * Math.max(0, 1 - leaf.turned / rushUntil) : 1);
    const inertia = leaf.pause > 0 ? haltMs : last || leaf.hesitates ? hangMs : inertiaMs;
    leaf.speed = leaf.turned === 0 ? wanted : leaf.speed + (wanted - leaf.speed) * Math.min(1, elapsed / inertia);
    const next = Math.min(1, Math.max(0, leaf.turned + leaf.speed * elapsed));
    leaf.turned = ahead ? Math.max(leaf.turned, Math.min(limit, next)) : next;
  });

  while (leaves[0]?.turned === 1 && goal > 0 && pages[0] !== turn.target) {
    removeLeaf(leaves.shift());
    pages.shift();
  }
  while (leaves.length > 0 && leaves.at(-1)?.turned === 0 && leaves.length > Math.max(0, goalOf(turn))) {
    const landed = leaves.pop();
    pages.pop();
    print(turn, turn.base, pages.at(-1) ?? turn.target);
    // It stays until the page under it is drawn, or that page would blink.
    landed?.shadow.remove();
    landed?.contact.remove();
    landed?.back.remove();
    setTimeout(() => landed?.front.remove(), handoverMs);
  }

  // Leaves are made ready one per frame, under the ones that can be seen.
  const next = leaves.find((leaf) => leaf.strips.length === 0);
  if (next) mount(turn, next);
  const waiting = leaves.findIndex((leaf) => leaf.turned === 0);
  const leading = (waiting === -1 ? leaves.length : waiting) - 1;
  leaves.forEach((leaf, index) => {
    if (leaf.turned > 0) mount(turn, leaf);
    applyTurn(turn, leaf, index === leading);
  });
  const open = Math.max(0, ...leaves.map((leaf) => Math.sin(Math.PI * leaf.turned)));
  turn.spine.style.opacity = String(Math.min(1, open * 2) * turn.tint.spine);
  followPage(turn);

  if (leaves.length > 0) return true;
  if (pages[0] !== turn.target) {
    aim(turn);
    return true;
  }
  return !turn.settled;
}

/* Places every strip of a leaf, walking from the spine to the free edge. */
function applyTurn(turn: Turn, leaf: Leaf, leading: boolean): void {
  const lifted = leaf.turned > 0;
  leaf.shadow.hidden = !lifted;
  leaf.contact.hidden = !lifted;
  const { height, width } = turn.box;
  const eye = { z: width * eyeAt, y: height / 2, x: width / 2 };
  const mirrored = turn.direction === 'back';
  const seen = (point: Point): number => eye.x + ((point.x - eye.x) * eye.z) / (eye.z - point.z);

  let start: Point = { x: 0, z: 0 };
  let fold = start;
  for (const strip of leaf.strips) {
    const length = strip.to - strip.from;
    const angle = bend((strip.from + strip.to) / 2 / width, leaf.turned);
    const end = { x: start.x + length * Math.cos(angle), z: start.z + length * Math.sin(angle) };
    const facing = seen(end) > seen(start);
    show(strip.front, facing);
    show(strip.back, !facing && lifted);

    const face = facing ? strip.front : strip.back;
    const tone = !facing && leaf.behind === cover ? coverShine : turn.tint.bend;
    const ends = facing === mirrored ? [end, start] : [start, end];
    const [left, right] = ends.map((point) => (mirrored ? { x: width - point.x, z: point.z } : point));
    if (left && right) face.element.style.transform = lifted ? plane(left, right, length, eye) : `translateX(${left.x}px)`;
    face.inner.style.opacity = String(shadeAt(strip.from / width, leaf.turned) * tone);
    face.outer.style.opacity = String(shadeAt(strip.to / width, leaf.turned) * tone);
    if (seen(end) > seen(fold)) fold = end;
    start = end;
  }
  if (!lifted) return;

  // The light comes from above: past the fold falls a shadow that widens and pales
  // as the page rises, over a tight dark one that is strongest near the ground.
  const rise = Math.sin(Math.PI * leaf.turned);
  const edge = mirrored ? width - seen(fold) : seen(fold);
  const side = mirrored ? -1 : 1;
  const ground = leaf.behind === cover ? turn.tint.desk : turn.tint.cast * (leading ? 1 : 0.3);
  const starts = Math.min(1, rise * 4);
  leaf.shadow.style.transform = `translateX(${edge}px) scaleX(${side * (0.3 + rise)})`;
  leaf.shadow.style.opacity = String(starts * ground * (1 - 0.35 * rise));
  leaf.contact.style.transform = `translateX(${edge}px) scaleX(${side * (0.4 + 0.6 * rise)})`;
  leaf.contact.style.opacity = String(starts * ground * (1 - 0.6 * rise));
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
  const spine = shadeImage('page-turn-spine', tints.light.ink, spinePx, box.height, 1.5);
  under.append(base);
  root.append(under, over, spine);

  const turn: Turn = {
    tint: document.documentElement.classList.contains('dark') ? tints.dark : tints.light,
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
    under,
    spine,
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

/* `rightward` tells whether the free edge is on the right of this side. */
function addFace(turn: Turn, pile: HTMLElement, path: string, from: number, to: number, rightward: boolean): Face {
  const { width } = turn.box;
  const last = to === Math.round(width);
  // One more pixel under the next strip, or the seam would show.
  const extra = last ? 0 : 1;
  const element = layer('page-turn-face');
  const pane = layer('page-turn-window');
  const side = layer('page-turn-side');
  // A dark cover shows its bend by what shines on it.
  const { ink } = path === cover ? tints.dark : turn.tint;
  const inner = shadeImage(`page-turn-ramp page-turn-ramp-${rightward ? 'left' : 'right'}`, ink, to - from, turn.box.height, 1);
  const outer = shadeImage(`page-turn-ramp page-turn-ramp-${rightward ? 'right' : 'left'}`, ink, to - from, turn.box.height, 1);
  element.style.width = `${to - from}px`;
  pane.style.left = `${rightward ? 0 : -extra}px`;
  pane.style.width = `${to - from + extra}px`;
  side.style.left = `${rightward ? -from : to + extra - Math.round(width)}px`;
  side.style.width = `${width}px`;
  if (last) pane.classList.add('page-turn-rim', `page-turn-rim-${rightward ? 'right' : 'left'}`);
  pane.append(side);
  element.append(pane, inner, outer);
  pile.append(element);
  print(turn, side, path);
  const face: Face = { shown: true, element, inner, outer };
  if (pile.classList.contains('page-turn-behind')) show(face, false);
  return face;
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

/* From full ink on the left to nothing on the right; the higher `falloff`, the
   sooner it pales. */
function shadeImage(className: string, ink: string, width: number, height: number, falloff: number): HTMLImageElement {
  const across = Math.max(2, Math.round(width * shadeScale));
  const down = Math.max(1, Math.round(height * shadeScale));
  const key = [ink, across, down, falloff].join(' ');
  let url = shadeUrls.get(key);
  if (url === undefined) {
    const canvas = document.createElement('canvas');
    canvas.width = across;
    canvas.height = down;
    const context = canvas.getContext('2d');
    if (context) {
      context.fillStyle = ink;
      for (let x = 0; x < across; x += 1) {
        context.globalAlpha = (1 - x / (across - 1)) ** falloff;
        context.fillRect(x, 0, 1, down);
      }
    }
    url = canvas.toDataURL();
    shadeUrls.set(key, url);
  }
  const image = new Image();
  image.className = className;
  image.decoding = 'sync';
  image.src = url;
  image.style.width = `${width}px`;
  return image;
}

/* Adds the leaves that lead to the target, unless the stack already holds it or
   has to be turned back first. */
function addLeaves(turn: Turn): void {
  const { leaves, pages } = turn;
  turn.beyond = false;
  if (!pages.includes(turn.target)) {
    const last = pages.findLast((path) => path.startsWith('/')) ?? turn.target;
    const direction = turnDirection(last, turn.target);
    if (leaves.length > 0 && direction !== turn.direction) return;
    turn.direction = direction;
    turn.root.classList.toggle('page-turn-back', direction === 'back');
    for (const path of pagesBetween(last, turn.target)) stack(turn, path);
  }

  const landing = pages.indexOf(turn.target);
  const past = pagesPast(turn.target, turn.direction);
  const moving = leaves.slice(0, landing).filter((leaf) => leaf.turned < 1).length;
  if (moving === 0 || (moving === 1 && past.length === 1)) return;
  if (landing === leaves.length) for (const path of past) stack(turn, path);
  turn.beyond = true;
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
  if (path === blank || path === cover || path === desk) {
    side.replaceChildren(layer(`page-turn-${path.slice(1)}`));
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
    mark(leaf.front, passes(index), (leaves[index - 1]?.turned ?? 1) > 0);
    mark(leaf.back, turn.count >= passingFrom, leaf.turned > 0);
  });
}

function aim(turn: Turn): void {
  addLeaves(turn);
  const landing = turn.pages.indexOf(turn.target);
  const goal = goalOf(turn);
  turn.count = turn.leaves.filter((leaf, index) => (index < landing ? leaf.turned < 1 : leaf.turned > 0)).length;
  turn.leaves.forEach((leaf, index) => {
    const ahead = index < goal;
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

function addLeaf(turn: Turn, page: string, behind: string): Leaf {
  const { height } = turn.box;
  const shadow = shadeImage('page-turn-shadow', tints.light.ink, castPx, height, 2);
  const contact = shadeImage('page-turn-shadow', tints.light.ink, contactPx, height, 2);
  const front = layer('page-turn-pile');
  const back = layer('page-turn-pile page-turn-behind');
  shadow.hidden = true;
  contact.hidden = true;
  if (behind === cover) for (const pile of [front, back]) pile.classList.add('page-turn-board');
  turn.base.after(shadow, contact, front);
  turn.over.append(back);
  return { hesitates: false, strips: [], turned: 0, pause: 0, speed: 0, contact, shadow, behind, front, page, back };
}

/* Cuts a leaf into strips, once it is about to be seen. */
function mount(turn: Turn, leaf: Leaf): void {
  if (leaf.strips.length > 0) return;
  const { width } = turn.box;
  const count = turn.count >= passingFrom ? stripsMany : stripsAlone;
  const mirrored = turn.direction === 'back';
  // Cut on whole pixels, so that a page lying flat looks the same in one piece.
  const cuts = Array.from({ length: count + 1 }, (_, index) => Math.round((index * width) / count));
  leaf.strips = cuts.slice(1).map((to, index) => {
    const from = cuts[index] ?? 0;
    return {
      front: addFace(turn, leaf.front, leaf.page, from, to, !mirrored),
      back: addFace(turn, leaf.back, leaf.behind, from, to, mirrored),
      from,
      to
    };
  });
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

/* The matrix that lays a strip between two points, as seen from above the page. */
function plane(left: Point, right: Point, length: number, eye: { x: number; y: number; z: number }): string {
  const x = (right.x - left.x) / length;
  const z = (right.z - left.z) / length / eye.z;
  const depth = left.z / eye.z;
  const cells = [x - eye.x * z, -eye.y * z, 0, -z, 0, 1, 0, 0, 0, 0, 1, 0, left.x - eye.x * depth, -eye.y * depth, 0, 1 - depth];
  return `matrix3d(${cells.map((cell) => cell.toFixed(7)).join(', ')})`;
}

/* The angle of the paper, in radians, `along` the page: 0 at the spine, 1 at the
   free edge. The edge leads, the bend runs down to the spine, the base follows. */
function bend(along: number, progress: number): number {
  const turned = progress + (linger * Math.sin(2 * Math.PI * progress)) / (2 * Math.PI);
  const free = freeAngle * smooth(turned / 0.7);
  const base = baseAngle * smooth((turned - 0.4) / 0.6);
  const from = bendFrom * (1 - smooth(turned / 0.8));
  return ((base + (free - base) * smooth((along - from) / bendOver)) * Math.PI) / 180;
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

/* What lies past a page: the next one, or the end of the book. */
function pagesPast(path: string, direction: TurnDirection): string[] {
  const order = [...docLinks().keys()];
  const next = order[order.indexOf(path) + (direction === 'forward' ? 1 : -1)];
  return order.includes(path) && next !== undefined ? [next] : [blank, desk];
}

/* The target waits for its real article. A page in between is not worth more
   than a short wait: past it, the leaf turns and its text joins it on the way. */
function isReady(turn: Turn, path: undefined | string): boolean {
  if (path === undefined || path === blank || path === desk || turn.articles.has(path)) return true;
  return path === turn.target ? turn.settled : performance.now() - turn.since > patienceMs;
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

async function waitForRoute(router: Router, path: string): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < 3000 && normalizePath(router.route.path) !== path) await nextFrame();
}

/* A tablet with a trackpad reports a fine pointer, and an iPad calls itself a Mac. */
function isPhoneOrTablet(): boolean {
  const { maxTouchPoints, userAgent } = navigator;
  return /Android|iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1);
}

function stack(turn: Turn, path: string): void {
  turn.leaves.push(addLeaf(turn, turn.pages.at(-1) ?? path, path === desk ? cover : path));
  turn.pages.push(path);
  print(turn, turn.base, path);
}

/* The home pages and the 404 never turn. The site may live under a base path. */
function isDocPath(path: string): boolean {
  const others = ['/', '/fr/', '/404', '/fr/404'].map((other) => normalizePath(withBase(other)));
  return !others.includes(normalizePath(path));
}

/* How many leaves are to be turned. */
function goalOf({ beyond, target, pages }: Turn): number {
  const landing = pages.indexOf(target);
  if (!beyond) return landing;
  return landing + (pages[landing + 1] === blank ? 2 : 1);
}

async function loadCover(): Promise<void> {
  if (coverImage) return;
  coverImage = new Image();
  coverImage.src = coverUrl;
  await coverImage.decode().catch(() => undefined);
}

/* A turn is measured once: resizing or opening the list ends it. */
function layoutSignature(): string {
  const { classList } = document.documentElement;
  return [window.innerWidth, window.innerHeight, isListClosed(classList)].join(' ');
}

function show(face: Face, shown: boolean): void {
  if (face.shown === shown) return;
  face.shown = shown;
  face.element.style.opacity = shown ? '1' : unseen;
}

function canTurn(): boolean {
  return window.matchMedia(desktopQuery).matches && window.matchMedia(motionQuery).matches && canHover() && !isPhoneOrTablet();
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

function removeLeaf(leaf: undefined | Leaf): void {
  leaf?.shadow.remove();
  leaf?.contact.remove();
  leaf?.front.remove();
  leaf?.back.remove();
}

function layer(className: string): HTMLElement {
  const element = document.createElement('div');
  element.className = className;
  return element;
}

function shadeAt(along: number, turned: number): number {
  return turned === 0 ? 0 : 1 - Math.abs(Math.cos(bend(along, turned)));
}

function smooth(value: number): number {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

function closeTurn(): void {
  request += 1;
  current?.root.remove();
  current = undefined;
}
