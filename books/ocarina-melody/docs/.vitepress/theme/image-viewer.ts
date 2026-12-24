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

/* After a zoom, a rotation or a new image, brings the image back inside its limits. */
function settleViewer(): void {
  const img = document.querySelector(imageSelector);
  if (!(img instanceof HTMLImageElement)) return;
  img.classList.toggle('is-zoomed', readScale(img) > 1);
  if (drag) return;

  const from = readOffset(img);
  const to = limitOffset(img, from);
  if (Math.abs(to.x - from.x) < 1 && Math.abs(to.y - from.y) < 1) return;
  img.dispatchEvent(new MouseEvent('mousedown', { cancelable: true, bubbles: true, clientX: 0, clientY: 0, button: 0 }));
  window.dispatchEvent(new MouseEvent('mousemove', { clientX: to.x - from.x, clientY: to.y - from.y, cancelable: true }));
  window.dispatchEvent(new MouseEvent('mouseup'));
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
