/* Draws the turning pages with WebGL, in one canvas. A leaf is a sheet of paper
   clamped at the spine: it starts out flat there, bends further out, and its free
   edge leads. A cover is pressed in its middle: the ends lag and the middle
   turns over, so the back shows the logo while the cover stays in the frame.
   Pages flipped in a bunch stiffen. */

export type Scene = {
  textures: Map<string, WebGLTexture>;
  gl: WebGL2RenderingContext;
  scratch: HTMLCanvasElement;
  canvas: HTMLCanvasElement;
  shadeProgram: Program;
  leafProgram: Program;
  empty: WebGLTexture;
  colors: Colors;
  height: number;
  width: number;
  spine: number;
  scale: number;
};

export type SceneLeaf = {
  leading: boolean;
  turned: number;
  board: boolean;
  front: Side;
  back: Side;
};

/* The leaves that are lifted, first turned first, over a page lying flat. */
/* `stiffness` is how little the paper gives, from 0 (a page alone) to 1 (a board). */
export type SceneFrame = { leaves: SceneLeaf[]; stiffness: number; flat: Side };

/* `ink` is how strongly the page is printed, from 0 (bare paper) to 1. */
export type Side = { page: string; ink: number };

type Curve = { end: { angle: number; x: number; z: number }; points: Float32Array; fold: number };
type Program = { at: (name: string) => WebGLUniformLocation | null; program: WebGLProgram };
type Colors = { dark: boolean; paper: Color; text: Color };
type Color = [number, number, number];

const freeAngle = 172;
/* How far the middle of a cover leads under a press, in degrees past its ends. */
const coverBow = 108;
const baseAngle = 96;
const bendFrom = 0.5;
const bendOver = 0.55;
const eyeAt = 2.6;

/* The paper bends most halfway: a turn slows down there, and hurries at both ends. */
const linger = 0.5;

const pieces = 64;
const castPx = 220;
const spinePx = 130;
/* How far from the spine the hollow of a book flipped through reaches. */
const hollowPx = 300;
const contactPx = 60;
const boardPx = 42;
const backTint = 0.03;
const tints = {
  light: { spine: 0.13, bend: 0.17, cast: 0.15, desk: 0.34, edge: 0.14 },
  dark: { spine: 0.38, bend: 0.07, desk: 0.62, edge: 0.13, cast: 0.4 }
} as const;

/* A dark cover shows its bend by what shines on it. */
const coverShine = 0.16;
const boardEdge: Color = [0.227, 0.227, 0.239];
const black: Color = [0, 0, 0];
const white: Color = [1, 1, 1];

/* Each point of the curve is x, height, distance along the paper, and shade. */
const leafVertex = `#version 300 es
uniform vec4 points[${pieces + 1}];
uniform vec2 size;
uniform float eye;
out vec2 place;
out float shade;
void main() {
  vec4 point = points[gl_VertexID >> 1];
  float down = float(gl_VertexID & 1);
  place = vec2(point.z, down);
  shade = point.w;
  gl_Position = vec4(point.x / size.x * 2.0 - 1.0, 1.0 - down * 2.0, 0.0, 1.0 - point.y / eye);
}`;

/* A touch of noise, below what the eye sees, keeps the shades free of bands. */
const noise = `
float noise() { return (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; }`;

const leafFragment = `#version 300 es
precision highp float;
uniform sampler2D page;
uniform vec2 size;
uniform vec3 paper;
uniform vec3 text;
uniform vec3 shadeColor;
uniform vec3 edgeColor;
uniform float ink;
uniform float tint;
uniform float tone;
uniform float reversed;
uniform float edgeWidth;
uniform float edgeStrength;
in vec2 place;
in float shade;
out vec4 color;
${noise}
void main() {
  float across = mix(place.x, 1.0 - place.x, reversed);
  vec3 seen = mix(paper, texture(page, vec2(across, place.y)).rgb, ink);
  seen = mix(seen, text, tint);
  float dark = shade * tone;
  seen = mix(seen, shadeColor, dark);
  float toEdge = (1.0 - place.x) * size.x;
  float pixel = max(fwidth(toEdge), 0.001);
  float edge = clamp((edgeWidth - toEdge) / pixel + 0.5, 0.0, 1.0) * min(1.0, edgeWidth / pixel);
  seen = mix(seen, edgeColor, edge * edgeStrength);
  color = vec4(seen + noise() * step(0.0005, dark), 1.0);
}`;

const shadeVertex = `#version 300 es
uniform vec2 span;
out float along;
void main() {
  along = float(gl_VertexID >> 1);
  gl_Position = vec4(mix(span.x, span.y, along) * 2.0 - 1.0, 1.0 - float(gl_VertexID & 1) * 2.0, 0.0, 1.0);
}`;

const shadeFragment = `#version 300 es
precision highp float;
uniform float strength;
uniform float falloff;
in float along;
out vec4 color;
${noise}
void main() {
  color = vec4(0.0, 0.0, 0.0, clamp(pow(1.0 - along, falloff) * strength + noise(), 0.0, 1.0));
}`;

/* From the bottom up: the page lying flat, the leaves with the shadow each one casts
   on what is under it, then the backs of those that have curled over. */
export function drawScene(scene: Scene, { stiffness, leaves, flat }: SceneFrame): void {
  const { colors, canvas, width, spine, gl } = scene;
  const tint = colors.dark ? tints.dark : tints.light;
  const curves = leaves.map((leaf) => curveOf(width, spine, leaf.turned, leaf.board ? 1 : stiffness, leaf.board ? coverBow : 0));
  gl.viewport(0, 0, canvas.width, canvas.height);

  gl.disable(gl.CULL_FACE);
  drawLeaf(scene, curveOf(width, spine, 0, 0, 0), flat, { board: false, back: false });
  gl.enable(gl.CULL_FACE);

  for (let index = leaves.length - 1; index >= 0; index -= 1) {
    const leaf = leaves[index];
    const curve = curves[index];
    if (!leaf || !curve) continue;
    // The light comes from above: past the fold falls a shadow that widens and pales
    // as the page rises, over a tight dark one that is strongest near the ground.
    const rise = Math.sin(Math.PI * leaf.turned);
    const ground = rise * rise * (leaf.board ? tint.desk : tint.cast * (leaf.leading ? 1 : 0.3));
    drawShade(scene, curve.fold, castPx * (0.3 + rise), 2, ground * (1 - 0.35 * rise));
    drawShade(scene, curve.fold, contactPx * (0.4 + 0.6 * rise), 2, ground * (1 - 0.6 * rise));
    gl.cullFace(gl.BACK);
    drawLeaf(scene, curve, leaf.front, { board: leaf.board, back: false });
  }
  gl.cullFace(gl.FRONT);
  leaves.forEach((leaf, index) => {
    const curve = curves[index];
    if (!curve) return;
    drawLeaf(scene, curve, leaf.back, { board: leaf.board, back: true });
    if (leaf.board) drawBoardSide(scene, curve);
  });

  const open = Math.max(0, ...leaves.map((leaf) => Math.sin(Math.PI * leaf.turned)));
  drawShade(scene, spine, spinePx, 1.5, open * open * tint.spine);
  drawShade(scene, spine, hollowPx, 2, open * open * stiffness * tint.spine);
}

/* Puts a page on the graphics card. `paint` draws it on a canvas of the size of the
   scene; `scale` is how many pixels it gets for each pixel of the page. */
export function setPage(scene: Scene, page: string, scale: number, paint: (context: CanvasRenderingContext2D) => void): void {
  const { textures, scratch, colors, gl } = scene;
  scratch.width = Math.round(scene.width * scale);
  scratch.height = Math.round(scene.height * scale);
  const context = scratch.getContext('2d', { alpha: false });
  if (!context) return;
  context.fillStyle = `rgb(${colors.paper.map((part) => Math.round(part * 255)).join(' ')})`;
  context.fillRect(0, 0, scratch.width, scratch.height);
  context.setTransform(scratch.width / scene.width, 0, 0, scratch.height / scene.height, 0, 0);
  paint(context);

  const texture = textures.get(page) ?? gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scratch);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  // Seen at an angle, text shimmers unless smaller copies of it are at hand.
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const sharper = gl.getExtension('EXT_texture_filter_anisotropic');
  if (sharper) gl.texParameteri(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  gl.generateMipmap(gl.TEXTURE_2D);
  textures.set(page, texture);
}

/* Without WebGL, or with one that the processor would have to imitate, there is no
   scene, and pages change without turning. */
export function createScene(): undefined | Scene {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true, antialias: true, stencil: false, alpha: false, depth: false });
  if (!gl) return undefined;
  const leafProgram = compile(gl, leafVertex, leafFragment);
  const shadeProgram = compile(gl, shadeVertex, shadeFragment);
  const empty = gl.createTexture();
  if (!leafProgram || !shadeProgram) return undefined;

  gl.bindTexture(gl.TEXTURE_2D, empty);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.bindVertexArray(gl.createVertexArray());
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  return {
    colors: { paper: white, text: black, dark: false },
    scratch: document.createElement('canvas'),
    textures: new Map(),
    shadeProgram,
    leafProgram,
    height: 1,
    scale: 1,
    width: 1,
    spine: 0,
    canvas,
    empty,
    gl
  };
}

export function fitScene(scene: Scene, width: number, height: number, spine = 0): void {
  const { canvas } = scene;
  scene.scale = Math.min(2, window.devicePixelRatio);
  scene.width = width;
  scene.spine = spine;
  scene.height = height;
  canvas.width = Math.round((width + spine) * scene.scale);
  canvas.height = Math.round(height * scene.scale);
  canvas.style.width = `${width + spine}px`;
  canvas.style.height = `${height}px`;
  scene.colors = {
    dark: document.documentElement.classList.contains('dark'),
    text: readColor('--vp-c-text-1'),
    paper: readColor('--vp-c-bg')
  };
}

export function dropPages(scene: Scene, keep: (page: string) => boolean): void {
  for (const [page, texture] of scene.textures) {
    if (keep(page)) continue;
    scene.gl.deleteTexture(texture);
    scene.textures.delete(page);
  }
}

function drawLeaf(scene: Scene, curve: Curve, side: Side, { board, back }: { board: boolean; back: boolean }): void {
  const { leafProgram, textures, colors, height, width, spine, empty, gl } = scene;
  const { program, at } = leafProgram;
  const tint = colors.dark ? tints.dark : tints.light;
  const texture = textures.get(side.page);
  // The outside of the cover is a back when it opens, a front when it closes back.
  const outside = board && side.page === '#cover';
  gl.useProgram(program);
  gl.disable(gl.BLEND);
  gl.bindTexture(gl.TEXTURE_2D, texture ?? empty);
  gl.uniform4fv(at('points'), curve.points);
  gl.uniform2f(at('size'), width + spine, height);
  gl.uniform1f(at('eye'), width * eyeAt);
  gl.uniform3fv(at('paper'), colors.paper);
  gl.uniform3fv(at('text'), colors.text);
  gl.uniform3fv(at('shadeColor'), outside || colors.dark ? white : black);
  gl.uniform3fv(at('edgeColor'), colors.dark ? white : black);
  gl.uniform1f(at('ink'), texture ? side.ink : 0);
  gl.uniform1f(at('tint'), back && !outside ? backTint : 0);
  gl.uniform1f(at('tone'), outside ? coverShine : tint.bend);
  gl.uniform1f(at('reversed'), back ? 1 : 0);
  gl.uniform1f(at('edgeWidth'), 1);
  gl.uniform1f(at('edgeStrength'), board || curve.fold === spine + width ? 0 : tint.edge);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 2 * (pieces + 1));
}

/* Walks along the paper from the spine to the free edge. `fold` is how far from the
   spine the leaf reaches, as seen from above. */
function curveOf(width: number, spine: number, turned: number, stiffness: number, bow: number): Curve {
  const angleAt = (along: number): number => (turned === 0 ? 0 : bow > 0 ? coverBend(along, turned, bow) : bend(along, turned, stiffness));
  const points = new Float32Array(4 * (pieces + 1));
  const eye = width * eyeAt;
  const step = width / pieces;
  const middle = spine + width / 2;
  let x = spine;
  let z = 0;
  let fold = spine;
  for (let index = 0; index <= pieces; index += 1) {
    const along = index / pieces;
    points.set([x, z, along, turned === 0 ? 0 : 1 - Math.abs(Math.cos(angleAt(along)))], index * 4);
    fold = Math.max(fold, middle + ((x - middle) * eye) / (eye - z));
    const angle = angleAt((index + 0.5) / pieces);
    x += step * Math.cos(angle);
    z += step * Math.sin(angle);
  }
  const end = { z: points[4 * pieces + 1] ?? 0, x: points[4 * pieces] ?? 0, angle: angleAt(1) };
  return { fold: turned === 0 ? spine + width : fold, points, end };
}

/* The thickness of a cover: a face of its own, square to the board at its free
   edge. It shows when the cover stands, and not when it lies flat. Drawn with the
   leaf's program, all of it painted as an edge. */
function drawBoardSide(scene: Scene, { end }: Curve): void {
  const { leafProgram, width, spine, empty, gl } = scene;
  const { program, at } = leafProgram;
  const { angle, x, z } = end;
  // Turned away from the eye, the side is hidden by the board itself.
  if (Math.cos(angle) * (spine + width / 2 - x) + Math.sin(angle) * (width * eyeAt - z) <= 0) return;
  gl.useProgram(program);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.BLEND);
  gl.bindTexture(gl.TEXTURE_2D, empty);
  gl.uniform4fv(at('points'), [x, z, 0, 0, x + boardPx * Math.sin(angle), z - boardPx * Math.cos(angle), 0, 0]);
  gl.uniform3fv(at('edgeColor'), boardEdge);
  gl.uniform1f(at('edgeWidth'), 2 * (width + spine));
  gl.uniform1f(at('edgeStrength'), 1);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.enable(gl.CULL_FACE);
}

function compile(gl: WebGL2RenderingContext, vertex: string, fragment: string): undefined | Program {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment]
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return undefined;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return undefined;
  const known = new Map<string, WebGLUniformLocation | null>();
  return {
    at: (name) => {
      if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name));
      return known.get(name) ?? null;
    },
    program
  };
}

/* A cover pressed in its middle. The ends lag, the middle leads and turns over,
   so the back faces the reader while the cover is still in the frame. Past that
   hold the press lets go and the cover can close flat. */
function coverBend(along: number, progress: number, bow: number): number {
  const hold = 0.55;
  const shape = (ends: number, crest: number): number => ends + crest * Math.sin(Math.PI * along);
  let angle: number;
  if (progress <= hold) {
    const rise = progress / hold;
    angle = shape(32 * smooth(rise), bow * smooth(Math.min(1, rise / 0.8)));
  } else {
    const close = smooth((progress - hold) / (1 - hold));
    const from = shape(32, bow);
    angle = from + (freeAngle - from) * close;
  }
  return (Math.max(0, Math.min(freeAngle, angle)) * Math.PI) / 180;
}

function drawShade(scene: Scene, from: number, length: number, falloff: number, strength: number): void {
  if (strength <= 0) return;
  const { shadeProgram, width, spine, gl } = scene;
  const { program, at } = shadeProgram;
  gl.useProgram(program);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND);
  gl.uniform2f(at('span'), from / (width + spine), (from + length) / (width + spine));
  gl.uniform1f(at('strength'), strength);
  gl.uniform1f(at('falloff'), falloff);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.enable(gl.CULL_FACE);
}

/* The angle of the paper, in radians, `along` the page: 0 at the spine, 1 at the
   free edge. The edge leads, the bend runs down to the spine, the base follows. */
function bend(along: number, progress: number, stiffness: number): number {
  const turned = progress + (linger * Math.sin(2 * Math.PI * progress)) / (2 * Math.PI);
  const free = freeAngle * smooth(turned / 0.7);
  const base = baseAngle * smooth((turned - 0.4) / 0.6);
  const from = bendFrom * (1 - smooth(turned / 0.8));
  const paper = base + (free - base) * smooth((along - from) / bendOver);
  const board = freeAngle * smooth(turned);
  return ((paper + (board - paper) * stiffness) * Math.PI) / 180;
}

function readColor(name: string): Color {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return white;
  context.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name);
  context.fillRect(0, 0, 1, 1);
  const [red = 255, green = 255, blue = 255] = context.getImageData(0, 0, 1, 1).data;
  return [red / 255, green / 255, blue / 255];
}

function smooth(value: number): number {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}
