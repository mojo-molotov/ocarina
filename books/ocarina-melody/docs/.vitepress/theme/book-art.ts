/* Artwork is painted in binding coordinates, independent of screen shape. */

const gold = '#e0b56c';
const leather = '#21162a';

export function bindCover(ctx: CanvasRenderingContext2D, width: number, height: number, image: HTMLImageElement, front: boolean): void {
  ctx.save();
  ctx.scale(width / 1000, height / 1280);
  const ground = ctx.createRadialGradient(510, 600, 110, 510, 600, 810);
  ground.addColorStop(0, '#080810');
  ground.addColorStop(0.7, leather);
  ground.addColorStop(1, '#0c090f');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, 1000, 1280);
  // Dry grain, deterministic so the finish doesn't crawl between turns.
  let seed = 127;
  const random = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  ctx.fillStyle = '#ffcf9420';
  for (let n = 0; n < 28000; n++) ctx.fillRect(random() * 1000, random() * 1280, random() * 3, 1.5);
  ctx.strokeStyle = gold;
  for (const inset of [26, 35, 75, 82]) {
    ctx.lineWidth = inset === 35 ? 5 : 2;
    ctx.strokeRect(inset, inset, 1000 - 2 * inset, 1280 - 2 * inset);
  }
  ctx.translate(500, 640);
  // Keep the illustration and brass dial in proportion on a page that
  // fills the article viewport, including landscape windows.
  ctx.save();
  const aspect = width / height;
  const fit = Math.min(1, (front ? 0.99 : 0.82) / aspect);
  ctx.scale(fit, fit * aspect * 1.28);
  ctx.fillStyle = gold;
  // A pair of astrolabe rings surrounds the instrument on the front.
  if (front) {
    for (const radius of [357, 366, 402, 408]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.save();
    for (let i = 0; i < 96; i++) {
      ctx.rotate(Math.PI / 48);
      ctx.fillStyle = gold;
      ctx.fillRect(-1, 371, 2, i % 4 === 0 ? 25 : 10);
      if (i % 12 === 0) star(ctx, 0, 384, 22);
    }
    ctx.restore();
    if (aspect < 0.83)
      for (const y of [-478, 478]) {
        star(ctx, 0, y, 48);
        star(ctx, 65, y, 12);
        star(ctx, -65, y, 12);
      }
  }
  const w = front ? 1279 : image.naturalWidth;
  const h = front ? 732 : image.naturalHeight;
  const span = front ? 665 : 820;
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(image, 0, 0, w, h, -span / 2, (-span * h) / w / 2, span, (span * h) / w);
  ctx.restore();
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      ctx.save();
      ctx.scale(x, y);
      ctx.translate(-500, -640);
      corner(ctx);
      ctx.restore();
    }
  for (const y of [-1, 1]) {
    ctx.save();
    ctx.scale(1, y);
    ctx.fillStyle = gold;
    for (let x = -285; x <= 285; x += 30) star(ctx, x, 585, x % 90 === 0 ? 12 : 5);
    if (!front) star(ctx, 0, 509, 31);
    ctx.restore();
  }
  ctx.restore();
}

function corner(ctx: CanvasRenderingContext2D): void {
  const metal = ctx.createLinearGradient(0, 0, 125, 125);
  for (const [i, tone] of ['#704322', '#ffe5a0', '#b17a39', '#553422', '#edc075'].entries()) metal.addColorStop(i / 4, tone);
  ctx.fillStyle = metal;
  ctx.strokeStyle = '#ffda89';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(6, 6);
  ctx.lineTo(236, 6);
  ctx.bezierCurveTo(195, 72, 108, 16, 92, 92);
  ctx.bezierCurveTo(16, 108, 72, 195, 6, 236);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#37202a';
  star(ctx, 51, 51, 41);
  ctx.strokeStyle = '#543420';
  for (const [x, y] of [
    [51, 51],
    [25, 137],
    [137, 25]
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fillStyle = metal;
    ctx.fill();
    ctx.stroke();
  }
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const length = i % 2 ? r * 0.24 : r;
    ctx.lineTo(x + Math.cos(a) * length, y + Math.sin(a) * length);
  }
  ctx.closePath();
  ctx.fill();
}
