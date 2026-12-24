import type { Router } from 'vitepress';

const desktopQuery = '(min-width: 60rem)';
const motionQuery = '(prefers-reduced-motion: no-preference)';
const durationMs = 1680;
const gutterPx = 32;
const maxTilt = 0.3;
const bezier = { x1: 0.37, x2: 0.22, y1: 0.0, y2: 1 } as const;

let installed = false;
let turning = false;
let lastPath = '';

type TurnStage = {
  shadow: HTMLElement;
  sheet: HTMLElement;
  root: HTMLElement;
  back: HTMLElement;
  height: number;
  width: number;
};

type TurnDirection = 'forward' | 'back';

type Point = { x: number; y: number };

export function installPageTurn(router: Router): void {
  if (typeof window === 'undefined' || installed) return;
  installed = true;
  lastPath = location.pathname;

  const go = router.go.bind(router);
  router.go = async (href, options) => {
    const target = new URL(href, location.origin);
    if (!shouldTurn(target)) {
      await go(href, options);
      lastPath = location.pathname;
      return;
    }

    await runTurn(target, async () => {
      await go(href, options);
    });
    lastPath = location.pathname;
  };

  window.addEventListener(
    'popstate',
    () => {
      const target = new URL(location.href);
      if (!shouldTurn(target, lastPath)) return;
      void runTurn(target, waitForContentChange).then(() => {
        lastPath = location.pathname;
      });
    },
    true
  );
}

function applyTurn(stage: TurnStage, direction: TurnDirection, progress: number): void {
  const { height, width } = stage;
  const tilt = maxTilt * (1 - progress);
  const normal = { x: Math.cos(tilt), y: Math.sin(tilt) };
  const fold = (width * normal.x + height * normal.y) * (1 - progress);
  const depth = (point: Point): number => point.x * normal.x + point.y * normal.y - fold;
  const place = (point: Point): Point => (direction === 'forward' ? point : { x: width - point.x, y: point.y });

  const page = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { y: height, x: width },
    { y: height, x: 0 }
  ];
  const flat = keepSide(page, (point) => -depth(point));
  const lifted = keepSide(page, depth);
  const mirrored = lifted.map((point) => {
    const over = 2 * depth(point);
    return { x: point.x - over * normal.x, y: point.y - over * normal.y };
  });

  stage.sheet.style.clipPath = polygon(flat.map(place));
  stage.shadow.style.clipPath = polygon(lifted.map(place));
  stage.back.style.clipPath = polygon(mirrored.map(place));

  // Both gradients run along the fold's normal, with the fold itself at `at`.
  const facing = direction === 'forward' ? normal.x : -normal.x;
  const length = Math.abs(width * normal.x) + Math.abs(height * normal.y);
  const at = fold - (width * normal.x + height * normal.y) / 2 + length / 2;
  for (const element of [stage.back, stage.shadow]) {
    element.style.setProperty('--turn-angle', `${Math.atan2(facing, -normal.y)}rad`);
    element.style.setProperty('--turn-fold', `${at}px`);
  }
}

/* One clone of the article, cut along a moving fold. The part past the fold is
   mirrored over it and painted as the blank, opaque back of the same sheet. */
function buildStage(source: HTMLElement): TurnStage {
  const box = sheetBox(source);
  const sourceBox = source.getBoundingClientRect();

  const root = layer('page-turn-stage');
  root.setAttribute('aria-hidden', 'true');
  root.inert = true;
  root.style.top = `${box.top}px`;
  root.style.left = `${box.left}px`;
  root.style.width = `${box.width}px`;
  root.style.height = `${box.height}px`;

  const shadow = layer('page-turn-shadow');
  const sheet = layer('page-turn-sheet');
  const lift = layer('page-turn-lift');
  const back = layer('page-turn-back');

  const copy = source.cloneNode(true);
  if (copy instanceof HTMLElement) {
    copy.removeAttribute('id');
    for (const node of copy.querySelectorAll('[id]')) node.removeAttribute('id');
    copy.classList.add('page-turn-copy');
    copy.style.width = `${sourceBox.width}px`;
    copy.style.left = `${sourceBox.left - box.left}px`;
    copy.style.top = `${sourceBox.top - box.top}px`;
    sheet.append(copy);
  }

  lift.append(back);
  root.append(shadow, sheet, lift);
  return { height: box.height, width: box.width, shadow, sheet, root, back };
}

async function runTurn(target: URL, update: () => Promise<void>): Promise<void> {
  const source = document.querySelector('.VPDoc .content-container');
  if (turning || !(source instanceof HTMLElement)) {
    await update();
    return;
  }

  turning = true;
  const direction = turnDirection(target);
  const stage = buildStage(source);
  applyTurn(stage, direction, 0);
  document.body.append(stage.root);

  try {
    await update();
    await animateTurn(stage, direction);
  } finally {
    stage.root.remove();
    turning = false;
  }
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

async function animateTurn(stage: TurnStage, direction: TurnDirection): Promise<void> {
  const started = performance.now();
  await new Promise<void>((resolve) => {
    const frame = (now: number): void => {
      const raw = Math.min(1, (now - started) / durationMs);
      applyTurn(stage, direction, easeBezier(raw));
      if (raw < 1) {
        requestAnimationFrame(frame);
        return;
      }
      resolve();
    };
    requestAnimationFrame(frame);
  });
}

/* The article column plus a margin, below the navbar and between the side columns. */
function sheetBox(source: HTMLElement): DOMRect {
  const rect = source.getBoundingClientRect();
  const navBottom = document.querySelector('.VPNavBar')?.getBoundingClientRect().bottom ?? 0;
  const top = Math.max(0, navBottom);
  const left = Math.max(0, rect.left - gutterPx);
  const right = Math.min(document.documentElement.clientWidth, rect.right + gutterPx);
  return new DOMRect(left, top, Math.max(0, right - left), Math.max(0, window.innerHeight - top));
}

function shouldTurn(target: URL, fromPath = location.pathname): boolean {
  if (turning) return false;
  if (!window.matchMedia(desktopQuery).matches) return false;
  if (!window.matchMedia(motionQuery).matches) return false;
  if (!(document.querySelector('.VPDoc') instanceof HTMLElement)) return false;
  if (!isDocPath(fromPath) || !isDocPath(target.pathname)) return false;
  return normalizePath(fromPath) !== normalizePath(target.pathname);
}

async function waitForContentChange(): Promise<void> {
  const before = document.querySelector('.VPDoc h1')?.textContent ?? document.title;
  const started = Date.now();
  while (Date.now() - started < 1500) {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        resolve();
      });
    });
    const now = document.querySelector('.VPDoc h1')?.textContent ?? document.title;
    if (now !== before) return;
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

function docOrder(): string[] {
  const links = document.querySelectorAll('.VPSidebar a[href], .recommend-container a[href]');
  const paths: string[] = [];
  for (const link of links) {
    if (!(link instanceof HTMLAnchorElement)) continue;
    const path = normalizePath(link.pathname);
    if (!isDocPath(path) || paths.includes(path)) continue;
    paths.push(path);
  }
  return paths;
}

function turnDirection(target: URL): TurnDirection {
  const order = docOrder();
  const fromIndex = order.indexOf(normalizePath(lastPath || location.pathname));
  const toIndex = order.indexOf(normalizePath(target.pathname));
  if (fromIndex === -1 || toIndex === -1) return 'forward';
  return toIndex < fromIndex ? 'back' : 'forward';
}

function normalizePath(path: string): string {
  const withoutHtml = path.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
  if (withoutHtml.length > 1 && withoutHtml.endsWith('/')) return withoutHtml.slice(0, -1);
  return withoutHtml || '/';
}

function polygon(points: Point[]): string {
  if (points.length < 3) return 'polygon(0 0, 0 0, 0 0)';
  return `polygon(${points.map((point) => `${point.x.toFixed(2)}px ${point.y.toFixed(2)}px`).join(', ')})`;
}

function sampleBezierDerivative(t: number, a: number, b: number): number {
  const rest = 1 - t;
  return 3 * rest * rest * a + 6 * rest * t * (b - a) + 3 * t * t * (1 - b);
}

function isDocPath(path: string): boolean {
  const clean = normalizePath(path);
  return clean !== '/' && clean !== '/fr' && clean !== '/404' && clean !== '/fr/404';
}

function sampleBezier(t: number, a: number, b: number): number {
  const rest = 1 - t;
  return 3 * rest * rest * t * a + 3 * rest * t * t * b + t * t * t;
}

function layer(className: string): HTMLElement {
  const element = document.createElement('div');
  element.className = className;
  return element;
}
