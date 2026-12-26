import { viewerMotionSound } from './book-sound.ts';
import { isPhoneOrTablet } from './device.ts';
import { playEffect } from './site-sound.ts';
import { wash } from './ink-wash.ts';

/* Limits the drag of vitepress-plugin-image-preview's viewer. The viewer keeps its
   offsets to itself, so they are corrected through its own mouse handlers: it is
   sent the pointer position that lands on the limit. */
const bleedMaxPx = 64;
const bleedRatio = 0.08;
const imageSelector = '.vitepress-image-viewer__img';

type Drag = { img: HTMLImageElement; pointer: Offset; offset: Offset };
type Offset = { x: number; y: number };

let installed = false;
let drag: Drag | null = null;

export function installImageViewerGuard(): void {
  if (typeof window === 'undefined' || installed) return;
  installed = true;

  // The viewer listens on window for keys and on the wrapper for wheel
  // events. Guard both before the plugin can change its internal index.
  for (const type of ['click', 'mousedown', 'keydown', 'wheel']) {
    window.addEventListener(type, guardTransition, { passive: false, capture: true });
  }

  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') prepareSlide(event.key === 'ArrowRight' ? 1 : -1);
    },
    true
  );
  document.addEventListener(
    'click',
    (event) => {
      if (!(event.target instanceof Element)) return;
      const tool = event.target.closest('.vitepress-image-viewer__actions__inner > span');
      if (tool && !isPhoneOrTablet()) listenForMotion(tool);
      if (event.target.closest('.vitepress-image-viewer__next')) prepareSlide(1);
      if (event.target.closest('.vitepress-image-viewer__prev')) prepareSlide(-1);
    },
    true
  );
  document.addEventListener('mousedown', startDrag, true);
  window.addEventListener('mousemove', limitDrag, true);
  window.addEventListener('mouseup', endDrag, true);

  new MutationObserver(settleViewer).observe(document.documentElement, {
    attributeFilter: ['style'],
    attributes: true,
    childList: true,
    subtree: true
  });
}

// The plugin reuses a single img. Freeze the outgoing view before Vue resets
// its pan and rotation, and keep it visible until the new pixels are ready.
function prepareSlide(direction: number): void {
  if (isPhoneOrTablet()) return;
  const img = document.querySelector(imageSelector);
  if (!(img instanceof HTMLImageElement)) return;
  const canvas = img.parentElement;
  const viewer = canvas?.parentElement;
  const arrow = viewer?.querySelector(direction === 1 ? '.vitepress-image-viewer__next' : '.vitepress-image-viewer__prev');
  if (!canvas || !viewer || !arrow || arrow.classList.contains('is-disabled')) return;
  const source = img.src;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    requestAnimationFrame(() => {
      if (img.isConnected && source !== img.src) playEffect('image-change');
    });
    return;
  }
  const previous = img.cloneNode(false) as HTMLImageElement;
  previous.className = 'viewer-outgoing';
  previous.setAttribute('aria-hidden', 'true');
  const style = getComputedStyle(img);
  previous.style.cssText = `scale:${style.scale};rotate:${style.rotate};translate:${style.translate}`;
  viewer.setAttribute('aria-busy', 'true');
  requestAnimationFrame(async () => {
    try {
      if (source === img.src || !img.isConnected) return;
      canvas.prepend(previous);
      img.classList.add('viewer-loading');
      img.getAnimations().forEach((animation) => animation.cancel());
      await Promise.all([img.decode(), previous.decode()]);
      if (!img.isConnected || viewer.classList.contains('viewer-fade-leave-active')) return;
      img.classList.remove('viewer-loading');
      playEffect('image-change');
      arrow.animate([{ scale: 1 }, { scale: 0.88 }, { scale: 1.07 }, { scale: 1 }], 560);
      viewer.querySelector('.vitepress-image-viewer__progress')?.animate(
        [
          { translate: '0 6px', opacity: 0 },
          { translate: '0 0', opacity: 0.8 }
        ],
        710
      );
      await wash(img, direction, 1580, previous);
    } catch {
      // If decoding fails, leave the original viewer in control.
    } finally {
      previous.remove();
      img.classList.remove('viewer-loading');
      img.style.removeProperty('visibility');
      viewer.removeAttribute('aria-busy');
    }
  });
}

/* After a zoom, a rotation or a new image, brings the image back inside its limits. */
function settleViewer(): void {
  const img = document.querySelector(imageSelector);
  if (!(img instanceof HTMLImageElement)) return;
  const zoomed = readScale(img) > 1;
  img.classList.toggle('is-zoomed', zoomed);
  const viewer = img.closest('.vitepress-image-viewer__wrapper');
  viewer?.querySelector('.vitepress-image-viewer__actions__inner > span:first-child')?.setAttribute('aria-disabled', String(!zoomed));
  if (viewer && !viewer.hasAttribute('data-opened')) {
    viewer.setAttribute('data-opened', '');
    if (!isPhoneOrTablet() && window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      viewer.setAttribute('aria-busy', 'true');
      void wash(img, 1, 1420).finally(() => viewer.removeAttribute('aria-busy'));
      const closing = new MutationObserver(() => {
        if (!viewer.classList.contains('viewer-fade-leave-active')) return;
        closing.disconnect();
        const duration = Number.parseFloat(getComputedStyle(viewer).transitionDuration) * 1000;
        if (duration > 0) void wash(img, 1, duration, undefined, true);
      });
      closing.observe(viewer, { attributeFilter: ['class'], attributes: true });
    }
  }
  if (drag) return;

  const from = readOffset(img);
  const to = limitOffset(img, from);
  if (Math.abs(to.x - from.x) < 1 && Math.abs(to.y - from.y) < 1) return;
  img.dispatchEvent(new MouseEvent('mousedown', { cancelable: true, bubbles: true, clientX: 0, clientY: 0, button: 0 }));
  window.dispatchEvent(new MouseEvent('mousemove', { clientX: to.x - from.x, clientY: to.y - from.y, cancelable: true }));
  window.dispatchEvent(new MouseEvent('mouseup'));
}

// Compare Vue's target values before and after the click, not the
// interpolated CSS values. A button at its limit makes no movement.
function listenForMotion(tool: Element): void {
  const img = tool.closest('.vitepress-image-viewer__wrapper')?.querySelector(imageSelector);
  if (!(img instanceof HTMLImageElement)) return;
  const { translate, rotate, scale } = img.style;
  // Reset is the only control between two dividers in the plugin toolbar.
  const reset = tool.previousElementSibling?.matches('i') && tool.nextElementSibling?.matches('i');
  requestAnimationFrame(() => {
    if (!img.isConnected) return;
    const after = img.style;
    if (scale === after.scale && rotate === after.rotate && translate === after.translate) return;
    if (reset) viewerMotionSound('reset');
    else if (rotate !== after.rotate) viewerMotionSound(parseFloat(after.rotate) > parseFloat(rotate) ? 'right' : 'left');
    else if (scale !== after.scale) viewerMotionSound(readScale(img) > parseFloat(scale) ? 'in' : 'out');
  });
}

function limitOffset(img: HTMLImageElement, offset: Offset): Offset {
  const scale = readScale(img);
  if (scale <= 1) return { x: 0, y: 0 };

  const sideways = Math.abs(Number.parseFloat(img.style.rotate) || 0) % 180 === 90;
  const width = (sideways ? img.offsetHeight : img.offsetWidth) * scale;
  const height = (sideways ? img.offsetWidth : img.offsetHeight) * scale;
  const bleed = Math.min(bleedMaxPx, Math.round(Math.min(window.innerWidth, window.innerHeight) * bleedRatio));
  return {
    y: clamp(offset.y, Math.max(0, (height - window.innerHeight) / 2) + bleed),
    x: clamp(offset.x, Math.max(0, (width - window.innerWidth) / 2) + bleed)
  };
}

function limitDrag(event: MouseEvent): void {
  if (!drag || !event.isTrusted) return;
  const { pointer, offset, img } = drag;
  const wanted = { x: offset.x + event.clientX - pointer.x, y: offset.y + event.clientY - pointer.y };
  const allowed = limitOffset(img, wanted);
  if (allowed.x === wanted.x && allowed.y === wanted.y) return;

  event.stopImmediatePropagation();
  event.preventDefault();
  window.dispatchEvent(
    new MouseEvent('mousemove', {
      clientX: pointer.x + allowed.x - offset.x,
      clientY: pointer.y + allowed.y - offset.y,
      cancelable: true
    })
  );
}

function guardTransition(event: Event): void {
  if (event instanceof KeyboardEvent && !['ArrowRight', 'ArrowLeft', 'Escape'].includes(event.key)) return;
  const viewer = document.querySelector('.vitepress-image-viewer__wrapper');
  if (!viewer?.matches('.viewer-fade-enter-active, .viewer-fade-leave-active, [aria-busy="true"]')) return;
  if (event instanceof KeyboardEvent && event.key === 'Escape' && viewer.querySelector('.viewer-loading')) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}

function startDrag(event: MouseEvent): void {
  if (!event.isTrusted || event.button !== 0 || !(event.target instanceof Element)) return;
  const img = event.target.closest(imageSelector);
  if (!(img instanceof HTMLImageElement)) return;
  if (readScale(img) <= 1) {
    event.preventDefault();
    event.stopImmediatePropagation();
    return;
  }
  drag = { pointer: { x: event.clientX, y: event.clientY }, offset: readOffset(img), img };
}

function readOffset(img: HTMLImageElement): Offset {
  const [x = 0, y = 0] = img.style.translate.split(' ').map((value) => Number.parseFloat(value) || 0);
  return { x, y };
}

function clamp(value: number, limit: number): number {
  return Math.min(limit, Math.max(-limit, value));
}

function readScale(img: HTMLImageElement): number {
  return Number.parseFloat(img.style.scale) || 1;
}

function endDrag(event: MouseEvent): void {
  if (event.isTrusted) drag = null;
}
