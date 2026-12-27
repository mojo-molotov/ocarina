import { PlaneGeometry } from 'three';

export const strips = 48;
export const rows = 16;
export type Pose = { turned: number; board: boolean; pull: number; grip: number };
export const smooth = (t: number): number => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

// Compress the gutter before the descending board reaches the paper.
// The inside face, the last sheet and the stack share the same crown.
export const pressure = (turn: number): number => smooth((turn - 0.42) / 0.3);

/* A row of inextensible strips runs from the hinge to the fore edge.
   A fingertip low on the sheet leads the motion. Above and below the
   grip, delayed rows produce a diagonal curl, without scaling the print. */
export function shape(geometry: PlaneGeometry, height: number, spread: number, pose: Pose, load = 0): void {
  const { position, color } = geometry.attributes;
  const { turned, board, pull, grip } = pose;
  const swing = Math.sin(Math.PI * turned);
  const closed = smooth((turned - 0.68) / 0.32);
  const compression = board ? pressure(turned) : load;
  for (let row = 0; row <= rows; row++) {
    const v = row / rows;
    const finger = Math.exp(-11 * (v - grip) ** 2);
    const lag = (0.5 - v) * 0.82 + (0.5 - finger) * 0.16;
    const clock = board ? turned : turned - swing * pull * lag * 0.049;
    // Round the start and landing without rushing through the vertical.
    // Spend more of the lid's arc on the visible side of the spine.
    // The same mapping slows the initial lift on the way back.
    const phase = Math.PI * sweep(board ? clock + 0.12 * Math.sin(Math.PI * clock) : clock, board ? 0.27 : 0.18);
    const lift = Math.sin(phase);
    let x = 0;
    let z = 0;
    for (let i = 0; i <= strips; i++) {
      const n = row * (strips + 1) + i;
      const s = i / strips;
      const gutter = spread * s * Math.exp(-7 * s);
      const y = height * (0.5 - v) + s * s * lift * (board ? 0.006 : 0.024) * pull;
      const support = board ? 0 : 1 - load;
      position.setXYZ(n, x, y, z + 0.58 * support * gutter);
      const light = 1 - spread * (0.49 * Math.exp(-24 * s) + 0.085 * s ** 6);
      // A broad satin highlight travels with the curl, even on a single turn.
      const ridge = (s + 0.16 * (v - 0.5) - 1.1 + 1.18 * clock) * 5;
      const sheen = board ? 0 : 0.18 * lift * Math.exp(-ridge * ridge);
      color.setXYZ(n, light + sheen, light * (1 - 0.056 * spread) + 0.84 * sheen, light * (1 - 0.17 * spread) + 0.55 * sheen);
      if (i === strips) break;
      const u = (i + 0.5) / strips;
      let angle = phase;
      if (board || load > 0) {
        // Keep the hinge straight across the cover. Let the board flex
        // gradually beyond it so its outer skin does not stretch at the fold.
        const arm = Math.max(0, 1 - u / 0.9);
        const moment = 0.3 - arm * arm;
        const force = (0.32 * Math.cos(phase) + 0.16 * pull) * (0.82 + 0.18 * finger);
        const lag = lift * force * moment * smooth(u / 0.24);
        // As the lid seats, the paper supports it, with a slight crown
        // from the sewn spine. Both surfaces meet without a permanent wave.
        const crown = 0.087 * (1 - 2 * u);
        angle = phase + (board ? lag : 0) - compression * crown;
      } else {
        // A broad arc distributes the bend over the whole sheet. The
        // fingertip lifts the corner first, then releases it into the arc.
        const bow = 0.63 * Math.cos(phase) * (2 * u - 1);
        const curl = 0.31 * Math.sin(1.45 * Math.PI * u - phase);
        const pinch = finger * pull * smooth((u - 0.48) / 0.52);
        angle += lift * (bow + curl + 0.14 * pinch);
        angle += 0.23 * pinch * Math.sin(Math.PI * Math.min(1, clock / 0.36));
      }
      angle = Math.max(0, Math.min(Math.PI + 0.31 * closed, angle));
      x += Math.cos(angle) / strips;
      z += Math.sin(angle) / strips;
    }
  }
  position.needsUpdate = true;
  color.needsUpdate = true;
  geometry.computeVertexNormals();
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
