import type { EnhanceAppContext, SiteData, Router } from 'vitepress';
import type { Component, App, Ref } from 'vue';
import type {} from 'vitepress/client';

import countWord from 'theme-word-count';
import { withBase } from 'vitepress';
import { render, h } from 'vue';

import type { SceneLeaf, Scene } from './page-scene.ts';
import type * as PageScene from './page-scene.ts';

import { printInscription, loadLettering, bindInside, bindCover, boardSize } from './book-art.ts';
import { surroundings, takeSnapshot, readImages } from './page-snapshot.ts';
import { preparePaper, bookSound } from './book-sound.ts';
import { lockScroll } from './interaction-lock.ts';
import { isPhoneOrTablet } from './device.ts';
import { canHover } from './touch-hover.ts';
import { coverAir } from './book-music.ts';
import coverUrl from './assets/bg.png';

const desktopQuery = '(min-width: 60rem)';
const motionQuery = '(prefers-reduced-motion: no-preference)';
const articleSelector = '.VPDoc .content-container';
const metaSelector = '.VPDoc .meta-des';

/* What leads elsewhere waits for the end of a turn: the list of articles, which
   fades meanwhile, the summary, and the page itself, hidden under the stage. */
const heldSelector = [
  '.VPSidebar .recommend-container',
  '.VPDocAsideOutline',
  '.VPDoc .content-container',
  '.VPNavTranslations',
  '.VPNavBarTitle',
  '.blog-search',
  '.VPSwitchAppearance',
  '.sidebar-toggle-trigger',
  '.VPNavBarExtra > button',
  '.VPNavBarHamburger'
].join(', ');

/* A page in between that is still loading after this is left out, never shown blank. */
const patienceMs = 2500;

/* A wait shorter than this shows no spinner: it would only flash. */
const spinnerMs = 500;

/* A turn starts once this many leaves have all they show. */
const readyLeaves = 3;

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
const lining = '#lining';
const titlePage = '#title-page';
const colophon = '#colophon';

/* An article without a date closes the book. */
const undated = '9999';
const letteringPath = '/assets/fonts/great-vibes/GreatVibes-Regular.ttf';

/* The text of pages that only pass by is softened: at full strength it flickers. */
const passingFrom = 3;
const passingInk = 0.62;
const inkMs = 150;

/* Pages go to the graphics card a few at a time: more would hold the frame up. */
const uploadMs = 8;

/* The back of an intermediate page carries on with its article, as in a book: a second picture of
   it, one screen further down, under a margin left bare. */
const more = '#more';
const moreMargin = 24;

// Keep Three.js off the mobile and reduced-motion paths.
let engine: typeof PageScene | undefined;
let loading: Promise<void> | undefined;
/* A stack of leaves over the last page. Leaf n shows pages[n], its back what follows
   on the same article: see `behindOf`. */
type Turn = {
  landing?: { elapsed: number; zoom: number; left: number; top: number; x: number; y: number };
  pictures: Map<string, { picture: HTMLImageElement; crop: DOMRect }>;
  printed: Map<string, { picture: HTMLImageElement; crop: DOMRect }>;
  sound: ReturnType<typeof bookSound>;
  extra: undefined | 'cover' | 'peek';
  air?: ReturnType<typeof coverAir>;
  curtain: HTMLElement | undefined;
  unlockScroll: () => void;
  direction: TurnDirection;
  resting: PageScene.Side;
  curtainFading: boolean;
  refreshing: boolean;
  asked: Set<string>;
  signature: string;
  root: HTMLElement;
  settled: boolean;
  order: string[];
  pages: string[];
  framing: number;
  toTop: boolean;
  impact: Spring;
  spread: number;
  target: string;
  leaves: Leaf[];
  origin: string;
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
let openPage: { picture: Promise<HTMLImageElement>; state: string } | undefined;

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
    // VitePress registers its capture listener before theme enhancement.
    // Keep popstate independent so browser history still resolves.
    if (current || document.documentElement.classList.contains('changing-theme')) return;
    const target = new URL(href, location.origin);
    await navigate(target, async () => {
      await go(href, options);
    });
  };

  window.addEventListener(
    'popstate',
    () => {
      const target = new URL(location.href);
      void navigate(
        target,
        async () => {
          await waitForRoute(router, normalizePath(target.pathname));
        },
        true
      );
    },
    true
  );

  // Opening the search is notice as well: its results lead to other pages.
  document.addEventListener(
    'keydown',
    (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && canTurn() && isDocPath(shown)) void preload().then(prepare);
    },
    { passive: true }
  );

  // Hovering the list is enough notice to have every page ready.
  document.addEventListener(
    'pointerover',
    (event) => {
      if (!(event.target instanceof Element) || !event.target.closest('.VPSidebar, .blog-search, .VPNavBarSearch') || !canTurn()) return;
      prepare();
    },
    { passive: true }
  );
}

/* Moves every leaf by one frame. Returns false once the target lies flat. */
function advance(turn: Turn, passed: number): boolean {
  const { leaves, pages } = turn;
  leaveOutLate(turn);
  const goal = goalOf(turn);
  respond(turn.sway, turn.impact.value * 2, passed, 12, 0.28);
  respond(turn.impact, 0, passed, 17, 0.44);
  // Give the last sheet time to land before the heavier cover follows.
  const boardIndex = pages.indexOf(lining);
  const ends = boardIndex !== -1;
  // Follow the last paper across the spine before the lid moves. Keep
  // the receiving page in view until the lid clears it on reopening.
  const finalSheet = ends ? leaves[boardIndex - 1] : undefined;
  const arriving = turn.extra === 'cover' && (finalSheet?.turned ?? 1) > 0.045;
  const returning = turn.extra !== 'cover' && (!ends || (leaves[boardIndex]?.turned ?? 0) < 0.4);
  if (arriving) turn.framing = Math.min(1, turn.framing + passed / 1660);
  else if (returning) turn.framing = Math.max(0, turn.framing - passed / 1730);
  if (turn.spread === 0) turn.hold = 0;
  const duration = turn.count <= 2 ? 1320 : ends ? 1560 : 2400;
  const gap = turn.count <= 2 ? 0.32 : turn.count === 3 ? 0.28 : 0.22;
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
    // Let the board clear the final printed sheet before it comes back.
    if (!ahead && leaf === finalSheet && next && next.turned > 0.34) continue;
    const delay = board ? 1 : peek ? 0.4 : gap * (1 + 0.1 * Math.sin(leaf.grip * 30));
    if (ahead && leaf.turned === 0 && (!canLift(turn, index) || (previous && previous.turned < delay))) continue;
    if (peek) {
      // Catch the extra sheet before it crosses the spine. It decelerates
      // into the catch, hesitates, then falls back more slowly on release.
      leaf.pause += passed;
      const out = Math.min(1, leaf.pause / peekLiftMs);
      const back = Math.max(0, Math.min(1, (leaf.pause - peekLiftMs - peekHoldMs) / peekReturnMs));
      const travel = (0.375 * (Math.cos(Math.PI * back) - Math.cos(Math.PI * out))) / 2;
      const before = leaf.turned;
      leaf.turned = Math.min(previous?.turned ?? 1, travel);
      // The reader catches the extra leaf and lays it back silently.
      if (leaf.turned > before) turn.sound?.move(before, leaf.turned, peekLiftMs / (0.1875 * Math.PI), true);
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
    if (!board) turn.sound?.move(before, leaf.turned, sheetMs);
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
    turn.resting = { page: leaves[0].behind, ink: leaves[0].backInk };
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

/* Prints what has arrived, then draws the stack as it stands. */
function draw(turn: Turn, elapsed: number): void {
  const {
    scene: { textures },
    leaves,
    pages,
    scene
  } = turn;
  const started = performance.now();
  for (const [path, { picture, crop }] of turn.pictures) {
    if (performance.now() - started > uploadMs) break;
    turn.pictures.delete(path);
    turn.printed.set(path, { picture, crop });
    print(turn, path, picture, crop);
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
  // A verso can finish loading just as the sheet lands. Keep its ink
  // continuous across the handoff from the moving sheet to the stack.
  const resting = turn.resting;
  resting.ink = towards(resting.ink, inkFor(resting.page, turn.count >= passingFrom), true);
  const start = turn.order.indexOf(pages[0]);
  const position = turn.direction === 'back' ? turn.order.length - 1 - start : start;
  const travelled = drawn.reduce((sum, leaf, index) => sum + (leaf.board ? 0 : leaf.turned * chaptersUnder(turn, index)), 0);
  // Let the camera carry on through the hold instead of retracing its
  // approach when the book opens.
  engine!.drawScene(scene, {
    progress: Math.max(0, Math.min(1, (position + travelled) / Math.max(1, turn.order.length - 1))),
    lowerCover: { page: turn.direction === 'back' ? rearCover(turn.target) : cover, ink: 1 },
    spread: turn.spread ** 2 * (3 - 2 * turn.spread),
    mirrored: turn.direction === 'back',
    lining: { page: lining, ink: 1 },
    flatBoard: flat.page === lining,
    leaves: drawn.slice(0, lifted),
    impact: turn.impact.value,
    framing: turn.framing,
    landing: turn.landing,
    sway: turn.sway.value,
    hold: turn.hold,
    resting,
    flat
  });
  turn.sound?.camera(scene.camera.position.x, scene.camera.position.z, scene.book.rotation.y, elapsed);
  if (turn.spread > 0 && turn.extra === 'cover') turn.air ??= coverAir(turn.root, leaves.slice(0, -2));
  turn.air?.(elapsed, turn.spread, turn.framing, turn.extra === 'cover', leaves, (index, row) => engine!.sheetEdge(scene, index, row), turn.box);
  if (turn.curtain && !turn.curtainFading && textures.has(turn.pages[0] ?? '')) {
    const curtain = turn.curtain;
    turn.curtainFading = true;
    turn.root.prepend(scene.canvas);
    const fade = curtain.animate([{ opacity: 1 }, { opacity: 0 }], { fill: 'forwards', duration: 120 });
    fade.onfinish = fade.oncancel = () => {
      curtain.remove();
      if (turn.curtain === curtain) turn.curtain = undefined;
    };
  }
}

/* The curtain, a plain copy of the page being left, hides the change of page until
   there is something to draw. */
function openTurn(source: HTMLElement, from: string, stage: Scene): Turn {
  const box = sheetBox(source);
  engine!.fitScene(stage, box.width, box.height);
  const root = layer('page-turn-stage');
  root.setAttribute('aria-hidden', 'true');
  root.inert = true;
  const curtain = layer('page-turn-curtain');
  positionStage(root, box, curtain);
  curtain.append(copyCurtain(source));
  const spinner = layer('page-turn-wait');
  root.append(curtain, spinner);

  const turn: Turn = {
    impact: { velocity: 0, value: 0 },
    sway: { velocity: 0, value: 0 },
    resting: { page: '', ink: 0 },
    signature: layoutSignature(),
    unlockScroll: lockScroll(),
    since: performance.now(),
    asked: new Set([from]),
    place: placeOf(source),
    curtainFading: false,
    direction: 'forward',
    pictures: new Map(),
    printed: new Map(),
    sound: bookSound(),
    order: bookOrder(),
    refreshing: false,
    extra: undefined,
    settled: false,
    pages: [from],
    origin: from,
    target: from,
    scene: stage,
    toTop: true,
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
  // Capture the visible side before routing replaces the article.
  pictureOfOpen(source).then(
    (picture) => {
      if (current === turn && !turn.scene.textures.has(from)) turn.pictures.set(from, { crop: box, picture });
    },
    () => giveUp(turn)
  );

  let stable = 0;
  let handoff = 0;
  let waited = 0;
  let last = performance.now();
  const frame = (now: number): void => {
    const elapsed = Math.min(50, Math.max(0, now - last));
    last = now;
    if (current !== turn) return;
    try {
      const article = document.querySelector(articleSelector);
      if (!(article instanceof HTMLElement)) throw new Error('Missing article');
      const box = sheetBox(article);
      const changed = turn.signature !== layoutSignature() || !sameBox(box, turn.box);
      if (changed) refitTurn(turn, article, box);
      const moving = advance(turn, turn.curtain ? 0 : elapsed);
      waited = isWaiting(turn) ? waited + elapsed : 0;
      spinner.classList.toggle('seen', waited > spinnerMs);
      const landing = alignPage(turn, elapsed);
      followPage(turn);
      const pending = turn.refreshing || turn.pictures.has(turn.target);
      draw(turn, elapsed);
      // Verify the rendered pose again on the next frame and throughout the
      // blend. A second zoom invalidates even a nearly completed handoff.
      const ready = !changed && !moving && !landing && !pending && aligned(turn, article);
      stable = ready ? stable + 1 : 0;
      handoff = stable >= 2 ? Math.min(1, handoff + elapsed / 150) : 0;
      if (handoff === 1) {
        closeTurn();
        return;
      }
      if (handoff || root.style.opacity) root.style.opacity = handoff ? String(1 - handoff) : '';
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

/* Puts a page on the graphics card. Those that only pass by, and are pale, need
   less detail. */
function print(turn: Turn, path: string, picture: HTMLImageElement, crop: DOMRect): void {
  const { scene: stage, leaves, pages } = turn;
  const { height, width } = stage;
  const index = pages.indexOf(path);
  const passes = index > 0 && index < leaves.length && leaves[index]?.frontPasses === true;
  // The lens expands a letterboxed crop. Preserve one texture pixel per
  // output pixel on the reading page, including after a large zoom change.
  const fit = Math.min(width / crop.width, height / crop.height);
  const scale = path === turn.target ? stage.scale / fit : passes ? Math.max(1, stage.scale / 2) : stage.scale;
  // Supersample the fine gilt lines when zoom reduces the drawing buffer.
  engine!.setPage(stage, path, path.startsWith(cover) ? Math.max(scale, 0.5) : scale, (context) => {
    if (!path.startsWith(cover)) {
      // Inverse of the camera's reading crop. When the sheet lands the
      // visible rectangle matches the live article, including after reflow.
      const w = crop.width * fit;
      const h = crop.height * fit;
      context.drawImage(picture, crop.left, crop.top, crop.width, crop.height, (width - w) / 2, (height - h) / 2, w, h);
      // Fade the cropped continuation into the paper once, in texture
      // space, so the vignette bends with the leaf and survives landing.
      if (path.endsWith(more)) {
        const paper = '#' + stage.paper.getHexString();
        for (const gradient of [context.createLinearGradient(0, 0, width, 0), context.createLinearGradient(0, 0, 0, height)]) {
          gradient.addColorStop(0, paper);
          gradient.addColorStop(0.04, paper);
          gradient.addColorStop(0.24, paper + '00');
          gradient.addColorStop(0.76, paper + '00');
          gradient.addColorStop(0.96, paper);
          gradient.addColorStop(1, paper);
          context.fillStyle = gradient;
          context.fillRect(0, 0, width, height);
        }
      }
      return;
    }
    // The outside leather wraps the overhang on three edges.
    const board = boardSize(width, height);
    context.scale(width / board.width, height / board.height);
    bindCover(context, board.width, board.height, picture, picture === covers.get(cover), document.documentElement.classList.contains('dark'));
  });
}

/* On a hard refresh, a cloned <img> revalidates and collapses to 0×0 until
   decoded. Freeze decoded images onto canvases and lock rendered dimensions
   so the curtain matches the live page on its very first frame. */
function copyCurtain(source: HTMLElement): HTMLElement {
  const copy = source.cloneNode(true) as HTMLElement;
  const originals = [...source.querySelectorAll('img')];
  const clones = [...copy.querySelectorAll('img')];
  const box = source.getBoundingClientRect();
  dropBelow(source, copy, window.innerHeight * 2);
  detach(copy);
  const scale = Math.min(2, window.devicePixelRatio);
  originals.forEach((orig, index) => {
    const clone = clones[index];
    if (!clone || !copy.contains(clone)) return;
    const rect = orig.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (orig.complete && orig.naturalWidth > 0) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(rect.width * scale));
      canvas.height = Math.max(1, Math.round(rect.height * scale));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        try {
          ctx.drawImage(orig, 0, 0, canvas.width, canvas.height);
          const style = getComputedStyle(orig);
          canvas.className = clone.className;
          canvas.style.boxSizing = 'border-box';
          canvas.style.display = style.display;
          canvas.style.width = `${rect.width}px`;
          canvas.style.height = `${rect.height}px`;
          canvas.style.maxWidth = 'none';
          canvas.style.maxHeight = 'none';
          canvas.style.margin = style.margin;
          canvas.style.padding = style.padding;
          canvas.style.border = style.border;
          canvas.style.borderRadius = style.borderRadius;
          canvas.style.boxShadow = style.boxShadow;
          canvas.style.verticalAlign = style.verticalAlign;
          canvas.style.opacity = style.opacity;
          canvas.style.filter = style.filter;
          clone.replaceWith(canvas);
          return;
        } catch {
          // Fall through to preserving the image box dimensions.
        }
      }
    }
    clone.style.setProperty('width', `${rect.width}px`, 'important');
    clone.style.setProperty('height', `${rect.height}px`, 'important');
  });
  put(copy, box);
  return copy;
}

async function readArticle(href: string): Promise<HTMLElement | undefined> {
  const article = import.meta.env.DEV ? await renderArticle(href) : await fetchArticle(href);
  const live = document.querySelector(articleSelector);
  if (!live || !article) return undefined;

  // The theme adds this row only on mount. Measure the complete chapter
  // before trimming the snapshot, using BlogArticleAnalyze's timing rules.
  const line = document.querySelector(metaSelector)?.cloneNode(true);
  const main = article.querySelector('.main');
  if (line instanceof HTMLElement && main) {
    const link = [...document.querySelectorAll<HTMLAnchorElement>('.recommend-container a.title')].find((item) => item.pathname === href);
    const date = link?.closest('li')?.querySelector('.suffix .tag')?.textContent;
    const words = countWord(main.textContent ?? '');
    const images = main.querySelectorAll('img').length;
    const seconds = images <= 10 ? 13 * images + (images * (images - 1)) / 2 : 175 + (images - 10) * 3;
    const minutes = Math.ceil((Math.floor((words * 60) / 275) + seconds) / 60);
    const published = line.querySelector('.publishDate');
    if (published) {
      if (published.lastChild) published.lastChild.textContent = date ?? '';
      const count = published.nextElementSibling;
      const duration = count?.nextElementSibling;
      if (count?.lastChild) count.lastChild.textContent = count.lastChild.textContent?.replace(/\d+/, String(words)) ?? '';
      if (duration?.lastChild) duration.lastChild.textContent = duration.lastChild.textContent?.replace(/\d+/, String(minutes)) ?? '';
    }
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

/* Has the picture of a page made, unless that is under way. */
function ask(turn: Turn, path: string): void {
  if (!path || path === desk || turn.asked.has(path)) return;
  turn.asked.add(path);
  if (path === lining) {
    const { scene } = turn;
    engine!.setPage(scene, lining, Math.max(scene.scale, 0.5), (ctx) => {
      const board = boardSize(scene.width, scene.height);
      ctx.scale(scene.width / board.width, scene.height / board.height);
      bindInside(ctx, board.width, board.height, turn.direction === 'back');
    });
    return;
  }
  if (path === titlePage || path === colophon) {
    const { scene } = turn;
    // The site locales match LOCALES in prompts/generate-books/script.py.
    const locale = turn.target.startsWith(withBase('/fr/')) ? 'fr' : 'root';
    const title = path === titlePage ? site!.value.locales[locale].title : undefined;
    // Load while the preceding sheets turn. Paint the verso only once.
    void loadLettering(withBase(letteringPath)).then(() => {
      if (current !== turn) return;
      engine!.setPage(scene, path, scene.scale, (ctx) => {
        printInscription(ctx, scene.width, scene.height, scene.paper.r < 0.1, locale === 'fr', title);
      });
    });
    return;
  }
  const crop = turn.box;
  const making = path.startsWith(cover) ? loadCover(path) : pictureOf(path, turn.place);
  void making.then((picture) => {
    // The page itself, once open, is a better model than its built HTML.
    if (picture && current === turn && !turn.pictures.has(path) && !turn.scene.textures.has(path)) turn.pictures.set(path, { picture, crop });
  });
}

/* A click during a turn redirects the stack from where it is: nothing restarts. */
async function navigate(target: URL, update: () => Promise<void>, history = false): Promise<void> {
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
    // Arriving from a home page: warm the engine, so the next jump already turns.
    if (canTurn() && isDocPath(shown)) void preload().then(prepare);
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
  turn.toTop = !history && !target.hash;
  turn.landing = undefined;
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

/* Adds the leaves that lead to the target, unless the stack already holds it or
   has to be turned back first. */
function addLeaves(turn: Turn): void {
  const { leaves, pages } = turn;
  turn.extra = undefined;

  // A new destination can arrive while the cover is still swinging.
  const boardIndex = pages.indexOf(lining);
  if (boardIndex > 0) {
    if (leaves.slice(boardIndex - 1).some((leaf) => leaf.turned)) return;
    pages.splice(boardIndex);
    leaves.splice(boardIndex - 1);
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
    stack(turn, lining);
    stack(turn, desk);
    turn.extra = 'cover';
  }
}

// Browser zoom changes both the CSS viewport and the drawing buffer. Keep
// the moving sheets, their clocks and the audio alive across that reflow.
function refitTurn(turn: Turn, article: HTMLElement, box: DOMRect): void {
  if (!box.width || !box.height) return;
  const old = turn.box;
  const rect = article.getBoundingClientRect();
  const previous = (turn.place.left + turn.place.width / 2 - old.left) / old.width;
  const shift = (rect.left + rect.width / 2 - box.left) / box.width - previous;
  turn.signature = layoutSignature();
  turn.place = placeOf(article);
  turn.box = box;
  startLanding(turn, shift);
  positionStage(turn.root, box, turn.curtain);
  engine!.fitScene(turn.scene, box.width, box.height);
  // Refit decoded artwork immediately. Requeue article snapshots within
  // the normal upload budget, giving any newer live snapshot priority.
  for (const [path, source] of turn.printed) {
    if (path.startsWith(cover)) print(turn, path, source.picture, source.crop);
    else if (!turn.pictures.has(path)) turn.pictures.set(path, source);
  }
  for (const path of [lining, titlePage, colophon]) {
    if (!turn.scene.textures.has(path)) continue;
    turn.asked.delete(path);
    ask(turn, path);
  }
}

/* From the article list to the table of contents, or to the edges of the window
   when they are closed or absent: the sheet leaves by sliding under them. */
function sheetBox(source: HTMLElement): DOMRect {
  const article = source.getBoundingClientRect();
  const { classList } = document.documentElement;
  const clientWidth = document.body.clientWidth;
  const listClosed = isListClosed(classList);
  const list = listClosed ? undefined : document.querySelector('.VPSidebar')?.getBoundingClientRect();
  const contents = document.querySelector('.VPDocAsideOutline')?.getBoundingClientRect();

  // Whole pixels, or the pictures would be blurred.
  const nav = document.querySelector('.VPNavBar')?.getBoundingClientRect().bottom ?? 0;
  const localNav = document.querySelector('.VPLocalNav')?.getBoundingClientRect().bottom ?? 0;
  const top = Math.floor(Math.max(0, nav, localNav));
  const left = Math.floor(Math.max(0, Math.min(list?.right ?? 0, article.left)));
  const right = contents && contents.width > 0 && contents.height > 0 ? Math.ceil(Math.max(contents.left, article.right)) : clientWidth;
  return new DOMRect(left, top, Math.max(0, right - left), Math.max(0, window.innerHeight - top));
}

function alignPage(turn: Turn, elapsed: number): boolean {
  if (!turn.settled || turn.leaves.length || turn.framing) return false;
  if (turn.toTop && !turn.landing && (window.scrollY || window.scrollX)) startLanding(turn, 0);
  // Blend into the correction during the first third of the existing
  // pullback. Sample scroll here, after the router and layout have settled.
  if (turn.spread > 0.66) return true;
  const approach = turn.landing;
  if (!approach) return false;
  if (!approach.elapsed && turn.toTop) {
    approach.top = window.scrollY;
    approach.left = window.scrollX;
  }
  approach.elapsed = Math.min(1, approach.elapsed + elapsed / 460);
  const t = approach.elapsed;
  const remaining = (1 - t) ** 2 * (1 + 2 * t);
  if (turn.toTop) window.scrollTo({ left: approach.left * remaining, top: approach.top * remaining, behavior: 'instant' });
  if (t === 1) turn.landing = undefined;
  return true;
}

/* Everything a click may need: the open page as it stands, the others, the cover. */
function prepare(): void {
  preparePaper();
  const article = document.querySelector(articleSelector);
  if (!(article instanceof HTMLElement) || current || !stageReady()) return;
  void loadCover(cover);
  void loadCover(rearCover(shown));
  void loadLettering(withBase(letteringPath));
  const others = [...docLinks().keys()].filter((path) => path !== shown);
  // The files come together. Only the pictures are made one after the other.
  for (const path of others) {
    void builtArticle(path).then((built) => {
      if (built) readImages(built);
    });
  }
  pictureOfOpen(article).then(
    async () => {
      const place = placeOf(article);
      // Every front first: a jump shows them sooner than any back.
      for (const path of [...others, ...others.map((other) => other + more)]) await pictureOf(path, place);
    },
    () => undefined
  );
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

/* The target is waited for. The pages in between are not, past a while: those that
   hold the next leaf back go, and so do the extra sheet and the cover. */
function leaveOutLate(turn: Turn): void {
  const { leaves, pages } = turn;
  const next = leaves.findIndex((leaf) => leaf.turned === 0);
  if (next === -1 || performance.now() - turn.since <= patienceMs) return;
  const landing = pages.indexOf(turn.target);
  for (let index = leavesBefore(turn, next) - 1; index >= next; index -= 1) {
    if (showsAll(turn, index)) continue;
    const leaf = leaves[index];
    if (index >= landing) turn.extra = undefined;
    else if (leaf && !isReady(turn, leaf.behind)) {
      // The page in view stays: only its back is left bare. Any other goes with
      // the leaf above, which is looked at next.
      if (index === next) leaf.behind = '';
    } else if (index + 1 < landing) {
      pages.splice(index + 1, 1);
      leaves.splice(index + 1, 1);
    }
  }
}

function startLanding(turn: Turn, shift: number): void {
  const left = turn.toTop ? window.scrollX : 0;
  const top = turn.toTop ? window.scrollY : 0;
  // Limit travel to the printed area. A long document scroll runs behind
  // the top-of-page print, with only the final approach visible on paper.
  const x = Math.max(-0.06, Math.min(0.06, shift + left / turn.box.width));
  const y = Math.max(-0.06, Math.min(0.06, top / turn.box.height));
  // The lens already accounts for the new aspect. Only zoom further
  // when the pan needs extra paper at the edge of the frame.
  const zoom = 1 / (1 - 2 * Math.max(Math.abs(x), Math.abs(y)));
  if (zoom === 1 && !left && !top) {
    turn.landing = undefined;
    return;
  }
  turn.landing = { elapsed: 0, zoom, left, top, x, y };
}

/* Pages on their way out or back are softened, but not the target, the page
   being left, or the cover. */
function soften(turn: Turn): void {
  const { leaves, pages } = turn;
  const several = turn.count >= passingFrom;
  const landing = pages.indexOf(turn.target);
  leaves.forEach((leaf, index) => {
    const passes = several && index > 0 && index !== landing && pages[index] !== lining;
    // What can already be read keeps its strength: it would fade under the eyes.
    if ((leaves[index - 1]?.turned ?? 1) > 0) leaf.frontPasses &&= passes;
    else leaf.frontPasses = passes;
    if (leaf.turned > 0) {
      leaf.backPasses &&= several;
      return;
    }
    leaf.behind = behindOf(turn, index);
    leaf.backPasses = several && leaf.behind.endsWith(more);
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

async function receive(turn: Turn, article: HTMLElement): Promise<void> {
  const path = turn.target;
  const ticket = request;
  const state = stateOf(article, turn);
  const crop = turn.box;
  try {
    const picture = await takeSnapshot(copyArticle(article, turn.toTop), surroundings(article));
    if (current !== turn || request !== ticket) return;
    turn.settled = true;
    if (crop !== turn.box || state !== stateOf(article, turn)) {
      turn.state = '';
      return;
    }
    turn.pictures.set(path, { picture, crop });
    turn.asked.add(path);
    turn.state = state;
  } catch {
    if (ticket === request) giveUp(turn);
  }
}

function aligned(turn: Turn, article: HTMLElement): boolean {
  const { textures, camera, height, width } = turn.scene;
  const reading = Math.min(height / width, 1 / camera.aspect);
  const visible = (2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360)) / camera.zoom;
  return (
    (!turn.toTop || (!window.scrollX && !window.scrollY)) &&
    Math.abs(visible - reading) < 1e-6 &&
    camera.position.y === 0 &&
    camera.position.x === (turn.direction === 'back' ? -0.5 : 0.5) &&
    sameBox(turn.root.getBoundingClientRect(), turn.box) &&
    textures.has(turn.target) &&
    stateOf(article, turn) === turn.state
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

/* Only a full turn adds the lining. Keep the inscription on the paper facing it. */
function behindOf({ direction, target, origin, count, pages }: Turn, index: number): string {
  if (pages[index + 1] === desk) return direction === 'back' ? cover : rearCover(target);
  if (pages[index + 1] === lining) {
    if (pages[index].endsWith('/what-is-it')) return titlePage;
    if (pages[index].endsWith('/ocarina-symphony')) return colophon;
    return '';
  }
  // The stack shifts as leaves land. Identify the departing sheet by
  // its article, so its print never reappears on the reverse or the pile.
  return count === 1 || pages[index] === origin ? '' : pages[index] + more;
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

function aim(turn: Turn): void {
  addLeaves(turn);
  const landing = turn.pages.indexOf(turn.target);
  turn.count = turn.leaves.filter((leaf, index) => (index < landing ? leaf.turned < 1 : leaf.turned > 0)).length;
  soften(turn);
  if (turn.extra === 'cover') ask(turn, turn.direction === 'back' ? rearCover(turn.target) : cover);
  if (turn.count >= 3 || turn.extra === 'cover') ask(turn, lining);
  for (const path of [...turn.pages, ...turn.leaves.map((leaf) => leaf.behind)]) ask(turn, path);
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

function stateOf(article: Element, turn?: Turn): string {
  const { height, width, left, top } = article.getBoundingClientRect();
  return [
    location.pathname,
    layoutSignature(),
    height,
    width,
    left + (turn?.toTop ? window.scrollX : 0),
    top + (turn?.toTop ? window.scrollY : 0),
    turn?.box.x,
    turn?.box.y,
    turn?.box.width,
    turn?.box.height
  ].join(' ');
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

function copyArticle(source: HTMLElement, toTop = false): HTMLElement {
  const copy = source.cloneNode(true) as HTMLElement;
  const box = source.getBoundingClientRect();
  if (toTop) {
    box.y += window.scrollY;
    box.x += window.scrollX;
  }
  dropBelow(source, copy, window.innerHeight * 2 - (toTop ? window.scrollY : 0));
  detach(copy);
  put(copy, box);
  return copy;
}

function closeTurn(): void {
  request += 1;
  if (!current) return;
  const { scene: stage, root } = current;
  current.unlockScroll();
  current.sound?.stop();
  root.remove();
  current = undefined;
  releaseLinks();
  pictures.clear();
  engine!.dropPages(stage, () => false);
  // The canvas keeps its memory as long as it keeps its size.
  engine!.fitScene(stage, 1, 1);
}

/* Cache each intermediate chapter once for both sides of the sheet. */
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

function positionStage(root: HTMLElement, box: DOMRect, curtain?: HTMLElement): void {
  root.style.top = `${box.top}px`;
  root.style.left = `${box.left}px`;
  root.style.width = `${box.width}px`;
  root.style.height = `${box.height}px`;

  if (!curtain) return;
  curtain.style.top = `${-box.top}px`;
  curtain.style.left = `${-box.left}px`;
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

/* Router positioning and late images can still change the article behind
   the stage. Refresh its picture so it lines up when the stage goes. */
function followPage(turn: Turn): void {
  const article = document.querySelector(articleSelector);
  if (!turn.settled || turn.refreshing || !(article instanceof HTMLElement) || stateOf(article, turn) === turn.state) return;
  turn.refreshing = true;
  void receive(turn, article).finally(() => {
    turn.refreshing = false;
  });
}

/* Whether all that a leaf shows as it turns is printed: its back, the page under it,
   and the back of that page, which can no longer be left out once it is in view. */
function showsAll(turn: Turn, index: number): boolean {
  const { leaves, pages } = turn;
  const under = pages[index + 1];
  const goesOn = index + 1 < pages.indexOf(turn.target) || under === lining;
  return isReady(turn, leaves[index]?.behind) && isReady(turn, under) && (!goesOn || isReady(turn, leaves[index + 1]?.behind));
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

function pictureOfOpen(article: HTMLElement): Promise<HTMLImageElement> {
  const state = stateOf(article);
  if (openPage?.state !== state) {
    openPage = { picture: takeSnapshot(copyArticle(article), surroundings(article)), state };
  }
  return openPage.picture;
}

function normalizePath(path: string): string {
  const withoutHtml = path.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
  if (withoutHtml.length > 1 && withoutHtml.endsWith('/')) return withoutHtml.slice(0, -1);
  return withoutHtml || '/';
}

function sameBox(a: DOMRect, b: DOMRect): boolean {
  // Browser zoom can round a fixed CSS edge to a fraction of a pixel.
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.width - b.width), Math.abs(a.height - b.height)) < 0.5;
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

/* A leaf stands for the pages left out under it too, so the pile keeps its pace. */
function chaptersUnder({ order, pages }: Turn, index: number): number {
  const from = order.indexOf(pages[index] ?? '');
  const to = order.indexOf(pages[index + 1] ?? '');
  return from === -1 || to === -1 ? 1 : Math.abs(to - from);
}

function layoutSignature(): string {
  const { classList } = document.documentElement;
  return [window.innerWidth, window.innerHeight, window.devicePixelRatio, isListClosed(classList), classList.contains('dark')].join(' ');
}

/* Whether the book lies still because the next leaf lacks something to show. */
function isWaiting(turn: Turn): boolean {
  const next = turn.leaves.findIndex((leaf) => leaf.turned < 1);
  return next !== -1 && next < goalOf(turn) && turn.leaves[next]?.turned === 0 && !canLift(turn, next);
}

async function waitForRoute(router: Router, path: string): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < 3000 && normalizePath(router.route.path) !== path) await nextFrame();
}

function placeOf(article: Element): Place {
  const { width, left, top } = article.getBoundingClientRect();
  return { surroundings: surroundings(article), top: top + window.scrollY, width, left };
}

/* How many leaves are to be turned. */
function goalOf(turn: Turn): number {
  const landing = turn.pages.indexOf(turn.target);
  return turn.extra === 'cover' ? turn.leaves.length : turn.extra === 'peek' ? landing + 1 : landing;
}

/* The home pages and the 404 never turn. The site may live under a base path. */
function isDocPath(path: string): boolean {
  const others = ['/', '/fr/', '/404', '/fr/404'].map((other) => normalizePath(withBase(other)));
  return !others.includes(normalizePath(path));
}

function canTurn(): boolean {
  return !unable && window.matchMedia(desktopQuery).matches && window.matchMedia(motionQuery).matches && canHover() && !isPhoneOrTablet();
}

function canLift(turn: Turn, index: number): boolean {
  return turn.leaves.slice(0, leavesBefore(turn, index)).every((_, other) => showsAll(turn, other));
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

function isReady({ scene: { textures } }: Turn, path: undefined | string): boolean {
  return !path || path === desk || textures.has(path);
}

/* How many leaves, from the top, must show all they have for this one to lift. */
function leavesBefore(turn: Turn, index: number): number {
  return Math.min(goalOf(turn), Math.max(index + 1, readyLeaves));
}

function rearCover(path: string): string {
  return path.startsWith(withBase('/fr/')) ? rearFr : rearEn;
}

/* A browser that refuses to draw a page gets plain page changes from then on. */
function giveUp(turn: Turn): void {
  unable = true;
  if (current === turn) closeTurn();
}
