import { inkSound } from './book-sound.ts';

// Use the same alpha field for both prints in viewer coordinates, so the
// droplets line up even when the two illustrations have different sizes.
export async function wash(img: HTMLImageElement, direction: number, duration: number, outgoing?: HTMLImageElement, closing = false): Promise<void> {
  const host = img.parentElement;
  if (!host) return;
  if (!img.naturalWidth) {
    try {
      await img.decode();
    } catch {
      return;
    }
    if (!img.isConnected) return;
  }
  const width = host.clientWidth;
  const height = host.clientHeight;
  if (!width || !height) return;
  const scale = Math.min(devicePixelRatio, 1920 / Math.max(width, height));
  const mask = document.createElement('canvas');
  mask.width = 640;
  mask.height = Math.round((640 * height) / width);
  const ink = mask.getContext('2d')!;
  const seed = blot();
  const drops = Array.from({ length: 12 }, (_, i) => {
    const x = ((i % 4) + 0.25 + 0.5 * Math.random()) / 4;
    const y = (Math.floor(i / 4) + 0.2 + 0.6 * Math.random()) / 3;
    return {
      delay: i === 5 ? 0 : 0.05 + x * 0.22 + Math.random() * 0.18,
      x: (direction > 0 ? 1 - x : x) * mask.width,
      angle: Math.random() * Math.PI * 2,
      y: y * mask.height
    };
  });

  function print(source: HTMLImageElement, visible: boolean) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    canvas.className = 'viewer-ink';
    const ctx = canvas.getContext('2d')!;
    const style = getComputedStyle(source);
    const [x, y] = style.translate.split(' ').map((value) => parseFloat(value) || 0);
    const zoom = parseFloat(style.scale) || 1;
    const rotation = ((parseFloat(style.rotate) || 0) * Math.PI) / 180;
    const w = source.offsetWidth;
    const h = source.offsetHeight;
    source.style.visibility = 'hidden';
    if (visible) host!.append(canvas);
    return {
      blend(previous: HTMLCanvasElement) {
        // Add complementary premultiplied colours. A normal source-over
        // blend would let the dark backdrop show through at half opacity.
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(previous, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
      },
      paint() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.scale(scale, scale);
        ctx.translate(width / 2 + (x || 0), height / 2 + (y || 0));
        ctx.rotate(rotation);
        ctx.scale(zoom, zoom);
        ctx.drawImage(source, -w / 2, -h / 2, w, h);
        ctx.restore();
      },
      apply(mode: GlobalCompositeOperation) {
        ctx.globalCompositeOperation = mode;
        ctx.drawImage(mask, 0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = 'source-over';
      },
      canvas
    };
  }

  const old = outgoing ? print(outgoing, false) : undefined;
  const current = print(img, true);
  const radius = Math.hypot(mask.width / 4, mask.height / 3);
  const spread = (time: number): void => {
    ink.clearRect(0, 0, mask.width, mask.height);
    for (const drop of drops) {
      const t = Math.max(0, Math.min(1, (time - drop.delay) / 0.55));
      if (!t) continue;
      const r = radius * t ** 1.24;
      ink.save();
      ink.translate(drop.x, drop.y);
      ink.rotate(drop.angle);
      ink.drawImage(seed, -r, -r, r * 2, r * 2);
      ink.restore();
    }
    // Seal the corners on very wide screens before handing back to the DOM.
    if (time > 0.9) {
      ink.globalAlpha = Math.min(1, (time - 0.9) * 10);
      ink.fillRect(0, 0, mask.width, mask.height);
      ink.globalAlpha = 1;
    }
  };

  return new Promise((resolve) => {
    if (!outgoing) inkSound(duration, closing);
    const start = performance.now();
    const frame = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      if (t === 1 || !img.isConnected || host.clientWidth !== width || host.clientHeight !== height) {
        current.canvas.remove();
        if (!closing) img.style.removeProperty('visibility');
        resolve();
        return;
      }
      spread(closing ? 1 - t : t);
      current.paint();
      current.apply('destination-in');
      if (old) {
        old.paint();
        old.apply('destination-out');
        current.blend(old.canvas);
      }
      requestAnimationFrame(frame);
    };
    frame(start);
  });
}

// Keep the grain fixed as a drop grows. Several translucent capillary
// fringes and satellite droplets make each edge break up before it joins.
function blot(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(256, 256);
  const shape = new Path2D();
  for (let i = 0; i < 720; i++) {
    const a = (i * Math.PI) / 360;
    const r = 190 + 12 * Math.sin(5 * a) + 8 * Math.cos(9 * a) + 5 * Math.sin(31 * a) + 9 * Math.random();
    shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  for (const size of [1.15, 1.1, 1.06, 1.03, 1]) {
    ctx.save();
    ctx.scale(size, size);
    ctx.globalAlpha = size === 1 ? 1 : 0.12 + (1.15 - size) * 3;
    ctx.fill(shape);
    ctx.restore();
  }
  for (let i = 0; i < 105; i++) {
    const a = Math.random() * 2 * Math.PI;
    const r = 184 + 60 * Math.random();
    ctx.beginPath();
    ctx.globalAlpha = 0.18 + Math.random() * 0.54;
    ctx.arc(r * Math.cos(a), r * Math.sin(a), 1 + 9 * Math.random() ** 4, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}
