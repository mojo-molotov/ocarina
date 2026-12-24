import type { EnhanceAppContext, SiteData, Router } from 'vitepress';
import type { Component, App, Ref } from 'vue';
import type {} from 'vitepress/client';

import { withBase } from 'vitepress';
import { render, h } from 'vue';

import type { SceneFrame, SceneLeaf, Scene, Side } from './page-scene.ts';

import { createScene, drawScene, dropPages, fitScene, setPage } from './page-scene.ts';
import { surroundings, takeSnapshot } from './page-snapshot.ts';
import { canHover } from './touch-hover.ts';
import coverUrl from './assets/bg.png';

const desktopQuery = '(min-width: 60rem)';
const motionQuery = '(prefers-reduced-motion: no-preference)';
const articleSelector = '.VPDoc .content-container';
const metaSelector = '.VPDoc .meta-des';

/* What leads elsewhere waits for the end of a turn: the list of articles, which
   fades meanwhile, the summary, and the page itself, hidden under the stage. */
const heldSelector = '.VPSidebar .recommend-container, .VPDocAsideOutline, .VPDoc .content-container';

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

/* How long a turn lasts: short for one page, then longer with each page, by less and
   less, up to `farMs` from one end of the book to the other. The movement itself is
   set by the other durations of this file, and lasts `usualMs`: its clock runs
   faster to fit, so that its shape stays the same. */
const nearMs = 1200;
const farMs = 4700;
const farPages = 7;
const growth = 0.65;
const usualMs = { several: 4800, alone: 1950, cover: 5700, blank: 4900 } as const;

/* After a click during a turn, the clock changes speed little by little. */
const tempoEaseMs = 250;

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
/* Pages flipped in a bunch hold each other: they bend far less than one alone. */
const bunchStiffness = 0.75;
const stiffenMs = 200;

/* Past the first and the last page come a blank endpaper, whose other side is the
   cover, then what the book lies on. They rise higher, for the cover to be seen.
   Only a jump over three pages or more goes that far: a shorter one stops at the endpaper,
   and a page that turns alone goes nowhere past its target. */
const blank = '#blank';
const cover = '#cover';
const desk = '#desk';
const coverFrom = 3;
const coverAt = 0.44;
/* Going forward, the back cover holds here: the middle has turned over, the
   logo faces the reader, and the cover is still inside the frame. */
const backCoverAt = 0.34;
/* Room kept left of the spine, so a cover that turns over stays in the frame. */
const spineShare = 0.42;
const coverHoldMs = 700;
/* Back at the start of the book, it closes and stays shut this long, as it looks. */
const shutMs = 1000;

/* The book ends on a blank page, which stays: the leaf of the article rises with the
   others, as far as `awayAt`, then lies down over it, close behind the cover. It keeps
   standing at the spine meanwhile, or the book would look empty and loose. It goes out
   blank, as the article is on the back of the one before, and is printed once its
   front is out of sight, from `unseenFrom`. */
const awayAt = 0.62;
const unseenFrom = 0.55;
const settleMs = 2000;

/* An article without a date closes the book. */
const undated = '9999';

/* The text of pages that only pass by is softened: at full strength it flickers. */
const passingFrom = 3;
const passingInk = 0.26;
const inkMs = 150;

/* Pages go to the graphics card a few at a time: more would hold the frame up. */
const uploadMs = 8;

/* The back of a page carries on with its article, as in a book: a second picture of
   it, one screen further down, under a margin left bare. */
const more = '#more';
const moreMargin = 24;

/* The keys that scroll, held during a turn like the wheel. */
const scrollKeys = new Set(['ArrowDown', 'PageDown', 'ArrowUp', 'PageUp', 'Home', 'End', ' ']);

/* The picture is cut below the drawing. */
const coverPicture = { height: 732, width: 1279, share: 0.88 };

/* A stack of leaves over the last page. Leaf n shows pages[n], its back what follows
   on the same article: see `behindOf`. */
type Turn = {
  pictures: Map<string, HTMLImageElement>;
  curtain: HTMLElement | undefined;
  direction: TurnDirection;
  refreshing: boolean;
  asked: Set<string>;
  signature: string;
  root: HTMLElement;
  settling: boolean;
  stiffness: number;
  settled: boolean;
  beyond: boolean;
  pages: string[];
  target: string;
  leaves: Leaf[];
  wanted: number;
  first: string;
  tempo: number;
  count: number;
  since: number;
  state: string;
  scene: Scene;
  place: Place;
  box: DOMRect;
};

type Leaf = {
  frontPasses: boolean;
  frontBlank: boolean;
  backPasses: boolean;
  hesitates: boolean;
  frontInk: number;
  backInk: number;
  behind: string;
  turned: number;
  pause: number;
  speed: number;
};

/* What the blog theme says of its articles. Dates read as 2026/04/24 01:00:00. */
type SiteTheme = { blog?: { locales?: Record<string, { pagesData?: { meta: { date?: string }; route: string }[] }> } };

/* Where articles stand in the window, at the top of their page. */
type Place = { surroundings: HTMLElement[]; width: number; left: number; top: number };

type TurnDirection = 'forward' | 'back';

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
let coverImage: HTMLImageElement | undefined;
const open = new Map<boolean, { picture: Promise<HTMLImageElement>; state: string }>();

export function installPageTurn({ siteData, router, app }: EnhanceAppContext): void {
  if (typeof window === 'undefined' || installed) return;
  installed = true;
  vueApp = app;
  site = siteData;
  shown = normalizePath(location.pathname);

  // The article stays still while its pages turn. The list still scrolls.
  const hold = (event: Event): void => {
    if (!current || (event.target instanceof Element && event.target.closest('.VPSidebar, input, textarea'))) return;
    if (event instanceof KeyboardEvent && !scrollKeys.has(event.key)) return;
    event.preventDefault();
  };
  for (const type of ['wheel', 'touchmove', 'keydown']) window.addEventListener(type, hold, { passive: false });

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
  turn.tempo += (turn.wanted - turn.tempo) * Math.min(1, passed / tempoEaseMs);
  const elapsed = passed * turn.tempo;
  const stiffness = turn.count > 1 ? bunchStiffness : 0;
  turn.stiffness += (stiffness - turn.stiffness) * Math.min(1, elapsed / stiffenMs);
  const landing = pages.indexOf(turn.target);
  const ends = pages[landing + 1] === blank;
  const board = leaves[landing + 1];
  // Turning back, the leaf past the target is the front cover, seen coming.
  const shuts = turn.direction === 'back' && showsCover(turn);
  const closing = shuts ? leaves[landing] : board;
  const riseTo = turn.direction === 'forward' && showsCover(turn) ? backCoverAt : coverAt;
  if (turn.beyond && showsCover(turn) && !turn.settling && closing && closing.turned >= (shuts ? 1 : riseTo)) {
    turn.settling = true;
    // The clock of a turn runs fast or slow: the time shut does not.
    closing.pause = shuts ? shutMs * turn.tempo : coverHoldMs;
  }
  const away = !showsCover(turn) || (turn.settling && !(shuts && (closing?.pause ?? 0) > 0));
  if (turn.beyond && away && (leaves[landing]?.turned ?? 1) >= (ends ? awayAt : beyondAt)) turn.beyond = false;
  const goal = goalOf(turn);
  const pace = 1 / (turn.count > 1 ? Math.max(fastMs, slowMs - stepMs * (turn.count - 2)) : aloneMs);

  // The first leaf waits until every page can be shown.
  const ready = [...pages.slice(1, goal + 1), ...leaves.slice(0, goal).map((leaf) => leaf.behind)].every((path) => isReady(turn, path));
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
    const last = landing !== -1 && index >= landing && (turn.count > 1 || ends) && !(ends && index === landing && turn.beyond);
    const braking = last && turn.beyond ? 1 - brake * Math.min(1, leaf.turned / (ends ? riseTo : beyondAt)) : 1;
    leaf.pause = Math.max(0, leaf.pause - elapsed);
    const drive = ahead ? pace * (1 + hurry * late) * braking : -1 / (ends ? settleMs : turn.count > 1 ? returnMs : returnAloneMs);
    const rushes = turn.count > 1 && (ahead || landing === -1) && !last;
    const wanted = leaf.pause > 0 ? 0 : drive * (rushes ? 1 + rush * Math.max(0, 1 - leaf.turned / rushUntil) : 1);
    const inertia = leaf.pause > 0 ? haltMs : last || leaf.hesitates ? hangMs : inertiaMs;
    leaf.speed = leaf.turned === 0 ? wanted : leaf.speed + (wanted - leaf.speed) * Math.min(1, elapsed / inertia);
    const next = Math.min(1, Math.max(0, leaf.turned + leaf.speed * elapsed));
    leaf.turned = ahead ? Math.max(leaf.turned, Math.min(limit, next)) : next;
    // One frame past the hold throws the logo off the left edge.
    if (turn.direction === 'forward' && showsCover(turn) && index === landing + 1) leaf.turned = Math.min(leaf.turned, backCoverAt);
  });

  for (const leaf of leaves) if (!turn.beyond || leaf.turned > unseenFrom) leaf.frontBlank = false;

  while (leaves[0]?.turned === 1 && goal > 0 && pages[0] !== turn.target) {
    leaves.shift();
    pages.shift();
  }
  while (leaves.length > 0 && leaves.at(-1)?.turned === 0 && leaves.length > Math.max(0, goalOf(turn))) {
    leaves.pop();
    pages.pop();
  }

  if (leaves.length > 0) return true;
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
  const spine = Math.min(box.left, Math.round(box.width * spineShare));
  fitScene(stage, box.width, box.height, spine);
  const root = layer('page-turn-stage');
  root.setAttribute('aria-hidden', 'true');
  root.inert = true;
  root.style.top = `${box.top}px`;
  root.style.left = `${box.left - spine}px`;
  root.style.width = `${box.width + spine}px`;
  root.style.height = `${box.height}px`;

  const curtain = layer('page-turn-curtain');
  curtain.style.top = `${-box.top}px`;
  curtain.style.left = `${spine - box.left}px`;
  curtain.append(copyArticle(source));
  root.append(curtain);

  const turn: Turn = {
    asked: new Set([from + more, from]),
    signature: layoutSignature(),
    since: performance.now(),
    place: placeOf(source),
    direction: 'forward',
    pictures: new Map(),
    first: from + more,
    refreshing: false,
    settling: false,
    settled: false,
    beyond: false,
    pages: [from],
    target: from,
    scene: stage,
    stiffness: 0,
    leaves: [],
    state: '',
    wanted: 1,
    tempo: 1,
    count: 1,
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

  let last = performance.now();
  const frame = (now: number): void => {
    const elapsed = Math.min(50, Math.max(0, now - last));
    last = now;
    if (current !== turn) return;
    try {
      if (turn.signature !== layoutSignature() || !advance(turn, elapsed)) {
        closeTurn();
        return;
      }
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
    leaf.frontInk = towards(leaf.frontInk, leaf.frontBlank ? 0 : inkFor(page, leaf.frontPasses), index <= lifted && !turn.curtain);
    leaf.backInk = towards(leaf.backInk, inkFor(leaf.behind, leaf.backPasses), leaf.turned > 0);
    return {
      back: { page: leaf.behind, ink: leaf.backInk },
      front: { ink: leaf.frontInk, page },
      leading: index === lifted - 1,
      board: leaf.behind === cover,
      turned: leaf.turned
    };
  });
  const page = pages.at(-1) ?? turn.target;
  const flat = drawn[lifted]?.front ?? { ink: inkFor(page, false), page };
  // Alone, the page uncovered fades in at the pace of the one that turns.
  const [first] = leaves;
  const uncovers = first && lifted === 1 && turn.count === 1 && !turn.beyond;
  const fade = uncovers ? first.turned * first.turned * (3 - 2 * first.turned) : 1;
  const frame =
    turn.direction === 'back' ? rewound(turn, lifted, fade) : { flat: { ink: flat.ink * fade, page: flat.page }, leaves: drawn.slice(0, lifted) };
  drawScene(scene, { ...frame, stiffness: turn.stiffness });
  if (turn.curtain && textures.has(turn.pages[0] ?? '')) {
    turn.root.replaceChildren(scene.canvas);
    turn.curtain = undefined;
  }
}

/* Turning back is the turn forward played backwards, on the same spine: the page
   being left lies still, and the earlier ones come and lie down over it. At the start
   of the book, the cover closes over them, its outside up. */
function rewound(turn: Turn, lifted: number, fade: number): Omit<SceneFrame, 'stiffness'> {
  const {
    scene: { textures },
    leaves,
    pages
  } = turn;
  const side = (page: string, passes = false): Side => ({ ink: textures.has(page) ? (passes ? passingInk : 1) : 0, page });
  const coming = leaves.slice(0, lifted).flatMap((leaf, index): SceneLeaf[] => {
    const page = pages[index + 1] ?? turn.target;
    if (page === desk) return [];
    const own = leaves[index + 1];
    const behind = own?.behind ?? (page.startsWith('/') && turn.count > 1 ? page + more : blank);
    // The sheet that says so is gone as soon as the cover reopens: once shut, it is still one.
    const board = behind === cover || (page === blank && turn.settling);
    const front = side(board ? cover : page, own?.frontPasses);
    return [
      {
        back: side(board ? blank : behind, own?.backPasses),
        front: { ink: front.ink * fade, page: front.page },
        leading: index === lifted - 1,
        turned: 1 - leaf.turned,
        board
      }
    ];
  });
  return { flat: side(pages[0] ?? turn.target), leaves: coming.reverse() };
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

/* Adds the leaves that lead to the target, unless the stack already holds it or
   has to be turned back first. */
function addLeaves(turn: Turn): void {
  const { leaves, pages } = turn;
  turn.beyond = false;
  turn.settling = false;
  if (!pages.includes(turn.target)) {
    const last = pages.findLast((path) => path.startsWith('/')) ?? turn.target;
    const direction = turnDirection(last, turn.target);
    if (leaves.length > 0 && direction !== turn.direction) return;
    turn.direction = direction;
    for (const path of pagesBetween(last, turn.target)) stack(turn, path);
  }

  const landing = pages.indexOf(turn.target);
  const moving = leaves.slice(0, landing).filter((leaf) => leaf.turned < 1).length;
  if (moving <= 1) return;
  // Two or three sheets are turned as such, without going past: except onto the end of the book.
  if (moving <= 3 && pagesPast(turn.target, turn.direction, 0)[0] !== blank) return;
  if (landing === leaves.length) for (const path of pagesPast(turn.target, turn.direction, moving)) stack(turn, path);
  turn.beyond = true;
}

function aim(turn: Turn): void {
  addLeaves(turn);
  const landing = turn.pages.indexOf(turn.target);
  const goal = goalOf(turn);
  turn.count = turn.leaves.filter((leaf, index) => (index < landing ? leaf.turned < 1 : leaf.turned > 0)).length;
  turn.wanted = tempoOf(turn);
  if (turn.leaves.every((leaf) => leaf.turned === 0)) turn.tempo = turn.wanted;
  turn.leaves.forEach((leaf, index) => {
    const ahead = index < goal;
    if (leaf.turned === 0 || (ahead ? leaf.speed >= 0 : leaf.speed <= 0)) return;
    leaf.hesitates = true;
    leaf.pause = hesitateMs;
  });
  soften(turn);
  const backs = turn.leaves.map((leaf) => leaf.behind);
  // The last page to come back has a back too, and no leaf of its own.
  const last = turn.pages.at(-1);
  if (turn.direction === 'back' && last?.startsWith('/')) backs.push(last + more);
  for (const path of [...turn.pages, ...backs]) ask(turn, path);
  if (turn.pages.includes(desk)) ask(turn, cover);
}

/* Pages on their way out or back are softened, but not the target, the page
   being left, nor the one shown past the target. */
function soften(turn: Turn): void {
  const { leaves, pages } = turn;
  const several = turn.count >= passingFrom;
  const landing = pages.indexOf(turn.target);
  leaves.forEach((leaf, index) => {
    const passes = several && index > 0 && index !== landing && !(turn.beyond && index === landing + 1);
    // What can already be read keeps its strength: it would fade under the eyes.
    if ((leaves[index - 1]?.turned ?? 1) > 0) leaf.frontPasses &&= passes;
    else leaf.frontPasses = passes;
    if (leaf.turned > 0) {
      leaf.backPasses &&= several;
      return;
    }
    leaf.behind = behindOf(turn, index);
    const closes = turn.direction === 'forward' && turn.beyond && pages[landing + 1] === blank;
    leaf.backPasses = several && leaf.behind !== cover && !(closes && index === landing - 1);
    const following = leaves[index + 1];
    if (following && index === landing - 1) following.frontBlank = closes;
  });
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

/* Puts a page on the graphics card, at the same detail whether it stays or passes. */
function print(turn: Turn, path: string, picture: HTMLImageElement): void {
  const { scene: stage, box } = turn;
  setPage(stage, path, stage.scale, (context) => {
    if (path !== cover) {
      context.drawImage(picture, box.left, box.top, box.width, box.height, 0, 0, box.width, box.height);
      // The line above the cut was read on the other side.
      if (path.endsWith(more)) context.fillRect(0, 0, box.width, moreMargin);
      return;
    }
    const { height, share, width } = coverPicture;
    const wide = box.width * share;
    const high = (wide * height) / width;
    context.fillStyle = '#000';
    context.fillRect(0, 0, box.width, box.height);
    context.drawImage(picture, 0, 0, width, height, (box.width - wide) / 2, (box.height - high) / 2, wide, high);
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

/* Everything a click may need: the open page as it stands, the others, the cover. */
function prepare(): void {
  const article = document.querySelector(articleSelector);
  if (!(article instanceof HTMLElement) || current || !stageReady()) return;
  void loadCover();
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

/* A page that turns alone has a blank back, and the page it uncovers fades in along
   with it: one article at a time is on screen, so a real back cannot be told from the
   page underneath. In a jump, a back carries on with its article. Around the end of
   the book it is blank where the article lay under it before being turned back, and
   holds the target where the leaf of the target goes out blank. */
function behindOf({ direction, beyond, target, count, pages }: Turn, index: number): string {
  const page = pages[index] ?? target;
  const next = pages[index + 1] ?? target;
  if (next === desk) return cover;
  if (!beyond && count === 1) return blank;
  // Turning back, this is the back of a leaf that comes: see `rewound`.
  if (direction === 'back') return page.startsWith('/') ? page + more : blank;
  if (next === blank) return blank;
  const closes = beyond && pages[index + 1] === target && pages[index + 2] === blank;
  return closes ? next : page + more;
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

/* Has the picture of a page made, unless that is under way. */
function ask(turn: Turn, path: string): void {
  if (path === blank || path === desk || turn.asked.has(path)) return;
  turn.asked.add(path);
  const making = path === cover ? loadCover() : pictureOf(path, turn.place);
  void making.then((picture) => {
    // The page itself, once open, is a better model than its built HTML.
    if (picture && current === turn && !turn.pictures.has(path) && !turn.scene.textures.has(path)) turn.pictures.set(path, picture);
  });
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

/* How much faster than usual the clock runs, for the turn to last as long as it should. */
function tempoOf(turn: Turn): number {
  const ends = turn.beyond && turn.pages.includes(blank);
  const usual = ends ? (showsCover(turn) ? usualMs.cover : usualMs.blank) : turn.count > 1 ? usualMs.several : usualMs.alone;
  const share = Math.max(0, turn.count - 1) / (farPages - 1);
  return usual / (nearMs + (farMs - nearMs) * share ** growth);
}

function releaseLinks(): void {
  for (const element of document.querySelectorAll<HTMLElement>(heldSelector)) element.inert = false;
  // Holding the list took the focus away from the link that was followed.
  if (focused?.isConnected && document.activeElement === document.body) focused.focus({ preventScroll: true });
  focused = undefined;
}

/* The page under the stage still scrolls, and moves when its scrollbar or images
   come in: its picture is taken again, so nothing jumps when the stage goes. */
function followPage(turn: Turn): void {
  const article = document.querySelector(articleSelector);
  if (!turn.settled || turn.refreshing || !(article instanceof HTMLElement) || stateOf(article) === turn.state) return;
  turn.refreshing = true;
  void receive(turn, article).finally(() => {
    turn.refreshing = false;
  });
}

/* What lies past a page: the next one, or the end of the book, as far as the cover
   when `moving` pages are many. */
function pagesPast(path: string, direction: TurnDirection, moving: number): string[] {
  const order = bookOrder();
  const next = order[order.indexOf(path) + (direction === 'forward' ? 1 : -1)];
  if (order.includes(path) && next !== undefined) return [next];
  return moving >= coverFrom ? [blank, desk] : [blank];
}

async function pictureOf(path: string, place: Place): Promise<HTMLImageElement | undefined> {
  const key = [path, layoutSignature(), place.width, place.left].join(' ');
  const making = pictures.get(key) ?? makePicture(path, place);
  pictures.set(key, making);
  const picture = await making;
  return picture;
}

function closeTurn(): void {
  request += 1;
  if (!current) return;
  const { scene: stage, root } = current;
  root.remove();
  current = undefined;
  releaseLinks();
  pictures.clear();
  dropPages(stage, () => false);
  // The canvas keeps its memory as long as it keeps its size.
  fitScene(stage, 1, 1);
}

function pagesBetween(from: string, to: string): string[] {
  const order = bookOrder();
  const start = order.indexOf(from);
  const end = order.indexOf(to);
  if (start === -1 || end === -1) return [to];
  return end > start ? order.slice(start + 1, end + 1) : order.slice(end, start).reverse();
}

function stack(turn: Turn, path: string): void {
  turn.leaves.push({
    frontPasses: false,
    frontBlank: false,
    backPasses: false,
    hesitates: false,
    behind: path,
    frontInk: 0,
    backInk: 0,
    turned: 0,
    pause: 0,
    speed: 0
  });
  turn.pages.push(path);
}

/* The target waits for its picture, and so does the back of the first leaf. A page in between is not worth more than a
   short wait: past it, the leaf turns and its text joins it on the way. */
function isReady(turn: Turn, path: undefined | string): boolean {
  if (path === undefined || path === blank || path === desk || turn.scene.textures.has(path)) return true;
  return path !== turn.target && path !== turn.first && performance.now() - turn.since > patienceMs;
}

function normalizePath(path: string): string {
  const withoutHtml = path.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
  if (withoutHtml.length > 1 && withoutHtml.endsWith('/')) return withoutHtml.slice(0, -1);
  return withoutHtml || '/';
}

/* The scene is made once, and made again if the graphics card has lost it. */
function stageReady(): undefined | Scene {
  if (scene || unable) return scene;
  scene = createScene();
  unable = !scene;
  scene?.canvas.addEventListener('webglcontextlost', () => {
    closeTurn();
    scene = undefined;
  });
  return scene;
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

async function loadCover(): Promise<HTMLImageElement> {
  if (!coverImage) {
    coverImage = new Image();
    coverImage.src = coverUrl;
  }
  await coverImage.decode();
  return coverImage;
}

/* How many leaves are to be turned. */
function goalOf(turn: Turn): number {
  const landing = turn.pages.indexOf(turn.target);
  if (!turn.beyond) return landing;
  return landing + (showsCover(turn) && !turn.settling ? 2 : 1);
}

/* The home pages and the 404 never turn. The site may live under a base path. */
function isDocPath(path: string): boolean {
  const others = ['/', '/fr/', '/404', '/fr/404'].map((other) => normalizePath(withBase(other)));
  return !others.includes(normalizePath(path));
}

function canTurn(): boolean {
  return !unable && window.matchMedia(desktopQuery).matches && window.matchMedia(motionQuery).matches && canHover() && !isPhoneOrTablet();
}

function showsCover({ target, pages }: Turn): boolean {
  const landing = pages.indexOf(target);
  return landing !== -1 && pages[landing + 2] === desk;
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

/* A browser that refuses to draw a page gets plain page changes from then on. */
function giveUp(turn: Turn): void {
  unable = true;
  if (current === turn) closeTurn();
}
