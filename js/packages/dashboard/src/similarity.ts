/**
 * Lightweight, zero-dependency image similarity for PNG screenshots.
 * A fingerprint is a 16×16 grayscale miniature (256 bytes), then the SHA-256 of every pixel (32 bytes):
 * the miniature says how much two images look alike, the digest whether they are the same.
 * Non-PNG or non-8-bit images return `null` and fall back to exact SHA-256 path comparison.
 */

import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';

const paeth = (a: number, b: number, c: number): number => {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
};

/** Returns the 288-byte fingerprint of standard 8-bit RGB/RGBA PNGs, or `null` otherwise. */
export function pngFingerprint(bytes: Buffer): Uint8Array | null {
  if (bytes.length < 33 || bytes.readUInt32BE(0) !== 0x89504e47) return null;
  try {
    let width = 0;
    let height = 0;
    let colorType = 0;
    const chunks: Buffer[] = [];
    let offset = 8;
    while (offset + 8 <= bytes.length) {
      const length = bytes.readUInt32BE(offset);
      const type = bytes.toString('ascii', offset + 4, offset + 8);
      if (offset + 12 + length > bytes.length) return null;
      const data = bytes.subarray(offset + 8, offset + 8 + length);
      if (type === 'IHDR') {
        if (length < 13) return null;
        width = data.readUInt32BE(0);
        height = data.readUInt32BE(4);
        const bitDepth = data[8];
        colorType = data[9] ?? 0;
        const interlace = data[12];
        if (
          width === 0 ||
          height === 0 ||
          bitDepth !== 8 ||
          (colorType !== 2 && colorType !== 6) ||
          interlace !== 0
        ) {
          return null;
        }
      } else if (type === 'IDAT') {
        chunks.push(data);
      } else if (type === 'IEND') {
        break;
      }
      offset += 12 + length;
    }
    if (width === 0 || height === 0 || chunks.length === 0) return null;

    const bpp = colorType === 6 ? 4 : 3;
    const stride = width * bpp;
    const raw = inflateSync(Buffer.concat(chunks));
    if (raw.length < height * (stride + 1)) return null;

    const pixels = Buffer.allocUnsafe(height * stride);
    for (let y = 0; y < height; y += 1) {
      const filter = raw[y * (stride + 1)];
      const src = y * (stride + 1) + 1;
      const dst = y * stride;
      for (let x = 0; x < stride; x += 1) {
        const v = raw[src + x] ?? 0;
        const a = x >= bpp ? (pixels[dst + x - bpp] ?? 0) : 0;
        const b = y > 0 ? (pixels[dst - stride + x] ?? 0) : 0;
        const c = x >= bpp && y > 0 ? (pixels[dst - stride + x - bpp] ?? 0) : 0;
        const pred =
          filter === 1
            ? a
            : filter === 2
              ? b
              : filter === 3
                ? (a + b) >> 1
                : filter === 4
                  ? paeth(a, b, c)
                  : 0;
        pixels[dst + x] = (v + pred) & 255;
      }
    }

    const fp = new Uint8Array(288);
    const size = `${String(width)}x${String(height)}x${String(bpp)}:`;
    fp.set(createHash('sha256').update(size).update(pixels).digest(), 256);
    for (let gy = 0; gy < 16; gy += 1) {
      for (let gx = 0; gx < 16; gx += 1) {
        let sum = 0;
        for (let sy = 0; sy < 4; sy += 1) {
          const y = Math.min(height - 1, Math.floor(((gy + (sy + 0.5) / 4) * height) / 16));
          for (let sx = 0; sx < 4; sx += 1) {
            const x = Math.min(width - 1, Math.floor(((gx + (sx + 0.5) / 4) * width) / 16));
            const i = y * stride + x * bpp;
            sum +=
              0.299 * (pixels[i] ?? 0) +
              0.587 * (pixels[i + 1] ?? 0) +
              0.114 * (pixels[i + 2] ?? 0);
          }
        }
        fp[gy * 16 + gx] = Math.round(sum / 16);
      }
    }
    return fp;
  } catch {
    return null;
  }
}

/** Similarity in percent. 100 is a promise, every pixel is the same: anything else stops at 99. */
export function fingerprintSimilarity(a: Uint8Array, b: Uint8Array): number {
  if (Buffer.compare(a.subarray(256), b.subarray(256)) === 0) return 100;
  let diff = 0;
  for (let i = 0; i < 256; i += 1) {
    diff += Math.abs((a[i] ?? 0) - (b[i] ?? 0));
  }
  return Math.min(99, Math.round((1 - diff / (256 * 255)) * 100));
}
