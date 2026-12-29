import { PlaneGeometry } from 'three';

export const strips = 48;
export const rows = 16;
export type Pose = { turned: number; board: boolean; pull: number; grip: number };
export const smooth = (t: number): number => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

// Dimensions in page widths for the 8-chapter book shown on the site:
// two thin bound boards enclosing 8 heavy leaves and their endpapers.
export const boardThickness = 0.011;
const paperThickness = 0.016;
export type Binding = ReturnType<typeof binding>;

/* A row of inextensible strips runs from the hinge to the fore edge.
   A fingertip low on the sheet leads the motion. Above and below the
   grip, delayed rows produce a diagonal curl, without scaling the print. */
export function shape(geometry: PlaneGeometry, height: number, spread: number, pose: Pose, binding: Binding): void {
  const { position, color } = geometry.attributes;
  const { turned, pull, grip } = pose;
  const swing = Math.sin(Math.PI * turned);
  const closed = smooth((turned - 0.68) / 0.32);
  const support = 1 - smooth((binding.phase / Math.PI - 0.45) / 0.32);
  for (let row = 0; row <= rows; row++) {
    const v = row / rows;
    const finger = Math.exp(-11 * (v - grip) ** 2);
    const lag = (0.5 - v) * 0.82 + (0.5 - finger) * 0.16;
    const clock = turned - swing * pull * lag * 0.049;
    const phase = Math.PI * sweep(clock, 0.18);
    const lift = Math.sin(phase);
    let x = 0;
    let z = 0;
    for (let i = 0; i <= strips; i++) {
      const n = row * (strips + 1) + i;
      const s = i / strips;
      const gutter = spread * s * Math.exp(-7 * s);
      const y = height * (0.5 - v) + s * s * lift * 0.024 * pull;
      position.setXYZ(n, x, y, z + 0.28 * support * gutter);
      const light = 1 - spread * (0.49 * Math.exp(-24 * s) + 0.085 * s ** 6);
      // A broad satin highlight travels with the curl, even on a single turn.
      const ridge = (s + 0.16 * (v - 0.5) - 1.1 + 1.18 * clock) * 5;
      const sheen = 0.18 * lift * Math.exp(-ridge * ridge);
      color.setXYZ(n, light + sheen, light * (1 - 0.056 * spread) + 0.84 * sheen, light * (1 - 0.17 * spread) + 0.55 * sheen);
      if (i === strips) break;
      const u = (i + 0.5) / strips;
      let angle = phase;
      // A broad arc distributes the bend over the whole sheet. The
      // fingertip lifts the corner first, then releases it into the arc.
      const bow = 0.63 * Math.cos(phase) * (2 * u - 1);
      const curl = 0.31 * Math.sin(1.45 * Math.PI * u - phase);
      const pinch = finger * pull * smooth((u - 0.48) / 0.52);
      angle += lift * (bow + curl + 0.14 * pinch);
      angle += 0.23 * pinch * Math.sin(Math.PI * Math.min(1, clock / 0.36));
      angle = Math.max(0, Math.min(Math.PI + 0.31 * closed, angle));
      x += Math.cos(angle) / strips;
      z += Math.sin(angle) / strips;
    }
  }
  position.needsUpdate = true;
  color.needsUpdate = true;
  geometry.computeVertexNormals();
}

// The pages are sewn along the centre of the spine (x = 0). When open
// flat the hollow back arches underneath so the two board joints sit
// close and symmetric around the gutter; as the upper cover closes,
// both joints converge cleanly to x = 0 while the outer spine rolls out.
export function binding(progress: number, spread: number, turn: number, reveal: number) {
  const phase = Math.PI * sweep(turn + 0.12 * Math.sin(Math.PI * turn), 0.27);
  const thickness = boardThickness * spread;
  const paper = paperThickness * spread;
  const share = reveal + (1 - reveal) * (0.04 + 0.92 * progress);
  const leftDepth = paper * share;
  const rightDepth = paper - leftDepth;
  const bottom = -leftDepth - thickness;
  const top = -rightDepth - thickness * Math.cos(phase);
  const halfGap = 0.006 * spread * (1 - smooth(phase / Math.PI));
  const left = -halfGap;
  const right = halfGap;
  const width = right + thickness * Math.sin(phase) - left;
  return { rightDepth, leftDepth, thickness, bottom, right, width, phase, left, top };
}

export function sheet(): PlaneGeometry {
  return new PlaneGeometry(1, 1, strips, rows);
}

// Constant angular velocity between matching acceleration and braking ramps.
function sweep(t: number, ramp: number): number {
  const tail = Math.min(t, 1 - t);
  const position = (tail < ramp ? (tail * tail) / (2 * ramp) : tail - ramp / 2) / (1 - ramp);
  return t < 0.5 ? position : 1 - position;
}
