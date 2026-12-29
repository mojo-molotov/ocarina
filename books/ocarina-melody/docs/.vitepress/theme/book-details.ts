import type { Group } from 'three';

import {
  MeshPhongMaterial,
  BufferAttribute,
  SphereGeometry,
  SRGBColorSpace,
  PlaneGeometry,
  CanvasTexture,
  DoubleSide,
  Vector3,
  Color,
  Mesh
} from 'three';

import { strips, rows } from './book-motion.ts';
import { boardSize } from './book-art.ts';

export function fittings(book: Group) {
  const cap = new SphereGeometry(0.0085, 16, 10);
  const brass = new MeshPhongMaterial({ specular: 0xffe6a3, color: 0xb77832, shininess: 22 });
  const studs = Array.from({ length: 4 }, () => new Mesh(cap, brass));
  const fabric = new PlaneGeometry(1, 1, 6, 16);
  const silk = new MeshPhongMaterial({ vertexColors: true, specular: 0x5a2527, side: DoubleSide, shininess: 12 });
  const ribbon = new Mesh(fabric, silk);
  const dye = new Color(0x9d1835);
  const thread = new Color(0xf6be61);
  const color = new BufferAttribute(new Float32Array(fabric.attributes.position.count * 3), 3);
  for (let i = 0; i < color.count; i++) {
    const c = i % 7 === 1 || i % 7 === 5 ? thread : dye;
    color.setXYZ(i, c.r, c.g, c.b);
  }
  fabric.setAttribute('color', color);
  ribbon.frustumCulled = false;
  ribbon.castShadow = true;
  book.add(...studs, ribbon);
  const point = new Vector3();
  return (cover: PlaneGeometry | undefined, h: number, spread: number, depth: number, sway: number): void => {
    // Each boss follows the normal of its own corner of the cover.
    studs.forEach((stud, index) => {
      stud.visible = !!cover;
      if (!cover) return;
      // Interpolate at the centre of the printed corner star.
      const { height, width } = boardSize(1, h, spread);
      const unit = Math.min(width / 1000, height / 1280);
      const u = strips * (index % 2 ? 1 - (51 * unit) / width : (51 * unit) / width);
      const v = rows * (index < 2 ? (51 * unit) / height : 1 - (51 * unit) / height);
      stud.scale.setScalar(unit * 1000);
      stud.position.set(0, 0, 0);
      for (const row of [Math.floor(v), Math.ceil(v)])
        for (const col of [Math.floor(u), Math.ceil(u)]) {
          const weight = (1 - Math.abs(row - v)) * (1 - Math.abs(col - u));
          point.fromBufferAttribute(cover.attributes.position, row * (strips + 1) + col);
          stud.position.addScaledVector(point, weight);
        }
    });
    ribbon.visible = spread > 0;
    if (!ribbon.visible) return;
    const { position } = fabric.attributes;
    for (let i = 0; i < position.count; i++) {
      const t = Math.floor(i / 7) / 16;
      const u = (i % 7) / 6 - 0.5;
      const notch = 0.065 * (1 - 2 * Math.abs(u)) * t ** 12;
      // A tug travels down the silk. The sewn end stays fixed.
      const bend = Math.sin(t * Math.PI * 0.75) * sway;
      const twist = 0.35 * Math.sin(5 * t) + 1.6 * bend;
      const x = -0.14 - 0.09 * t + 0.058 * u * Math.cos(twist) + 0.19 * bend;
      const y = -h / 2 + 0.045 - spread * (0.24 * t - notch);
      const z = -depth * 0.5 - 0.024 * t * t + t * (0.008 * Math.sin(6 * t + 6 * bend) + 0.058 * u * Math.sin(twist));
      position.setXYZ(i, x, y, z);
    }
    position.needsUpdate = true;
    fabric.computeVertexNormals();
  };
}

/* Lamplight on waxed walnut. The shadow is cast by the
   actual meshes, so the edge stays attached as the camera moves. */
export function walnut(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const pool = ctx.createRadialGradient(480, 472, 15, 508, 502, 460);
  pool.addColorStop(0, '#98633b');
  pool.addColorStop(0.5, '#674027');
  pool.addColorStop(1, '#321d12');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, 1024, 1024);
  // Long bands run with the grain. Vary their spacing around two knots.
  for (let y = -24; y < 1050; y += 1.6) {
    ctx.beginPath();
    const knot = (x: number, cx: number, cy: number) => {
      const d = (y - cy) / 38;
      return 36 * d * Math.exp(-(((x - cx) / 115) ** 2 + d * d));
    };
    for (let x = 0; x <= 1024; x += 4) {
      const flow = 6 * Math.sin(x / 120 + y / 75) + 1.8 * Math.sin(x / 52 + y / 13);
      ctx.lineTo(x, y + flow + knot(x, 405, 414) + knot(x, 665, 617) + Math.sin(x * 13 + y) * 0.45);
    }
    ctx.strokeStyle = Math.sin(y / 5) > 0 ? '#ffd28c15' : '#26110233';
    ctx.stroke();
  }
  ctx.strokeStyle = '#e7a76212';
  for (let i = -1024; i < 2048; i += 5) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 1024, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - 1024, 1024);
    ctx.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
