import type { EnhanceAppContext, SiteData, Router } from 'vitepress';
import type { Component, App, Ref } from 'vue';
import type {} from 'vitepress/client';

import { withBase } from 'vitepress';
import { render, h } from 'vue';

import type { SceneLeaf, Scene } from './page-scene.ts';
import type * as PageScene from './page-scene.ts';

import { surroundings, takeSnapshot } from './page-snapshot.ts';
import { canHover } from './touch-hover.ts';
import { bindCover } from './book-art.ts';
import coverUrl from './assets/bg.png';

const desktopQuery = '(min-width: 60rem)';
const motionQuery = '(prefers-reduced-motion: no-preference)';
const articleSelector = '.VPDoc .content-container';
const metaSelector = '.VPDoc .meta-des';

/* What leads elsewhere waits for the end of a turn: the list of articles, which
   fades meanwhile, the summary, and the page itself, hidden under the stage. */
const heldSelector = '.VPSidebar .recommend-container, .VPDocAsideOutline, .VPDoc .content-container';

const patienceMs = 700;
const coverHoldMs = 1420;
const coverTurnMs = 2350;
const coverOpenMs = 2590;
const peekLiftMs = 1090;
const peekHoldMs = 340;
const peekReturnMs = 1320;
const coverFrom = 4;
const cover = '#cover';
const rearEn = '#cover-en';
const rearFr = '#cover-fr';
const desk = '#desk';

/* An article without a date closes the book. */
const undated = '9999';

/* The text of pages that only pass by is softened: at full strength it flickers. */
const passingFrom = 3;
const passingInk = 0.62;
const inkMs = 150;

/* Pages go to the graphics card a few at a time: more would hold the frame up. */
const uploadMs = 8;

/* The back of a page carries on with its article, as in a book: a second picture of
   it, one screen further down, under a margin left bare. */
const more = '#more';
const moreMargin = 24;

// Keep Three.js off the mobile and reduced-motion paths.
let engine: typeof PageScene | undefined;
let loading: Promise<void> | undefined;
/* A stack of leaves over the last page. Leaf n shows pages[n], its back what follows
   on the same article: see `behindOf`. */
type Turn = {
  pictures: Map<string, HTMLImageElement>;
  extra: undefined | 'cover' | 'peek';
  curtain: HTMLElement | undefined;
  direction: TurnDirection;
  refreshing: boolean;
  asked: Set<string>;
  signature: string;
  root: HTMLElement;
  settled: boolean;
  order: string[];
  resting: string;
  pages: string[];
  framing: number;
  impact: Spring;
  spread: number;
  target: string;
  leaves: Leaf[];
  first: string;
  count: number;
  since: number;
  state: string;
  hold: number;
  sway: Spring;
  scene: Scene;
  place: Place;
  box: DOMRect;
};

type Leaf = {
  frontPasses: boolean;
  backPasses: boolean;
  frontInk: number;
  backInk: number;
  behind: string;
  turned: number;
  pause: number;
  speed: number;
  grip: number;
  tug: Spring;
};

/* What the blog theme says of its articles. Dates read as 2026/04/24 01:00:00. */
type SiteTheme = { blog?: { locales?: Record<string, { pagesData?: { meta: { date?: string }; route: string }[] }> } };

/* Where articles stand in the window, at the top of their page. */
type Place = { surroundings: HTMLElement[]; width: number; left: number; top: number };

type TurnDirection = 'forward' | 'back';

function preload(): Promise<void> {
  loading ??= import('./page-scene.ts').then(
    (module) => {
      engine = module;
    },
    () => {
      unable = true;
    }
  );
  return loading;
}

const built = new Map<string, Promise<HTMLElement | undefined>>();
const pictures = new Map<string, Promise<HTMLImageElement | undefined>>();

let installed = false;
let unable = false;
let shown = '';
let request = 0;
let vueApp: undefined | App;
let site: Ref<SiteData> | undefined;
let scene: undefined | Scene;
let current: undefined | Turn;
let focused: HTMLElement | undefined;
const covers = new Map<string, HTMLImageElement>();
const open = new Map<boolean, { picture: Promise<HTMLImageElement>; state: string }>();

type Spring = { velocity: number; value: number };

export function installPageTurn({ siteData, router, app }: EnhanceAppContext): void {
  if (typeof window === 'undefined' || installed) return;
  installed = true;
  vueApp = app;
  site = siteData;
  shown = normalizePath(location.pathname);
  if (canTurn() && isDocPath(shown)) void preload();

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

  // Hovering the list is enough notice to have every page ready.
  document.addEventListener(
    'pointerover',
    (event) => {
      if (!(event.target instanceof Element) || !event.target.closest('.VPSidebar') || !canTurn()) return;
      prepare();
    },
    { passive: true }
  );
}

/* Moves every leaf by one frame. Returns false once the target lies flat. */
function advance(turn: Turn, passed: number): boolean {
  const { leaves, pages } = turn;
  const goal = goalOf(turn);
  // Keep the first three leaves ready while the next textures are uploaded.
  const ready = leaves.slice(0, Math.max(0, Math.min(goal, 3))).every((leaf, index) => isReady(turn, pages[index + 1]) && isReady(turn, leaf.behind));
  respond(turn.sway, turn.impact.value * 2, passed, 12, 0.28);
  respond(turn.impact, 0, passed, 17, 0.44);
  // Give the last sheet time to land before the heavier cover follows.
  const ends = pages.at(-1) === desk;
  // Follow the last paper across the spine before the lid moves. Keep
  // the receiving page in view until the lid clears it on reopening.
  const finalSheet = ends ? leaves.at(-2) : undefined;
  const arriving = turn.extra === 'cover' && (finalSheet?.turned ?? 1) > 0.045;
  const returning = turn.extra !== 'cover' && (!ends || (leaves.at(-1)?.turned ?? 0) < 0.46);
  if (arriving) turn.framing = Math.min(1, turn.framing + passed / 1660);
  else if (returning) turn.framing = Math.max(0, turn.framing - passed / 1730);
  if (turn.framing === 0) turn.hold = 0;
  const duration = turn.count <= 1 ? 3000 : ends ? 1560 : 2400;
  const gap = turn.count <= 2 ? 0.36 : turn.count === 3 ? 0.28 : 0.22;
  // Measure release against the previous frame, so a dropped frame doesn't
  // launch the whole stack at once. Reverse in place on a second navigation.
  for (let index = leaves.length - 1; index >= 0; index -= 1) {
    const leaf = leaves[index];
    if (!leaf) continue;
    const previous = leaves[index - 1];
    const next = leaves[index + 1];
    const ahead = index < goal;
    const board = leaf.behind.startsWith(cover);
    const peek = turn.extra === 'peek' && index === goal - 1;
    const delay = board ? 1 : peek ? 0.4 : gap * (1 + 0.1 * Math.sin(leaf.grip * 30));
    if (ahead && leaf.turned === 0 && (!ready || (previous && previous.turned < delay))) continue;
    if (peek) {
      // Catch the extra sheet before it crosses the spine. It decelerates
      // into the catch, hesitates, then falls back more slowly on release.
      leaf.pause += passed;
      const out = Math.min(1, leaf.pause / peekLiftMs);
      const back = Math.max(0, Math.min(1, (leaf.pause - peekLiftMs - peekHoldMs) / peekReturnMs));
      const travel = (0.375 * (Math.cos(Math.PI * back) - Math.cos(Math.PI * out))) / 2;
      const before = leaf.turned;
      leaf.turned = Math.min(previous?.turned ?? 1, travel);
      leaf.speed = passed > 0 ? (leaf.turned - before) / passed : 0;
      respond(leaf.tug, leaf.speed * peekLiftMs, passed, 19, 0.76);
      if (back === 1) {
        turn.extra = undefined;
        turn.impact.velocity += 1.8;
      }
      continue;
    }
    // Follow the visible arc at a steady pace. Ease into the shorter
    // off-screen part only after the free edge clears the binding.
    const hidden = Math.max(0, Math.min(1, (leaf.turned - 0.54) / 0.22));
    const sheetMs = leaf === finalSheet ? 1870 : duration + (620 - duration) * hidden * hidden * (3 - 2 * hidden);
    const speed = board ? (ahead ? 1 / coverTurnMs : -1 / coverOpenMs) : (ahead ? 1 : -1) / sheetMs;
    if (leaf.turned === 0 && previous && ahead) leaf.speed = speed;
    leaf.speed += (speed - leaf.speed) * Math.min(1, passed / 105);
    const limit = previous?.turned ?? 1;
    const before = leaf.turned;
    leaf.turned = Math.max(next?.turned ?? 0, Math.min(limit, leaf.turned + passed * leaf.speed));
    const drive = leaf.turned === 1 ? 0 : leaf.speed * (board ? coverTurnMs : duration);
    respond(leaf.tug, Math.max(-1, Math.min(1, drive)), passed, board ? 13 : 21, board ? 0.8 : 0.73);
    if (before < 1 && leaf.turned === 1) turn.impact.velocity += board ? 2.8 : 1.5;
    if (board && before > 0 && leaf.turned === 0) turn.impact.velocity += 1.6;
    if (board && ahead && leaf.turned === 1) {
      turn.hold = Math.min(1, turn.hold + passed / coverHoldMs);
      if (turn.hold === 1) turn.extra = undefined;
    }
  }

  while (leaves[0]?.turned === 1 && goal > 0 && pages[0] !== turn.target) {
    turn.resting = leaves[0].behind;
    leaves.shift();
    pages.shift();
  }
  while (leaves.length > 0 && leaves.at(-1)?.turned === 0 && leaves.length > Math.max(0, goalOf(turn))) {
    leaves.pop();
    pages.pop();
  }

  // Ease from the flat document into the close-up and settle back into place.
  const moving = leaves.some((leaf) => leaf.turned > 0);
  const engaged = turn.framing > 0 || (moving && (turn.count >= 3 || turn.spread > 0));
  turn.spread = Math.max(0, Math.min(1, turn.spread + passed / (engaged ? 810 : -720)));
  if (leaves.length > 0 || turn.spread > 0) return true;
  if (pages[0] !== turn.target) {
    aim(turn);
    return true;
  }
  return !turn.settled;
}

/* The curtain, a plain copy of the page being left, hides the change of page until
   there is something to draw. */
function openTurn(source: HTMLElement, from: string, stage: Scene): Turn {
  const box = sheetBox(source);
  engine!.fitScene(stage, box.width, box.height);
  const root = layer('page-turn-stage');
  root.setAttribute('aria-hidden', 'true');
  root.inert = true;
  root.style.top = `${box.top}px`;
  root.style.left = `${box.left}px`;
  root.style.width = `${box.width}px`;
  root.style.height = `${box.height}px`;

  const curtain = layer('page-turn-curtain');
  curtain.style.top = `${-box.top}px`;
  curtain.style.left = `${-box.left}px`;
  curtain.append(copyArticle(source));
  root.append(curtain);

  const turn: Turn = {
    asked: new Set([from + more, from]),
    impact: { velocity: 0, value: 0 },
    sway: { velocity: 0, value: 0 },
    signature: layoutSignature(),
    since: performance.now(),
    place: placeOf(source),
    direction: 'forward',
    pictures: new Map(),
    order: bookOrder(),
    first: from + more,
    refreshing: false,
    extra: undefined,
    settled: false,
    pages: [from],
    target: from,
    scene: stage,
    resting: '',
    leaves: [],
    framing: 0,
    spread: 0,
    state: '',
    count: 1,
    hold: 0,
    curtain,
    root,
    box
  };
  document.body.append(root);
  const { activeElement } = document;
  focused = activeElement instanceof HTMLElement && activeElement.closest(heldSelector) ? activeElement : undefined;
  holdLinks();
  // Both are copied now, before the page changes.
  for (const further of [false, true]) {
    const path = further ? from + more : from;
    pictureOfOpen(source, further).then(
      (picture) => {
        if (!turn.scene.textures.has(path)) turn.pictures.set(path, picture);
      },
      () => {
        giveUp(turn);
      }
    );
  }

  let handoff = 0;
  let last = performance.now();
  const frame = (now: number): void => {
    const elapsed = Math.min(50, Math.max(0, now - last));
    last = now;
    if (current !== turn) return;
    try {
      if (turn.signature !== layoutSignature()) {
        closeTurn();
        return;
      }
      // Start on a flat sheet and blend the last flat frame into real text.
      // Keep the scroll lock until the browser has taken over completely.
      const moving = advance(turn, turn.curtain ? 0 : elapsed);
      handoff = moving ? 0 : Math.min(1, handoff + elapsed / 150);
      if (handoff === 1) {
        closeTurn();
        return;
      }
      if (handoff || root.style.opacity) root.style.opacity = handoff ? String(1 - handoff) : '';
      draw(turn, elapsed);
      followPage(turn);
      holdLinks();
    } catch {
      giveUp(turn);
      return;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return turn;
}

/* Prints what has arrived, then draws the stack as it stands. */
function draw(turn: Turn, elapsed: number): void {
  const {
    scene: { textures },
    leaves,
    pages,
    scene
  } = turn;
  const started = performance.now();
  for (const [path, picture] of turn.pictures) {
    if (performance.now() - started > uploadMs) break;
    turn.pictures.delete(path);
    print(turn, path, picture);
  }

  const lifted = leaves.filter((leaf) => leaf.turned > 0).length;
  const inkFor = (page: string, passes: boolean): number => (textures.has(page) ? (passes ? passingInk : 1) : 0);
  // Text fades in only where the reader would see it come: elsewhere it is just there.
  const towards = (ink: number, wanted: number, seen: boolean): number =>
    seen ? ink + Math.max(-elapsed / inkMs, Math.min(elapsed / inkMs, wanted - ink)) : wanted;
  const drawn = leaves.map((leaf, index): SceneLeaf => {
    const page = pages[index] ?? turn.target;
    leaf.frontInk = towards(leaf.frontInk, inkFor(page, leaf.frontPasses), index <= lifted && !turn.curtain);
    leaf.backInk = towards(leaf.backInk, inkFor(leaf.behind, leaf.backPasses), leaf.turned > 0);
    return {
      back: { page: leaf.behind, ink: leaf.backInk },
      board: leaf.behind.startsWith(cover),
      front: { ink: leaf.frontInk, page },
      pull: leaf.tug.value,
      turned: leaf.turned,
      grip: leaf.grip
    };
  });
  const page = pages.at(-1) ?? turn.target;
  const flat = drawn[lifted]?.front ?? { ink: inkFor(page, false), page };
  const start = turn.order.indexOf(pages[0]);
  const position = turn.direction === 'back' ? turn.order.length - 1 - start : start;
  const travelled = drawn.reduce((sum, leaf) => sum + (leaf.board ? 0 : leaf.turned), 0);
  // Let the camera carry on through the hold instead of retracing its
  // approach when the book opens.
  engine!.drawScene(scene, {
    progress: Math.max(0, Math.min(1, (position + travelled) / Math.max(1, turn.order.length - 1))),
    spread: turn.spread ** 2 * (3 - 2 * turn.spread),
    resting: { page: turn.resting, ink: passingInk },
    flatBoard: drawn[lifted]?.board ?? false,
    mirrored: turn.direction === 'back',
    leaves: drawn.slice(0, lifted),
    impact: turn.impact.value,
    framing: turn.framing,
    sway: turn.sway.value,
    hold: turn.hold,
    flat
  });
  if (turn.curtain && textures.has(turn.pages[0] ?? '')) {
    const curtain = turn.curtain;
    turn.root.prepend(scene.canvas);
    curtain.animate([{ opacity: 1 }, { opacity: 0 }], { fill: 'forwards', duration: 120 }).onfinish = () => curtain.remove();
    turn.curtain = undefined;
  }
}

/* Adds the leaves that lead to the target, unless the stack already holds it or
   has to be turned back first. */
function addLeaves(turn: Turn): void {
  const { leaves, pages } = turn;
  turn.extra = undefined;

  // A new destination can arrive while the cover is still swinging.
  if (pages.at(-1) === desk && turn.target !== pages.at(-2)) {
    if (leaves.at(-1)?.turned) return;
    pages.pop();
    leaves.pop();
  }
  if (!pages.includes(turn.target)) {
    const last = pages.findLast((path) => path.startsWith('/')) ?? turn.target;
    const direction = turnDirection(last, turn.target);
    if (leaves.length > 0 && direction !== turn.direction) return;
    turn.direction = direction;
    for (const path of pagesBetween(last, turn.target)) stack(turn, path);
  }

  const landing = pages.indexOf(turn.target);
  const moving = leaves.slice(0, landing).filter((leaf) => leaf.turned < 1).length;
  if (moving < 3 || landing !== leaves.length) return;
  const index = turn.order.indexOf(turn.target);
  if (index < 0) return;
  const next = turn.order[index + (turn.direction === 'forward' ? 1 : -1)];
  if (next) {
    stack(turn, next);
    turn.extra = 'peek';
  } else if (moving >= coverFrom) {
    stack(turn, desk);
    turn.extra = 'cover';
  }
}

/* A click during a turn redirects the stack from where it is: nothing restarts. */
async function navigate(target: URL, update: () => Promise<void>): Promise<void> {
  const path = normalizePath(target.pathname);
  const from = shown;
  const source = document.querySelector(articleSelector);
  const turns = path !== from && canTurn() && isDocPath(from) && isDocPath(path);
  const stage = turns ? stageReady() : undefined;
  if (!stage || !(source instanceof HTMLElement)) {
    // Leaving for the home page, or anywhere else, drops a turn under way.
    if (path !== from) closeTurn();
    await update();
    shown = normalizePath(location.pathname);
    return;
  }

  request += 1;
  const ticket = request;
  shown = path;
  current ??= openTurn(source, from, stage);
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
      if (incoming instanceof HTMLElement) await receive(turn, incoming);
      else closeTurn();
    }
  }
}

/* From the article list to the table of contents, or to the edges of the window
   when they are closed or absent: the sheet leaves by sliding under them. */
function sheetBox(source: HTMLElement): DOMRect {
  const article = source.getBoundingClientRect();
  const { clientWidth, classList } = document.documentElement;
  const listClosed = isListClosed(classList);
  const list = listClosed ? undefined : document.querySelector('.VPSidebar')?.getBoundingClientRect();
  const contents = document.querySelector('.VPDocAsideOutline')?.getBoundingClientRect();

  // Whole pixels, or the pictures would be blurred.
  const top = Math.floor(Math.max(0, document.querySelector('.VPNavBar')?.getBoundingClientRect().bottom ?? 0));
  const left = Math.floor(Math.max(0, Math.min(list?.right ?? 0, article.left)));
  const right = contents && contents.width > 0 && contents.height > 0 ? Math.ceil(Math.max(contents.left, article.right)) : clientWidth;
  return new DOMRect(left, top, Math.max(0, right - left), Math.max(0, window.innerHeight - top));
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
  dropBelow(article, article, probe.getBoundingClientRect().top + 2 * window.screen.height);
  probe.remove();
  detach(article);
  return article;
}

/* The same, for an article that is not on the page: it is laid out out of sight. */
async function builtShift(copy: HTMLElement, place: Place): Promise<number> {
  const probe = layer('page-turn-probe');
  let tree = copy.cloneNode(true) as HTMLElement;
  const measured = tree;
  for (const parent of place.surroundings) {
    const shell = parent.cloneNode(false) as HTMLElement;
    shell.append(tree);
    tree = shell;
  }
  probe.append(tree);
  document.body.append(probe);
  // An image takes its room once decoded.
  await Promise.all([...measured.querySelectorAll('img')].map((image) => image.decode().catch(() => undefined)));
  // The probe is not where the page will be: the screen ends as far down the article.
  const offset = measured.getBoundingClientRect().top - place.top;
  const shift = shiftOf(measured, window.innerHeight + offset, offset);
  probe.remove();
  return shift;
}

/* Puts a page on the graphics card. Those that only pass by, and are pale, need
   less detail. */
function print(turn: Turn, path: string, picture: HTMLImageElement): void {
  const { scene: stage, leaves, pages, box } = turn;
  const index = pages.indexOf(path);
  const passes = index > 0 && index < leaves.length && leaves[index]?.frontPasses === true;
  engine!.setPage(stage, path, passes ? Math.max(1, stage.scale / 2) : stage.scale, (context) => {
    if (!path.startsWith(cover)) {
      context.drawImage(picture, box.left, box.top, box.width, box.height, 0, 0, box.width, box.height);
      // The line above the cut was read on the other side.
      if (path.endsWith(more)) context.fillRect(0, 0, box.width, moreMargin);
      return;
    }
    bindCover(context, box.width, box.height, picture, picture === covers.get(cover));
  });
}

/* The top of what the bottom of the screen cuts through, a line of text or an image,
   or `limit` when it falls between two. */
function cutOf(root: Element, limit: number): number {
  const crosses = ({ bottom, top }: DOMRect): boolean => top < limit && bottom > limit;
  let cut = limit;
  const range = document.createRange();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    range.selectNodeContents(node);
    for (const line of range.getClientRects()) if (crosses(line)) cut = Math.min(cut, line.top);
  }
  for (const image of root.querySelectorAll('img, svg, video')) {
    const box = image.getBoundingClientRect();
    if (crosses(box)) cut = Math.min(cut, box.top);
  }
  return cut;
}

/* Pages on their way out or back are softened, but not the target, the page
   being left, or the cover. */
function soften(turn: Turn): void {
  const { leaves, pages } = turn;
  const several = turn.count >= passingFrom;
  const landing = pages.indexOf(turn.target);
  leaves.forEach((leaf, index) => {
    const passes = several && index > 0 && index !== landing;
    // What can already be read keeps its strength: it would fade under the eyes.
    if ((leaves[index - 1]?.turned ?? 1) > 0) leaf.frontPasses &&= passes;
    else leaf.frontPasses = passes;
    if (leaf.turned > 0) {
      leaf.backPasses &&= several;
      return;
    }
    leaf.behind = behindOf(turn, index);
    leaf.backPasses = several && !leaf.behind.startsWith(cover);
  });
}

/* Everything a click may need: the open page as it stands, the others, the cover. */
function prepare(): void {
  const article = document.querySelector(articleSelector);
  if (!(article instanceof HTMLElement) || current || !stageReady()) return;
  void loadCover(cover);
  void loadCover(rearCover(shown));
  Promise.all([pictureOfOpen(article), pictureOfOpen(article, true)]).then(
    async () => {
      const place = placeOf(article);
      // Every front first: a jump shows them sooner than any back.
      const others = [...docLinks().keys()].filter((path) => path !== shown);
      for (const path of [...others, ...others.map((other) => other + more)]) await pictureOf(path, place);
    },
    () => undefined
  );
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

async function pictureOfOpen(article: HTMLElement, further = false): Promise<HTMLImageElement> {
  const state = stateOf(article);
  let known = open.get(further);
  if (known?.state !== state) {
    const copy = copyArticle(article);
    if (further) {
      const { width, left, top } = article.getBoundingClientRect();
      put(copy, { top: top - shiftOf(article, window.innerHeight), width, left });
    }
    known = { picture: takeSnapshot(copy, surroundings(article)), state };
    open.set(further, known);
  }
  const picture = await known.picture;
  return picture;
}

async function makePicture(path: string, place: Place): Promise<HTMLImageElement | undefined> {
  try {
    const further = path.endsWith(more);
    const article = await builtArticle(further ? path.slice(0, -more.length) : path);
    if (!article) return undefined;
    const copy = article.cloneNode(true) as HTMLElement;
    put(copy, place);
    if (further) put(copy, { ...place, top: place.top - (await builtShift(copy, place)) });
    return await takeSnapshot(copy, place.surroundings);
  } catch {
    return undefined;
  }
}

async function loadCover(key: string): Promise<HTMLImageElement | undefined> {
  let picture = covers.get(key);
  if (!picture) {
    picture = new Image();
    const language = key === rearFr ? 'fr' : 'en';
    picture.src = key === cover ? coverUrl : withBase(`/assets/content/what-is-it/creatives/free-mojo-${language}.png`);
    covers.set(key, picture);
  }
  try {
    await picture.decode();
    return picture;
  } catch {
    covers.delete(key);
    return key === cover ? undefined : loadCover(cover);
  }
}

/* The pages of the book, from the oldest article to the newest, as in the PDFs
   (`load_chapters`, in script.py). How the site lists them is another matter. */
function bookOrder(): string[] {
  const { locales = {} } = (site?.value.themeConfig as undefined | SiteTheme)?.blog ?? {};
  const articles = Object.values(locales).flatMap(({ pagesData = [] }) => pagesData);
  const dates = new Map(articles.map(({ route, meta }) => [normalizePath(withBase(route)), meta.date]));
  const dateOf = (path: string): string => dates.get(path) ?? undated;
  return [...docLinks().keys()].sort((one, other) => dateOf(one).localeCompare(dateOf(other)));
}

/* Has the picture of a page made, unless that is under way. */
function ask(turn: Turn, path: string): void {
  if (!path || path === desk || turn.asked.has(path)) return;
  turn.asked.add(path);
  const making = path.startsWith(cover) ? loadCover(path) : pictureOf(path, turn.place);
  void making.then((picture) => {
    // The page itself, once open, is a better model than its built HTML.
    if (picture && current === turn && !turn.pictures.has(path) && !turn.scene.textures.has(path)) turn.pictures.set(path, picture);
  });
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

/* The scene is made once, and made again if the graphics card has lost it. */
function stageReady(): undefined | Scene {
  if (scene || unable) return scene;
  if (!engine) {
    // A cold Three.js chunk must never block routing.
    void preload();
    return undefined;
  }
  try {
    scene = engine.createScene();
  } catch {
    unable = true;
    return undefined;
  }
  unable = !scene;
  scene?.canvas.addEventListener('webglcontextlost', () => {
    closeTurn();
    scene = undefined;
  });
  return scene;
}

async function receive(turn: Turn, article: HTMLElement): Promise<void> {
  const path = turn.target;
  const state = stateOf(article);
  try {
    const picture = await takeSnapshot(copyArticle(article), surroundings(article));
    if (current !== turn || turn.target !== path) return;
    turn.pictures.set(path, picture);
    turn.asked.add(path);
    turn.state = state;
    turn.settled = true;
  } catch {
    giveUp(turn);
  }
}

// Integrate the pull and reaction in short steps so a slow frame can't
// destabilize the springs. The heavier binding reacts after the paper.
function respond(spring: Spring, target: number, ms: number, frequency: number, damping: number): void {
  if (ms <= 0) return;
  const steps = Math.ceil(ms / 8);
  const dt = ms / 1000 / steps;
  for (let i = 0; i < steps; i++) {
    spring.velocity += dt * (frequency * frequency * (target - spring.value) - 2 * damping * frequency * spring.velocity);
    spring.value += spring.velocity * dt;
  }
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

/* How far up an article moves for its back to start where the screen ends. */
function shiftOf(article: Element, limit: number, offset = 0): number {
  const start = sheetBox(document.querySelector(articleSelector) as HTMLElement).top + moreMargin + offset;
  const shift = cutOf(article, limit) - start;
  // An image taller than half the screen is cut, rather than shown again.
  return shift > (limit - start) / 2 ? shift : limit - start;
}

async function fetchArticle(href: string): Promise<HTMLElement | undefined> {
  const response = await fetch(href);
  if (!response.ok) return undefined;
  const parsed = new DOMParser().parseFromString(await response.text(), 'text/html').querySelector(articleSelector);
  return parsed ? (document.importNode(parsed, true) as HTMLElement) : undefined;
}

function releaseLinks(): void {
  for (const element of document.querySelectorAll<HTMLElement>(heldSelector)) element.inert = false;
  // Holding the list took the focus away from the link that was followed.
  if (focused?.isConnected && document.activeElement === document.body) focused.focus({ preventScroll: true });
  focused = undefined;
}

function stack(turn: Turn, path: string): void {
  turn.leaves.push({
    grip: 0.68 + 0.12 * Math.sin(turn.pages.length * 2.4),
    tug: { velocity: 0, value: 0 },
    frontPasses: false,
    backPasses: false,
    behind: path,
    frontInk: 0,
    backInk: 0,
    turned: 0,
    pause: 0,
    speed: 0
  });
  turn.pages.push(path);
}

function aim(turn: Turn): void {
  addLeaves(turn);
  const landing = turn.pages.indexOf(turn.target);
  turn.count = turn.leaves.filter((leaf, index) => (index < landing ? leaf.turned < 1 : leaf.turned > 0)).length;
  soften(turn);
  for (const path of [...turn.pages, ...turn.leaves.map((leaf) => leaf.behind)]) ask(turn, path);
}

/* Router positioning and late images can still change the article behind
   the stage. Refresh its picture so it lines up when the stage goes. */
function followPage(turn: Turn): void {
  const article = document.querySelector(articleSelector);
  if (!turn.settled || turn.refreshing || !(article instanceof HTMLElement) || stateOf(article) === turn.state) return;
  turn.refreshing = true;
  void receive(turn, article).finally(() => {
    turn.refreshing = false;
  });
}

function closeTurn(): void {
  request += 1;
  if (!current) return;
  const { scene: stage, root } = current;
  root.remove();
  current = undefined;
  releaseLinks();
  pictures.clear();
  engine!.dropPages(stage, () => false);
  // The canvas keeps its memory as long as it keeps its size.
  engine!.fitScene(stage, 1, 1);
}

async function pictureOf(path: string, place: Place): Promise<HTMLImageElement | undefined> {
  const key = [path, layoutSignature(), place.width, place.left].join(' ');
  const making = pictures.get(key) ?? makePicture(path, place);
  pictures.set(key, making);
  const picture = await making;
  return picture;
}

function pagesBetween(from: string, to: string): string[] {
  const order = bookOrder();
  const start = order.indexOf(from);
  const end = order.indexOf(to);
  if (start === -1 || end === -1) return [to];
  return end > start ? order.slice(start + 1, end + 1) : order.slice(end, start).reverse();
}

/* The target waits for its picture, and so does the back of the first leaf. A page in between is not worth more than a
   short wait: past it, the leaf turns and its text joins it on the way. */
function isReady(turn: Turn, path: undefined | string): boolean {
  if (path === undefined || !path || path === desk || turn.scene.textures.has(path)) return true;
  return path !== turn.target && path !== turn.first && performance.now() - turn.since > patienceMs;
}

function normalizePath(path: string): string {
  const withoutHtml = path.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
  if (withoutHtml.length > 1 && withoutHtml.endsWith('/')) return withoutHtml.slice(0, -1);
  return withoutHtml || '/';
}

function put(copy: HTMLElement, { width, left, top }: { width: number; left: number; top: number }): void {
  copy.classList.add('page-turn-copy');
  copy.style.width = `${width}px`;
  copy.style.left = `${left}px`;
  copy.style.top = `${top}px`;
}

function turnDirection(from: string, to: string): TurnDirection {
  const order = bookOrder();
  const start = order.indexOf(from);
  const end = order.indexOf(to);
  return start !== -1 && end !== -1 && end < start ? 'back' : 'forward';
}

function copyArticle(source: HTMLElement): HTMLElement {
  const copy = source.cloneNode(true) as HTMLElement;
  dropBelow(source, copy, window.innerHeight * 2);
  detach(copy);
  put(copy, source.getBoundingClientRect());
  return copy;
}

/* The final article is printed inside the cover on a long jump. */
function behindOf({ direction, target, count, pages }: Turn, index: number): string {
  if (pages[index + 1] === desk) return direction === 'back' ? cover : rearCover(target);
  return count === 1 ? '' : pages[index] + more;
}

async function waitForRoute(router: Router, path: string): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < 3000 && normalizePath(router.route.path) !== path) await nextFrame();
}

function stateOf(article: Element): string {
  const { height, width, left, top } = article.getBoundingClientRect();
  return [location.pathname, layoutSignature(), height, width, left, top].join(' ');
}

/* A tablet with a trackpad reports a fine pointer, and an iPad calls itself a Mac. */
function isPhoneOrTablet(): boolean {
  const { maxTouchPoints, userAgent } = navigator;
  return /Android|iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1);
}

/* A turn is measured once: resizing, opening the list or changing theme ends it. */
function layoutSignature(): string {
  const { classList } = document.documentElement;
  return [window.innerWidth, window.innerHeight, isListClosed(classList), classList.contains('dark')].join(' ');
}

function placeOf(article: Element): Place {
  const { width, left, top } = article.getBoundingClientRect();
  return { surroundings: surroundings(article), top: top + window.scrollY, width, left };
}

/* The home pages and the 404 never turn. The site may live under a base path. */
function isDocPath(path: string): boolean {
  const others = ['/', '/fr/', '/404', '/fr/404'].map((other) => normalizePath(withBase(other)));
  return !others.includes(normalizePath(path));
}

function canTurn(): boolean {
  return !unable && window.matchMedia(desktopQuery).matches && window.matchMedia(motionQuery).matches && canHover() && !isPhoneOrTablet();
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

/* Called at each frame: the page draws some of these again on the way. */
function holdLinks(): void {
  for (const element of document.querySelectorAll<HTMLElement>(heldSelector)) if (!element.inert) element.inert = true;
}

function layer(className: string): HTMLElement {
  const element = document.createElement('div');
  element.className = className;
  return element;
}

/* How many leaves are to be turned. */
function goalOf(turn: Turn): number {
  const landing = turn.pages.indexOf(turn.target);
  return turn.extra ? landing + 1 : landing;
}

function rearCover(path: string): string {
  return path.startsWith(withBase('/fr/')) ? rearFr : rearEn;
}

/* A browser that refuses to draw a page gets plain page changes from then on. */
function giveUp(turn: Turn): void {
  unable = true;
  if (current === turn) closeTurn();
}
