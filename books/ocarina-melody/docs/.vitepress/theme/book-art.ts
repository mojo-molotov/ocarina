/* Artwork is painted in binding coordinates, independent of screen shape. */

const gold = '#e0b56c';
const leather = '#21162a';

export function bindCover(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  image: HTMLImageElement,
  front: boolean,
  dark: boolean
): void {
  ctx.save();
  const scale = Math.min(width / 1000, height / 1280);
  const wBoard = width / scale;
  const hBoard = height / scale;
  ctx.scale(scale, scale);
  ctx.translate(wBoard / 2, hBoard / 2);
  const ground = ctx.createRadialGradient(10, -40, 110, 10, -40, Math.hypot(wBoard, hBoard) / 2);
  ground.addColorStop(0, '#080810');
  ground.addColorStop(0.7, leather);
  ground.addColorStop(1, '#0c090f');
  ctx.fillStyle = ground;
  ctx.fillRect(-wBoard / 2, -hBoard / 2, wBoard, hBoard);
  let seed = 127;
  const random = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  ctx.fillStyle = '#ffcf9420';
  for (let n = 0; n < 28000; n++) ctx.fillRect((random() - 0.5) * wBoard, (random() - 0.5) * hBoard, random() * 3, 1.5);
  ctx.strokeStyle = gold;
  for (const inset of [26, 35, 75, 82]) {
    ctx.lineWidth = inset === 35 ? 5 : 2;
    ctx.strokeRect(inset - wBoard / 2, inset - hBoard / 2, wBoard - 2 * inset, hBoard - 2 * inset);
  }
  extraTooling(ctx, wBoard, hBoard, front);
  // The program and its types face the corresponding categorical language.
  // "in" is the initial F-algebra. The margin on the reverse uses monad laws.
  const bands = front
    ? ([
        { text: 'map (g ∘ f) = map g ∘ map f', margin: '∀α. (α → α) → α → α', left: dark ? 'moon' : 'sun', right: 'sphere' },
        { text: 'fold φ ∘ in = φ ∘ F(fold φ)', margin: '(A × B → C) ≅ (A → B → C)', right: 'compass', left: 'stone' }
      ] as const)
    : ([
        { text: 'Nat(Hom(A, −), F) ≅ F(A)', margin: 'μ ∘ Tμ = μ ∘ μT', right: 'square', left: 'flower' },
        { text: 'Hom(LX, Y) ≅ Hom(X, RY)', margin: 'μ ∘ Tη = id = μ ∘ ηT', right: 'spiral', left: 'glass' }
      ] as const);
  for (const [index, band] of bands.entries()) {
    const sign = index === 0 ? -1 : 1;
    ctx.save();
    ctx.translate(0, sign * 475);
    ctx.font = 'italic 43px "Cambria Math", "STIX Two Math", Georgia, serif';
    engravedLine(ctx, band.text, 253);
    ctx.restore();
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 328, sign * 475);
      seal(ctx, side < 0 ? band.left : band.right);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(sign * 340, 0);
    ctx.rotate((sign * Math.PI) / 2);
    ctx.font = 'italic 34px "Cambria Math", "STIX Two Math", Georgia, serif';
    engravedLine(ctx, band.margin, 385);
    ctx.restore();
  }
  ctx.save();
  const fit = front ? 0.735 : 0.684;
  ctx.scale(fit, fit);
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
    ctx.save();
    ctx.translate(0, -249);
    lambdaKnights(ctx);
    ctx.restore();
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
      ctx.translate(-wBoard / 2, -hBoard / 2);
      corner(ctx);
      ctx.restore();
    }
  for (const y of [-1, 1]) {
    ctx.save();
    ctx.scale(1, y);
    ctx.fillStyle = gold;
    for (let x = -270; x <= 270; x += 30) star(ctx, x, hBoard / 2 - 55, x % 90 === 0 ? 12 : 5);
    ctx.restore();
  }
  ctx.restore();
}

export function leatherTile(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 192, 192);
  const texture = leatherGrain(ctx);
  if (texture) {
    ctx.fillStyle = texture;
    ctx.fillRect(0, 0, 192, 192);
  }
  return canvas;
}

// One square at the fore edge, two at the head and tail. The mesh,
// its print and the bosses must all use the same finished size.
export function boardSize(width: number, height: number, spread = 1) {
  const square = 0.016 * Math.min(width, height) * spread;
  return { height: height + 2 * square, width: width + square, square };
}

// Only the spare dimension grows. Keep the gilding clear of the main
// seals and the inner rule, even at the first pixel of a new band.
function extraTooling(ctx: CanvasRenderingContext2D, w: number, h: number, front: boolean): void {
  const horizontal = h > 1280.5;
  const space = horizontal ? (h - 1280) / 2 : (w - 1000) / 2;
  const pairs = front
    ? [
        ['Γ, x : A ⊢ x : A', '(ab)⁻¹ = b⁻¹a⁻¹'],
        ['A × B ≅ B × A', 'a(b + c) = ab + ac'],
        ['(A + B → C) ≅ (A → C) × (B → C)', '(ab)c = a(bc)']
      ]
    : [
        ['F(id A) = id (F A)', 'G / ker φ ≅ im φ'],
        ['F(g ∘ f) = F(g) ∘ F(f)', '|G| = [G : H] · |H|'],
        ['(h ∘ g) ∘ f = h ∘ (g ∘ f)', 'a · e = e · a = a']
      ];
  const count = Math.min(pairs.length, Math.floor(space / 88));
  ctx.save();
  ctx.globalAlpha = 0.68;
  ctx.font = 'italic 30px "Cambria Math", "STIX Two Math", Georgia, serif';
  for (let i = 0; i < count; i++) {
    for (const side of [-1, 1]) {
      const offset = (horizontal ? 555 : 410) + (space * (i + 1)) / (count + 1);
      ctx.save();
      if (!horizontal) ctx.rotate((-side * Math.PI) / 2);
      ctx.translate(0, horizontal ? side * offset : offset);
      engravedLine(ctx, pairs[i][side < 0 ? 0 : 1], horizontal ? 280 : 370);
      ctx.restore();
    }
  }
  ctx.restore();
}

// Knights of the Lambda Calculus. The smaller shield echoes the fixed point
// above it. Stop before another copy would be smaller than the pen stroke.
function lambdaKnights(ctx: CanvasRenderingContext2D): void {
  ctx.lineWidth = 3;
  for (const radius of [76, 82]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  const shield = new Path2D('M-54 -53 Q-26 -38 0 -54 Q26 -38 54 -53 V3 Q54 45 0 67 Q-54 45 -54 3 Z');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 16px Georgia, serif';
  const motto = '(Y F) = (F (Y F))';
  ctx.save();
  ctx.translate(0, -25);
  const factor = Math.min(1, 96 / ctx.measureText(motto).width);
  ctx.scale(factor, factor);
  ctx.fillText(motto, 0, 0);
  ctx.restore();
  ctx.font = 'bold 64px Georgia, serif';
  for (let depth = 0; depth < 3; depth++) {
    ctx.lineWidth = 4 + depth * 3;
    ctx.stroke(shield);
    ctx.fillText('λ', -22, 12);
    ctx.translate(19, 10);
    ctx.scale(0.39, 0.39);
  }
}

function engravedLine(ctx: CanvasRenderingContext2D, text: string, span: number): void {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = gold;
  const limit = 2 * span - 76;
  const width = ctx.measureText(text).width;
  const scale = Math.min(1, limit / width);
  ctx.save();
  ctx.scale(scale, scale);
  ctx.fillText(text, 0, 3);
  ctx.restore();
  const start = (width * scale) / 2 + 22;
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.scale(sign, 1);
    ctx.beginPath();
    ctx.moveTo(start, 0);
    ctx.lineTo(span, -1.5);
    ctx.lineTo(span, 1.5);
    ctx.fill();
    star(ctx, span, 0, 8);
    ctx.restore();
  }
}

// Keep the decorative face out of article snapshots and the mobile path.
let lettering: Promise<void> | undefined;
let grain: HTMLCanvasElement | undefined;
let stamp: HTMLCanvasElement | undefined;

// An inset leather doublure, mitered turn-ins and a flexible joint. Paint
// once in board coordinates so the tooling bends with the cover itself.
export function bindInside(ctx: CanvasRenderingContext2D, width: number, height: number, front: boolean): void {
  ctx.save();
  if (front) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  const scale = Math.min(width / 1000, height / 1280);
  const w = width / scale;
  const h = height / scale;
  ctx.scale(scale, scale);
  ctx.fillStyle = '#1e100f';
  ctx.fillRect(0, 0, w, h);
  const panel = ctx.createRadialGradient(w / 2 - 100, h / 2 - 180, 40, w / 2 - 30, h / 2, Math.hypot(w, h) / 2);
  panel.addColorStop(0, '#764032');
  panel.addColorStop(0.65, '#582922');
  panel.addColorStop(1, '#361619');
  ctx.fillStyle = panel;
  ctx.fillRect(70, 46, w - 116, h - 92);
  // A rounded shoulder enclosed by a hot crease and a fine inner filet.
  for (const [inset, weight, color] of [
    [0, 6, '#180b0c'],
    [5, 4, '#a35b3d'],
    [12, 9, '#76392a'],
    [21, 4, '#1d0909'],
    [24, 2, '#c27b52'],
    [48, 5, '#2b1010'],
    [52, 2, '#d4a36a'],
    [60, 2, '#a96944']
  ] as const) {
    ctx.lineWidth = weight;
    ctx.strokeStyle = color;
    ctx.strokeRect(70 + inset, 46 + inset, w - 116 - 2 * inset, h - 92 - 2 * inset);
  }
  saddleStitches(ctx, w / 2 - 94, h / 2 - 82);
  ctx.lineWidth = 2;
  for (const sign of [1, -1]) {
    ctx.save();
    if (sign < 0) {
      ctx.translate(0, h);
      ctx.scale(1, -1);
    }
    ctx.strokeStyle = '#160e0a';
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w - 46, 46);
    ctx.stroke();
    ctx.restore();
    for (const side of [1, -1]) {
      ctx.save();
      ctx.translate(side === 1 ? 122 : w - 98, sign === 1 ? 98 : h - 98);
      ctx.scale(side, sign);
      ctx.strokeStyle = '#d4a36a';
      ctx.fillStyle = '#391416';
      ctx.fill(new Path2D('M0 0 H172 Q113 9 84 54 Q74 74 54 84 Q9 113 0 172 Z'));
      ctx.stroke(new Path2D('M172 0 Q113 9 84 54 Q74 74 54 84 Q9 113 0 172'));
      ctx.fillStyle = '#e0b778';
      star(ctx, 38, 38, 19);
      for (let axis = 0; axis < 2; axis++) {
        ctx.fill(new Path2D('M57 30 Q80 6 115 12 Q91 26 57 30 M54 37 Q73 30 88 33 Q72 47 54 37'));
        ctx.stroke(new Path2D('M19 19 Q35 5 78 7'));
        ctx.transform(0, 1, 1, 0, 0, 0);
      }
      ctx.restore();
    }
  }
  const joint = ctx.createLinearGradient(0, 0, 68, 0);
  for (const [stop, shade] of [
    [0, '#1e100f'],
    [0.18, '#160b0a'],
    [0.46, '#261412'],
    [0.72, '#170c0b'],
    [1, '#1e100f']
  ] as const)
    joint.addColorStop(stop, shade);
  ctx.fillStyle = joint;
  ctx.fillRect(0, 0, 68, h);
  ctx.strokeStyle = '#dfb67c';
  ctx.setLineDash([9, 6]);
  ctx.beginPath();
  ctx.moveTo(52, 46);
  ctx.lineTo(52, h - 46);
  ctx.stroke();
  ctx.restore();

  const texture = leatherGrain(ctx);
  if (texture) {
    ctx.save();
    ctx.fillStyle = texture;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  const logo = document.querySelector<HTMLImageElement>('.VPNavBarTitle img.logo');
  if (!logo?.naturalWidth) return;
  const mark = leatherStamp(logo);
  if (!mark) return;
  const radius = Math.min(width, height) * 0.19;
  ctx.save();
  ctx.translate(width * (front ? 0.488 : 0.512), height / 2);
  ctx.drawImage(mark, -radius, -radius, radius * 2, radius * 2);
  ctx.restore();
}

export function printInscription(ctx: CanvasRenderingContext2D, width: number, height: number, dark: boolean, french: boolean, title?: string): void {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = dark ? '#f6f1e7' : '#251e19';
  const center = width / 2;
  const script = '"Great Vibes", Georgia, serif';
  const print = 'Georgia, "Times New Roman", serif';

  // Size the lines together so a longer translation keeps the same leading.
  function fit(lines: string[], family: string, limit: number, fraction: number): number {
    ctx.font = `100px ${family}`;
    const longest = Math.max(...lines.map((line) => ctx.measureText(line).width));
    const size = Math.min(height * limit, (100 * width * fraction) / longest);
    ctx.font = `${size}px ${family}`;
    return size;
  }

  if (title) {
    const size = fit([title], script, 0.12, 0.79);
    ctx.fillText(title, center, height * 0.43);
    ctx.font = `italic ${size * 0.4}px "Noto Sans", system-ui, sans-serif`;
    ctx.fillText('Игорь Казанова', center, height * 0.43 + size * 1.36);
    return;
  }

  const motto = 'Fueled by figatellu and Квас.';
  const lines = french
    ? ['À Napoléon Bonaparte : merci de m’avoir inspiré', 'la discipline nécessaire pour écrire ce livre.']
    : ['To Napoleon Bonaparte: thank you for inspiring in me', 'the discipline I needed to write this book.'];
  const size = fit([motto], script, 0.106, 0.78);
  const y = height * 0.42;
  ctx.fillText(motto, center, y);
  const small = fit(lines, print, 0.034, 0.76);
  const firstLine = y + size * 1.24;
  const leading = small * 1.44;
  lines.forEach((line, index) => ctx.fillText(line, center, firstLine + index * leading));
  drawFigatellu(ctx, center, firstLine + leading + small * 1.7, Math.min(width, height) * 0.125, dark);
}

export function loadLettering(url: string): Promise<void> {
  lettering ??= new FontFace('Great Vibes', `url("${url}")`)
    .load()
    .then((font) => {
      document.fonts.add(font);
    })
    .catch(() => {
      // The local serif fallback keeps the inscriptions readable offline.
      lettering = undefined;
    });
  return lettering;
}

// Four astronomical and alchemical instruments face four geometric seals.
function seal(
  ctx: CanvasRenderingContext2D,
  motif: 'compass' | 'square' | 'sphere' | 'flower' | 'spiral' | 'stone' | 'glass' | 'moon' | 'sun'
): void {
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = gold;
  ctx.fillStyle = gold;
  function ring(radius: number): void {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ring(61);
  ring(55);
  if (motif === 'sun') {
    ring(22);
    for (let i = 0; i < 16; i++) {
      ctx.rotate(Math.PI / 8);
      ctx.fill(new Path2D(i % 2 ? 'M-3 -26 L0 -49 L3 -26Z' : 'M-2 -26 Q4 -31 0 -39 L3 -26Z'));
    }
    star(ctx, 0, 0, 14);
  } else if (motif === 'moon') {
    ctx.fill(new Path2D('M11 -39 A40 40 0 1 0 32 25 A37 37 0 0 1 11 -39Z'));
    star(ctx, 18, -12, 14);
    star(ctx, 36, 4, 6);
  } else if (motif === 'stone') {
    ctx.stroke(new Path2D('M0 -49 L43 25 H-43 Z M-15 -6 H15 V24 H-15 Z'));
    ctx.translate(0, 9);
    ring(14);
  } else if (motif === 'sphere') {
    ctx.rotate(-0.45);
    ring(36);
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 36, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 49, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.stroke(new Path2D('M0 -48V48'));
    star(ctx, 0, 0, 11);
  } else if (motif === 'compass') {
    ring(25);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      const point = i % 2 ? 48 : 34;
      ctx.fill(new Path2D('M0 0 L-8 -8 L0 -' + point + 'Z'));
      ctx.stroke(new Path2D('M0 0 L8 -8 L0 -' + point + 'Z'));
    }
  } else if (motif === 'flower') {
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.arc(0, 21, 21, 0, Math.PI * 2);
      ctx.stroke();
    }
    ring(21);
  } else if (motif === 'square') {
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.beginPath();
      ctx.arc(-28, -28, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.scale(i < 2 ? 1 : -1, 1);
      ctx.stroke(new Path2D('M-18 -28H18 L8 -35 M18 -28 L8 -21'));
      ctx.restore();
    }
    star(ctx, 0, 0, 10);
  } else if (motif === 'glass') {
    ctx.lineWidth = 4;
    ctx.stroke(new Path2D('M-32 -38H32 M-32 38H32 M-25 -37 C-25 8 25 -8 25 37 H-25 C-25 -8 25 8 25 -37Z'));
    ctx.fill(new Path2D('M-16 -23 H16 Q14 -15 0 -7 Q-14 -15 -16 -23 M-19 32 Q0 12 19 32Z'));
    ctx.stroke(new Path2D('M0 3 V14'));
  } else {
    ctx.beginPath();
    for (let i = 0; i <= 180; i++) {
      const angle = (i * Math.PI) / 30;
      const radius = 3 * Math.exp(angle * 0.146);
      ctx.lineTo(radius * Math.cos(angle), radius * Math.sin(angle));
    }
    ctx.stroke();
    star(ctx, 0, 0, 6);
  }
}

function drawFigatellu(ctx: CanvasRenderingContext2D, x: number, top: number, width: number, dark: boolean): void {
  ctx.save();
  ctx.translate(x - width / 2, top);
  ctx.scale(width / 100, width / 100);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#000';
  if (dark) {
    // A shallow impression in dark paper catches light along the ink.
    ctx.shadowColor = 'rgba(255,244,215,0.48)';
    ctx.shadowBlur = width * 0.022;
    ctx.shadowOffsetY = width * 0.012;
  }
  ctx.lineWidth = 2.2;
  ctx.stroke(
    new Path2D(
      'M19 48 Q22 39 29 34 C37 26 41 25 48 19 Q60 10 69 8 C89 1 101 19 90 33 ' +
        'Q85 41 74 45 C63 51 56 51 48 54 Q38 58 26 57 ' +
        'C32 51 37 47 44 45 Q53 41 61 39 C70 35 87 28 81 21 ' +
        'Q77 16 65 23 C56 27 52 33 44 36 Q32 45 19 48Z'
    )
  );
  ctx.lineWidth = 1.4;
  ctx.stroke(
    new Path2D(
      // Twisted tips, butcher's twine and short creases across the casing.
      'M22 43 L24 47 M29 53 L31 57 M20 47 l-4 -1 2 4 2 -3 M26 56 l-4 1 3 3 1 -4 ' +
        'M18 49 C9 54 -4 66 5 69 Q10 72 24 59 ' +
        'M34 31 q4 0 6 5 M39 28 l3 2 M53 16 q4 0 6 5 M72 8 l2 5 M87 11 l-3 5 ' +
        'M91 31 q-3 -3 -7 -3 M77 43 l-3 -4 M58 50 q-4 -3 -4 -7 M51 52 l-2 -3 M39 55 l-2 -4'
    )
  );
  ctx.restore();
}

// A seamless patch of shallow pores. Paint in screen units before the board
// bends so a wide layout never stretches the grain.
function leatherGrain(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (!grain) {
    const tile = document.createElement('canvas');
    const size = 192;
    tile.width = tile.height = size;
    const brush = tile.getContext('2d');
    if (!brush) return null;
    let seed = 41;
    const random = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const pores = new Path2D();
    for (let i = 0; i < 2400; i++) {
      const x = random() * size;
      const y = random() * size;
      const span = 0.6 + random() * 3;
      const slope = random() * 3 - 1.5;
      for (const left of x < span ? [x, x + size] : x > size - span ? [x, x - size] : [x]) {
        for (const top of y < 3 ? [y, y + size] : y > size - 3 ? [y, y - size] : [y]) {
          pores.moveTo(left - span, top - slope);
          pores.quadraticCurveTo(left, top + 1.6, left + span, top + slope);
        }
      }
    }
    brush.strokeStyle = '#13040555';
    brush.stroke(pores);
    brush.translate(0, 1);
    brush.strokeStyle = '#ffc98d2b';
    brush.stroke(pores);
    grain = tile;
  }
  return ctx.createPattern(grain, 'repeat');
}

// Use the black strokes of the navbar mark as a die. The height difference
// across each stroke gives the two lips of the impression opposite lighting.
function leatherStamp(logo: HTMLImageElement): HTMLCanvasElement | undefined {
  if (stamp) return stamp;
  const canvas = document.createElement('canvas');
  const size = 512;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(logo, 6, 6, size - 12, size - 12);
  const pixels = ctx.getImageData(0, 0, size, size);
  const { data } = pixels;
  const depth = new Float32Array(size * size);
  for (let i = 0; i < depth.length; i++) depth[i] = (1 - data[i * 4] / 255) * (data[i * 4 + 3] / 255);
  const offset = size * 4 + 2;
  for (let i = offset; i < depth.length - offset; i++) {
    const light = depth[i - offset] - depth[i + offset];
    const highlight = light > 0;
    data[i * 4] = highlight ? 255 : 22;
    data[i * 4 + 1] = highlight ? 186 : 8;
    data[i * 4 + 2] = highlight ? 120 : 5;
    data[i * 4 + 3] = highlight ? light * 88 : depth[i] * 142 - light * 100;
  }
  ctx.putImageData(pixels, 0, 0);
  stamp = canvas;
  return stamp;
}

function saddleStitches(ctx: CanvasRenderingContext2D, xSpan: number, ySpan: number): void {
  ctx.save();
  ctx.translate(xSpan + 106, ySpan + 82);
  for (let edge = 0; edge < 4; edge++) {
    const thread = new Path2D();
    const horizontal = edge % 2 === 0;
    const span = horizontal ? xSpan : ySpan;
    const count = Math.round(span / 9);
    ctx.save();
    ctx.rotate((edge * Math.PI) / 2);
    ctx.translate(-span, horizontal ? -ySpan : -xSpan);
    for (let i = 0; i < count; i++) {
      const x = (2 * span * i) / count;
      thread.moveTo(x + 2, 1.5);
      thread.lineTo(x + 15, -1.5);
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#240e0b';
    ctx.lineWidth = 6;
    ctx.stroke(thread);
    ctx.strokeStyle = '#c28a58';
    ctx.lineWidth = 2.8;
    ctx.stroke(thread);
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
