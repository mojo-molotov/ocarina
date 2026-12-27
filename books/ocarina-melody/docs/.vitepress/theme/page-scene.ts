import {
  MirroredRepeatWrapping,
  MeshStandardMaterial,
  MeshPhongMaterial,
  PerspectiveCamera,
  DirectionalLight,
  BufferAttribute,
  Scene as World,
  SRGBColorSpace,
  RepeatWrapping,
  CanvasTexture,
  PlaneGeometry,
  WebGLRenderer,
  AmbientLight,
  PCFShadowMap,
  DoubleSide,
  FrontSide,
  BackSide,
  Vector3,
  Vector2,
  Color,
  Group,
  Box3,
  Mesh
} from 'three';

import type { Binding, Pose } from './book-motion.ts';

import { binding, strips, smooth, sheet, shape, rows } from './book-motion.ts';
import { leatherTile, boardSize } from './book-art.ts';
import { fittings, walnut } from './book-details.ts';

export type Scene = {
  desk: Mesh<PlaneGeometry, MeshStandardMaterial>;
  fittings: ReturnType<typeof fittings>;
  textures: Map<string, CanvasTexture>;
  canvas: HTMLCanvasElement;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  lamp: DirectionalLight;
  blank: CanvasTexture;
  fill: AmbientLight;
  spine: Surface;
  leaves: Leaf[];
  height: number;
  fold: Surface;
  width: number;
  scale: number;
  world: World;
  paper: Color;
  book: Group;
};
export type SceneFrame = {
  landing?: { elapsed: number; zoom: number; x: number; y: number };
  leaves: SceneLeaf[];
  flatBoard: boolean;
  mirrored: boolean;
  lowerCover: Side;
  progress: number;
  framing: number;
  spread: number;
  impact: number;
  resting: Side;
  lining: Side;
  hold: number;
  sway: number;
  flat: Side;
};
export type SceneLeaf = { front: Side; back: Side } & Pose;
export type Side = { page: string; ink: number };
type Leaf = { reverse: Surface; face: Surface; rim: Surface };
type Surface = Mesh<PlaneGeometry, MeshPhongMaterial>;
const bounds = new Box3();
const deskSize = 5;
const deskView = new Vector2();
const stride = strips + 1;
// Two paper stacks, then the lower and upper boards. Moving sheets follow.
const firstSheet = 4;
const spineRows = rows * 8;
const spineColumns = 12;
const bands = [9, 28, 55, 73, 100, 119];
const perimeter = [
  ...Array.from({ length: stride }, (_, i) => i),
  ...Array.from({ length: rows }, (_, i) => (i + 2) * stride - 1),
  ...Array.from({ length: strips }, (_, i) => (rows + 1) * stride - 2 - i)
];

export function drawScene(
  scene: Scene,
  { lowerCover, flatBoard, mirrored, progress, landing, resting, framing, lining, spread, leaves, impact, hold, sway, flat }: SceneFrame
): void {
  const { renderer, camera, world, book } = scene;
  const sign = mirrored ? -1 : 1;
  const last = leaves.at(-1);
  const cover = last?.board ? last : undefined;
  const h = scene.height / scene.width;
  const lift = Math.max(0, ...leaves.map((leaf) => Math.sin(Math.PI * leaf.turned)));
  const turn = cover?.turned ?? 0;
  const reveal = cover ? 1 : flatBoard ? smooth(2 * (last?.turned ?? 0)) : 0;
  const joint = binding(progress, spread, turn, reveal);
  const close = smooth((turn - 0.42) / 0.58);
  const drift = smooth(hold);
  // Change to a longer lens *before* the last sheet crosses the gutter.
  // The return takes a lower, wider arc while the paper settles.
  const retreat = smooth(framing / 0.56);
  const pan = smooth((framing - 0.09) / 0.89);
  const arc = Math.sin(Math.PI * pan);
  const reach = 0.5 - spread * (0.038 + 0.042 * lift);
  const focus = reach * (1 - pan) - 0.5 * pan;
  const distance = 4.65 + 12.35 * retreat;
  // Keep the paper just beyond the viewport while the last fractions of
  // a pixel of the binding collapse. The crop reaches zero on the flat frame.
  const span = 1 - spread * (0.078 + 0.016 * lift + 0.012 * impact);
  const orbit = close * (0.5 - drift);
  // Level the spread while both boards share the frame. Restore the
  // oblique view as the lid closes to reveal the rounded back.
  const roll = Math.min(1, h, 1 / h) * (1 - retreat * (1 - close));
  camera.position.set(sign * focus, h * spread * ((0.012 + impact * 0.014) * (1 - pan) + arc * (0.046 - 0.074 * drift)), distance);
  book.scale.x = sign;
  book.rotation.set(
    -spread * (0.095 * (1 - retreat) + 0.177 * close - 0.105 * orbit + impact * 0.018),
    sign * spread * ((0.052 - 0.065 * progress) * (1 - retreat) + 0.205 * close + 0.16 * orbit + arc * close * (0.1 - 0.17 * drift)),
    sign * spread * roll * (0.022 - 0.036 * progress - 0.091 * orbit + arc * (0.065 - 0.11 * drift) + impact * 0.016),
    'ZYX'
  );
  const motion = spread + lift * (1 - spread);
  // A change in the book's angle sweeps the light across the gilt fittings.
  scene.lamp.position.set(-1.6 + sign * (close * 0.54 + 1.12 * orbit + impact * 0.25), 2.1, 4.6);
  scene.fill.intensity = Math.PI * (1 - 0.54 * motion);
  scene.lamp.intensity = Math.PI * 0.66 * motion;

  for (const leaf of scene.leaves) leaf.face.visible = leaf.reverse.visible = leaf.rim.visible = false;
  const block = (left: boolean, side: Side): void => {
    const leaf = leafAt(scene, left ? 1 : 0);
    const { face, rim } = leaf;
    face.visible = !left || leaves[0]?.turned !== 1;
    face.material.side = left ? BackSide : FrontSide;
    face.material.shadowSide = DoubleSide;
    // At lift-off and landing give the moving print priority, while keeping
    // the stationary paper stacks strictly in front of the boards and spine.
    face.material.polygonOffset = true;
    face.material.polygonOffsetFactor = 1;
    face.material.polygonOffsetUnits = 2;
    rim.material.polygonOffset = true;
    rim.material.polygonOffsetFactor = 1;
    rim.material.polygonOffsetUnits = 4;
    shape(face.geometry, h, spread, { turned: left ? 1 : 0, board: false, grip: 0.72, pull: 0 }, joint);
    print(scene, face, side, left !== mirrored);
    rim.visible = spread > 0;
    if (rim.visible) {
      const dark = scene.paper.r < 0.1;
      const cut = new Color(dark ? 0x2c292e : 0xb9a687).lerp(new Color(dark ? 0x232026 : 0xa59274), smooth(spread) * (1 - drift * (1 - pan)));
      paperEdge(leaf, left ? joint.leftDepth : joint.rightDepth, cut);
    }
  };

  if (spread > 0) block(true, resting);
  if (!cover && !flatBoard) block(false, flat);
  leaves.forEach((state, i) => {
    if (state.board) return;
    const { reverse, face } = leafAt(scene, firstSheet + i);
    face.visible = reverse.visible = true;
    shape(face.geometry, h, spread, state, joint);
    for (const key of ['color', 'position', 'normal']) {
      const attribute = reverse.geometry.attributes[key];
      attribute.array.set(face.geometry.attributes[key].array);
      attribute.needsUpdate = true;
    }
    print(scene, face, state.front, mirrored);
    print(scene, reverse, state.back, !mirrored);
  });

  scene.spine.visible = scene.fold.visible = spread > 0;
  const upper = scene.leaves[3];
  if (spread > 0) {
    const lower = scene.leaves[2];
    const { square } = boardSize(1, h, spread);
    placeBoard(lower, joint, h, square, true);
    placeBoard(upper, joint, h, square, false);
    print(scene, lower.reverse, lowerCover, mirrored, true);
    const blank = { page: '', ink: 0 };
    print(scene, lower.face, lining, mirrored, true);
    print(scene, upper.face, cover?.front ?? (flatBoard ? flat : lining), mirrored, true);
    print(scene, upper.reverse, cover?.back ?? blank, !mirrored, true);
    upper.reverse.material.userData.foil.value = drift;
    bindSpine(scene.spine, scene.fold, joint, h, square, spread);
  }
  const width = retreat > 0 ? frameCover(scene, span, retreat, pan, close, turn) : span;
  // A page fills the reading area. During the retreat the whole cover
  // must fit inside it. Adjust the lens, never the shape of the binding.
  const viewportHeight = 1 / camera.aspect;
  const reading = Math.min(h, viewportHeight);
  const framed = Math.max(h, viewportHeight);
  const viewHeight = reading + (framed - reading) * retreat;
  camera.fov = (360 / Math.PI) * Math.atan((width * viewHeight) / (2 * distance));
  camera.zoom = 1;
  if (landing && !leaves.length && !framing) {
    // Cubic Bézier from the displaced crop to the reading pose. Lead
    // horizontally, then settle vertically with the scroll and lens.
    const t = landing.elapsed;
    const u = 1 - t;
    const weight = smooth((1 - spread) / 0.26);
    const y = weight * u * u * (1 + 2 * t);
    const x = weight * u * u * (1 + 1.1 * t);
    const margin = (1 - 1 / landing.zoom) * y;
    camera.zoom = 1 / (1 - margin);
    camera.position.x += landing.x * x * reading * camera.aspect;
    camera.position.y -= landing.y * y * reading;
  }
  scene.fittings(cover ? upper.reverse.geometry : undefined, h, spread, joint.leftDepth, sway);
  fitLighting(scene);
  camera.far = Math.max(24, distance - scene.desk.position.z + 1);
  camera.updateProjectionMatrix();
  // The lens stays parallel to the desk. Include the pan on both axes
  // and a little overscan so the perimeter stays outside the last pixel.
  const { desk } = scene;
  camera.getViewSize(camera.position.z - desk.position.z, deskView);
  const x = Math.max(1, ((deskView.x + 2 * Math.abs(camera.position.x)) * 1.01) / deskSize);
  const y = Math.max(1, ((deskView.y + 2 * Math.abs(camera.position.y)) * 1.01) / deskSize);
  desk.scale.set(x, y, 1);
  // Keep the grain anchored to the origin as the plane grows.
  desk.material.map!.repeat.set(x, y);
  renderer.render(world, camera);
}

export function createScene(): undefined | Scene {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true, antialias: true });
  if (!context) return undefined;
  const renderer = new WebGLRenderer({ antialias: true, context, canvas });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const book = new Group();
  const world = new World();
  const camera = new PerspectiveCamera(35, 1, 1, 24);
  const fill = new AmbientLight(0xffffff, Math.PI);
  const lamp = new DirectionalLight(0xfff1db, 2);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.normalBias = 0.005;
  lamp.shadow.bias = -0.0004;
  lamp.shadow.radius = 3;
  const map = walnut();
  map.wrapS = map.wrapT = MirroredRepeatWrapping;
  map.center.set(0.5, 0.5);
  const desk = new Mesh(new PlaneGeometry(deskSize, deskSize), new MeshStandardMaterial({ roughness: 0.56, map }));
  desk.position.z = -0.47;
  desk.receiveShadow = true;
  world.add(book, fill, lamp, desk);
  const fallback = document.createElement('canvas');
  fallback.width = fallback.height = 1;
  // Two extra columns wrap the joints. The inner hinge closes the spine
  // back and joins the boards underneath the pages.
  const spine = mesh(
    new PlaneGeometry(1, 1, spineColumns + 2, spineRows),
    new MeshPhongMaterial({
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 14,
      polygonOffset: true,
      vertexColors: true,
      specular: 0x493423,
      side: DoubleSide,
      shininess: 24
    })
  );
  const grain = new CanvasTexture(leatherTile());
  grain.wrapS = grain.wrapT = RepeatWrapping;
  grain.repeat.set(0.35, 5);
  grain.colorSpace = SRGBColorSpace;
  const fold = mesh(
    new PlaneGeometry(1, 1, 8, 1),
    new MeshPhongMaterial({
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 14,
      polygonOffset: true,
      vertexColors: true,
      specular: 0x140d0a,
      side: DoubleSide,
      shininess: 18,
      map: grain
    })
  );
  fold.castShadow = false;
  book.add(spine, fold);
  const scene: Scene = {
    blank: new CanvasTexture(fallback),
    fittings: fittings(book),
    textures: new Map(),
    paper: new Color(),
    leaves: [],
    height: 1,
    renderer,
    width: 1,
    scale: 1,
    camera,
    canvas,
    spine,
    world,
    fold,
    book,
    desk,
    lamp,
    fill
  };
  for (let i = 0; i < firstSheet; i++) leafAt(scene, i);
  return scene;
}

export function setPage(scene: Scene, key: string, scale: number, paint: (context: CanvasRenderingContext2D) => void): void {
  const density = Math.min(scale, scene.renderer.capabilities.maxTextureSize / Math.max(scene.width, scene.height));
  const width = Math.round(scene.width * density);
  const height = Math.round(scene.height * density);
  const previous = scene.textures.get(key);
  // WebGL texture storage has immutable dimensions. Updating a smaller
  // canvas in place leaves the old print around the new subimage.
  const reuse = previous && previous.image.width === width && previous.image.height === height;
  const texture = reuse ? previous : new CanvasTexture(document.createElement('canvas'));
  const canvas = texture.image as HTMLCanvasElement;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Page canvas unavailable');
  ctx.fillStyle = scene.paper.getStyle();
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(canvas.width / scene.width, canvas.height / scene.height);
  paint(ctx);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = Math.min(8, scene.renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate = true;
  scene.renderer.initTexture(texture);
  if (previous && !reuse) dropPages(scene, (page) => page !== key);
  scene.textures.set(key, texture);
}

export function dropPages(scene: Scene, keep: (key: string) => boolean): void {
  for (const [key, texture] of scene.textures) {
    if (keep(key)) continue;
    for (const { reverse, face } of scene.leaves) {
      if (face.material.map === texture) face.material.map = scene.blank;
      if (reverse.material.map === texture) reverse.material.map = scene.blank;
    }
    texture.dispose();
    scene.textures.delete(key);
  }
}

// Project a point on the moving fore edge after rendering.
export function sheetEdge(scene: Scene, index: number, fraction: number) {
  const mesh = scene.leaves[firstSheet + index].face;
  const vertex = Math.round(rows * fraction) * stride + strips;
  const point = new Vector3().fromBufferAttribute(mesh.geometry.attributes.position, vertex);
  point.applyMatrix4(mesh.matrixWorld).project(scene.camera);
  return { x: (1 + point.x) / 2, y: (1 - point.y) / 2 };
}

export function fitScene(scene: Scene, width: number, height: number): void {
  scene.width = width;
  scene.height = height;
  resizeViewport(scene, width, height);
}

// The leather rolls with the chord between the boards. The inner hinge
// closes the spine of the text block beneath the gutter and links it
// cleanly to each board without poking between the facing pages.
function bindSpine(spine: Surface, fold: Surface, joint: Binding, height: number, square: number, spread: number): void {
  const { bottom, right, width, left, top } = joint;
  const depth = top - bottom;
  const span = Math.hypot(width, depth);
  const { position, color } = spine.geometry.attributes;
  const leather = new Color(0x301b26);
  const gilt = new Color(0xe0b56c);
  for (let row = 0; row <= spineRows; row++) {
    const y = (height + 2 * square) * (0.5 - row / spineRows);
    let distance = Infinity;
    for (const band of bands) distance = Math.min(distance, Math.abs(row - band));
    const tone = distance === 2 ? gilt : leather;
    const relief = distance < 2 ? 0.0015 * (2 - distance) : 0;
    const start = row * (spineColumns + 3);
    const end = start + spineColumns + 2;
    position.setXYZ(start, left, y, -joint.leftDepth);
    position.setXYZ(end, right, y, -joint.rightDepth);
    color.setXYZ(start, leather.r, leather.g, leather.b);
    color.setXYZ(end, leather.r, leather.g, leather.b);
    for (let i = 0; i <= spineColumns; i++) {
      const t = i / spineColumns;
      const bow = (Math.sin(Math.PI * t) * (0.009 + relief) * spread) / span;
      const n = start + 1 + i;
      position.setXYZ(n, left + width * t + bow * depth, y, bottom + depth * t - bow * width);
      color.setXYZ(n, tone.r, tone.g, tone.b);
    }
  }
  position.needsUpdate = color.needsUpdate = true;
  spine.geometry.computeVertexNormals();

  const lining = fold.geometry.attributes;
  const edge = new Color(0x1e100f);
  const crease = new Color(0x100807);
  const tone = new Color();
  const hollow = 0.003 * spread * Math.min(1, (right - left) / 0.008);
  for (let row = 0; row < 2; row++) {
    const base = row * 9;
    const y = (height + 2 * square) * (0.5 - row);
    for (let col = 0; col <= 8; col++) {
      const u = col / 8;
      const blend = smooth(u);
      const dip = Math.sin(Math.PI * u) ** 2;
      const x = left + (right - left) * u;
      const z = -joint.leftDepth * (1 - blend) - joint.rightDepth * blend - hollow * dip;
      tone.copy(edge).lerp(crease, dip);
      lining.position.setXYZ(base + col, x, y, z);
      lining.color.setXYZ(base + col, tone.r, tone.g, tone.b);
    }
  }
  lining.position.needsUpdate = lining.color.needsUpdate = true;
  fold.geometry.computeVertexNormals();
}

// Both boards use a rigid local frame. Only the leather and the endpapers
// between them can flex. The square projects past the three cut edges.
function placeBoard({ reverse, face, rim }: Leaf, joint: Binding, h: number, square: number, lower: boolean): void {
  const x = lower ? joint.left : joint.right;
  const z = lower ? -joint.leftDepth : -joint.rightDepth;
  const c = lower ? -1 : Math.cos(joint.phase);
  const s = lower ? 0 : Math.sin(joint.phase);
  const dx = joint.thickness * s;
  const dz = lower ? -joint.thickness : -joint.thickness * c;
  const inside = face.geometry.attributes.position;
  const outside = reverse.geometry.attributes.position;
  face.visible = reverse.visible = rim.visible = true;
  face.material.side = lower ? BackSide : FrontSide;
  reverse.material.side = lower ? FrontSide : BackSide;
  // Keep board interiors and rims strictly behind the paper stacks even
  // when spread approaches zero at the start and end of a turn.
  face.material.polygonOffset = rim.material.polygonOffset = true;
  face.material.polygonOffsetFactor = rim.material.polygonOffsetFactor = 1;
  face.material.polygonOffsetUnits = rim.material.polygonOffsetUnits = 10;
  for (let row = 0; row <= rows; row++) {
    const y = (h + 2 * square) * (0.5 - row / rows);
    for (let i = 0; i <= strips; i++) {
      const u = ((1 + square) * i) / strips;
      const n = row * stride + i;
      inside.setXYZ(n, x + c * u, y, z + s * u);
      outside.setXYZ(n, x + c * u + dx, y, z + s * u + dz);
    }
  }
  const { position: wall, color } = rim.geometry.attributes;
  const leather = new Color(0x301b20);
  const brass = new Color(0xc08b43);
  for (let r = 0; r <= 24; r++) {
    const t = r / 24;
    for (let i = 0; i < perimeter.length; i++) {
      const n = perimeter[i];
      const j = r * perimeter.length + i;
      const corner = Math.min(Math.abs(i - strips), Math.abs(i - strips - rows)) < 3;
      const tone = corner || r === 22 ? brass : leather;
      color.setXYZ(j, tone.r, tone.g, tone.b);
      wall.setXYZ(j, inside.getX(n) + dx * t, inside.getY(n), inside.getZ(n) + dz * t);
    }
  }
  inside.needsUpdate = outside.needsUpdate = wall.needsUpdate = color.needsUpdate = true;
  face.geometry.computeVertexNormals();
  reverse.geometry.computeVertexNormals();
  rim.geometry.computeVertexNormals();
}

function fitLighting({ book, desk, lamp }: Scene): void {
  // The sheets deform in place. Cached bounds and pooled, hidden leaves
  // describe earlier frames, sometimes at a different browser zoom.
  book.updateMatrixWorld();
  bounds.makeEmpty();
  for (const part of book.children) if (part.visible) bounds.expandByObject(part, true);
  desk.position.z = Math.min(-0.47, bounds.min.z - 0.02);

  // A directional light can move back along its axis without changing
  // illumination. Keep even the highest corner in front of its near plane.
  const light = lamp.shadow.camera;
  const radius = Math.hypot(Math.max(-bounds.min.x, bounds.max.x), Math.max(-bounds.min.y, bounds.max.y), Math.max(-bounds.min.z, bounds.max.z));
  lamp.position.setLength(Math.max(lamp.position.length(), radius + 1));
  light.position.copy(lamp.position);
  light.lookAt(lamp.target.position);
  light.updateMatrixWorld();
  // Include the furthest receiver along each ray, then leave room for PCF.
  const depth = ((bounds.max.z - desk.position.z) * lamp.position.length()) / lamp.position.z;
  bounds.applyMatrix4(light.matrixWorldInverse).expandByScalar(0.05);
  light.left = Math.min(-1.55, bounds.min.x);
  light.right = Math.max(1.55, bounds.max.x);
  light.bottom = Math.min(-1.55, bounds.min.y);
  light.top = Math.max(1.55, bounds.max.y);
  light.near = 0.5;
  light.far = Math.max(9, depth - bounds.min.z);
  light.updateProjectionMatrix();
}

function surface(geometry: PlaneGeometry, back = false): Surface {
  const material = new MeshPhongMaterial({ side: back ? BackSide : FrontSide, vertexColors: true, specular: 0x000000 });
  // Keep the theme's paper colour when a passing article is only faintly inked.
  const ink = { value: 1 };
  const paper = { value: new Color() };
  const foil = { value: -1 };
  material.userData = { paper, foil, ink };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.foil = foil;
    shader.uniforms.ink = ink;
    shader.uniforms.paper = paper;
    shader.fragmentShader =
      'uniform float ink; uniform float foil; uniform vec3 paper;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        #include <map_fragment>
        diffuseColor.rgb = mix(paper, diffuseColor.rgb, ink);
        if (foil >= 0.0) {
          // The gold print is warm. Leave the monochrome illustration alone.
          float metal = smoothstep(0.06, 0.32, diffuseColor.r - diffuseColor.b);
          float angle = vMapUv.x + 0.38 * vMapUv.y;
          float d = abs(angle - mix(-0.3, 1.68, foil));
          float gloss = 0.42 * (1.0 - smoothstep(0.0, 0.29, d))
                      + 0.56 * (1.0 - smoothstep(0.0, 0.065, d));
          diffuseColor.rgb += vec3(1.0, 0.82, 0.48) * metal * gloss;
        }
      `
      );
  };
  return mesh(geometry, material);
}

/* Anchor the shot to the text block. A moving silhouette is an unreliable
   zoom target: the edge nearest the lens changes throughout the swing. */
function frameCover({ camera, height, width, book }: Scene, span: number, retreat: number, pan: number, close: number, turn: number): number {
  book.updateMatrix();
  const centre = new Vector3(-0.5, 0, 0).applyMatrix4(book.matrix);
  camera.position.x += (centre.x - camera.position.x) * pan;
  // Lead the upper corner slightly as it sweeps across the binding.
  const clearance = Math.sin(Math.PI * turn);
  camera.position.y += (centre.y + 0.024 * clearance - 0.008 * close) * pan;
  // Ease closer after the board has covered the page. Leave clearance
  // for the turn-ins and the lower board, including on landscape screens.
  const allowance = 0.048 * Math.max(0, width / height - 1);
  const frame = 1.208 + allowance - 0.016 * close;
  return span + (frame - span) * retreat;
}

function print(scene: Scene, mesh: Surface, side: Side, flip: boolean, leather = false): void {
  const { material } = mesh;
  const texture = scene.textures.get(side.page);
  material.map = texture ?? scene.blank;
  if (texture) {
    texture.repeat.x = flip ? -1 : 1;
    texture.offset.x = flip ? 1 : 0;
  }
  material.userData.foil.value = -1;
  material.userData.ink.value = texture ? side.ink : 0;
  if (leather && !texture) material.userData.paper.value.setHex(0x1e100f);
  else material.userData.paper.value.copy(scene.paper);
  material.specular.setHex(leather ? 0x140d0a : 0);
  material.shininess = leather ? 18 : 4;
  if (!leather && scene.paper.r < 0.1) material.specular.setHex(0x191623);
}

// The top sheet curves near the sewing. The bottom of each pile lies
// flush against its own board, all the way to the fore edge.
function paperEdge({ face, rim }: Leaf, depth: number, dye: Color): void {
  const { position } = face.geometry.attributes;
  const { position: wall, color } = rim.geometry.attributes;
  for (let r = 0; r <= 24; r++) {
    const t = r / 24;
    const light = 0.76 + 0.21 * Math.cos(r * 2.7);
    for (let i = 0; i < perimeter.length; i++) {
      const n = perimeter[i];
      const j = r * perimeter.length + i;
      color.setXYZ(j, dye.r * light, dye.g * light, dye.b * light);
      wall.setXYZ(j, position.getX(n), position.getY(n), position.getZ(n) * (1 - t) - depth * t);
    }
  }
  wall.needsUpdate = color.needsUpdate = true;
  rim.geometry.computeVertexNormals();
}

function leafAt(scene: Scene, index: number): Leaf {
  const known = scene.leaves[index];
  if (known) return known;
  const face = surface(sheet());
  const reverse = surface(sheet(), true);
  const rim = mesh(
    new PlaneGeometry(1, 1, perimeter.length - 1, 24),
    new MeshPhongMaterial({ vertexColors: true, specular: 0x111111, side: DoubleSide })
  );
  face.visible = reverse.visible = rim.visible = false;
  scene.book.add(face, reverse);
  if (index < firstSheet) scene.book.add(rim);
  const leaf = { reverse, face, rim };
  scene.leaves[index] = leaf;
  return leaf;
}

function resizeViewport(scene: Scene, width: number, height: number): void {
  scene.scale = Math.min(2, window.devicePixelRatio);
  scene.camera.aspect = width / height;
  if (scene.renderer.getPixelRatio() !== scene.scale) scene.renderer.setPixelRatio(scene.scale);
  scene.renderer.setSize(width, height);
  const style = getComputedStyle(document.documentElement);
  scene.paper.setStyle(style.getPropertyValue('--vp-c-bg').trim());
}

function mesh(geometry: PlaneGeometry, material: MeshPhongMaterial): Surface {
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(geometry.attributes.position.count * 3).fill(1), 3));
  const result = new Mesh(geometry, material);
  result.castShadow = true;
  result.receiveShadow = true;
  result.frustumCulled = false;
  return result;
}
