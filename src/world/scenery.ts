import * as THREE from 'three';
import { CLIFF_HEIGHT } from '../config.ts';
import { type Place, placeAt } from '../flight/places.ts';
import { PALETTE, ball, bend, bendable, cone, hash, join, lerp, noise, paint, piece, rod, smooth, water } from './shapes.ts';

const CHUNK = 40;
const CHUNKS = 9;
/** Chunks kept behind the camera. */
const BEHIND = 2;
const ROWS = 16;
/** Ground points from one side to the other: close together near the canyon walls. */
const COLUMNS = [-90, -66, -48, -36, -28, -23, -20, -17.5, -15, -13, -10, -6, -2, 2, 6, 10, 13, 15, 17.5, 20, 23, 28, 36, 48, 66, 90];
const TREES = 48;
const CRYSTALS = 26;

/** Height of the land: a meadow up to the cliff edge (0), then the canyon. */
export function groundHeight(x: number, at: number): number {
  const side = Math.abs(x);
  const bumps = noise(x * 0.22 + 50, at * 0.22) - 0.5;
  const swell = noise(x * 0.06 + 9, at * 0.05);

  const meadow = CLIFF_HEIGHT + bumps * 0.25 * smooth(side, 2, 7) + smooth(side, 14, 40) * 6 * swell;

  const foot = 12.6 + 1.6 * noise(at * 0.07, Math.sign(x) * 7);
  const rim = CLIFF_HEIGHT + 13 * smooth(at, 0, 70) + 9 * swell;
  const floor = -1.1 + smooth(side, 5, 12) * 1.7 + bumps * 0.5;
  // Two steep steps with a ledge between them.
  const wall = 0.55 * smooth(side, foot, foot + 3.5) + 0.45 * smooth(side, foot + 5, foot + 9);
  const canyon = lerp(floor, rim, wall) + bumps * 2.4 * wall + smooth(side, 26, 90) * 10 * swell;

  return lerp(meadow, canyon, smooth(at, -0.6, 4.5));
}

interface Paints {
  /** Three bands of rock. */
  rock: THREE.Color[];
  floor: THREE.Color;
  /** Flat ground high up, between two shades. */
  top: THREE.Color[];
}

const paints = (rock: number[], floor: number, top: number[]): Paints => (
  { rock: rock.map((color) => new THREE.Color(color)), floor: new THREE.Color(floor), top: top.map((color) => new THREE.Color(color)) }
);

/** What the land is painted with in each place. */
const LAND: Record<Place, Paints> = {
  canyon: paints([PALETTE.rock, PALETTE.rockLight, PALETTE.rockDark], PALETTE.sand, [PALETTE.grass, PALETTE.grassDark]),
  forest: paints([0x6f7f4a, 0x8a8a58, 0x55663c], 0x7d9a4c, [0x5d9140, 0x3f7236]),
  cave: paints([0x5b4a7a, 0x6f5a93, 0x443660], 0x4c4468, [0x51436f, 0x3f345a]),
  mountain: paints([0x7f93ad, 0xa3b4c8, 0x64778f], 0xdde8f2, [0xffffff, 0xe3edf7]),
};

const RIVER: Record<Place, THREE.Color> = {
  canyon: new THREE.Color(PALETTE.river), forest: new THREE.Color(0x3b8f6c),
  cave: new THREE.Color(0x2c67b8), mountain: new THREE.Color(0x9fd2e4),
};

/** Metres over which the roof of the cave comes down at its mouths. */
const MOUTH = 12;
const ROOF_COLUMNS = [-34, -26, -19, -13, -8, -4, 0, 4, 8, 13, 19, 26, 34];
const ROOF_ROWS = 10;

const inCave = (at: number) => at >= 0 && placeAt(at).place === 'cave';

/** Height of the roof of the cave. Above him everywhere, with rock hanging down here and there. */
function roofHeight(x: number, at: number): number {
  const spike = Math.max(0, noise(x * 0.45 + 31, at * 0.33) - 0.6) * 7;
  const mouth = Math.min(1, ...[-MOUTH, MOUTH].map((way) => (inCave(at + way) ? 1 : 0)));
  return 22.5 + noise(x * 0.12, at * 0.09 + 77) * 3 - spike + (1 - mouth) * 55;
}

const treeShape = join(
  piece(rod(0.16, 0.26, 1.4, 5), PALETTE.bark, { at: [0, 0.5, 0] }),
  piece(cone(1.3, 2.2, 6), PALETTE.pine, { at: [0, 2, 0] }),
  piece(cone(1.05, 1.9, 6), 0x4b835a, { at: [0, 3.1, 0], turn: [0, 0.5, 0] }),
  piece(cone(0.7, 1.6, 6), 0x5b9466, { at: [0, 4.2, 0] }),
);

/** The same tree under a thick layer of snow. */
const snowTree = join(
  piece(rod(0.16, 0.26, 1.4, 5), PALETTE.bark, { at: [0, 0.5, 0] }),
  piece(cone(1.3, 1.1, 6), 0x47705f, { at: [0, 1.4, 0] }),
  piece(cone(1.25, 1.9, 6), 0xf4f9ff, { at: [0, 2.2, 0] }),
  piece(cone(1.02, 1.8, 6), 0xe6eff9, { at: [0, 3.2, 0], turn: [0, 0.5, 0] }),
  piece(cone(0.7, 1.6, 6), 0xffffff, { at: [0, 4.25, 0] }),
);

const crystal = join(
  piece(cone(0.34, 2.2, 5), 0xffffff, { at: [0, 1.1, 0] }),
  piece(cone(0.24, 1.3, 5), 0xd8d8d8, { at: [0.36, 0.6, 0.1], turn: [0, 0, -0.5] }),
  piece(cone(0.2, 1, 5), 0xc4c4c4, { at: [-0.32, 0.45, 0.1], turn: [0, 0, 0.55] }),
);
/** Crystals shine by themselves. */
const shine = bendable(new THREE.MeshBasicMaterial({ vertexColors: true }));
const SHINES = [0x58e6ff, 0xc77bff, 0xff7ad0, 0x7dffb8].map((color) => new THREE.Color(color));

/** One stretch of land. It is reshaped and moved to the front once it is behind the camera. */
class Chunk {
  readonly group = new THREE.Group();
  private readonly land: THREE.Mesh;
  private readonly trees = new THREE.InstancedMesh(treeShape, paint, TREES);
  private readonly snowTrees = new THREE.InstancedMesh(snowTree, paint, TREES);
  private readonly crystals = new THREE.InstancedMesh(crystal, shine, CRYSTALS);
  private readonly roof: THREE.Mesh;
  index = Number.NaN;

  constructor() {
    const corners = (COLUMNS.length - 1) * ROWS * 6;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners * 3), 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(corners * 3), 3));
    this.land = new THREE.Mesh(geometry, paint);
    this.land.receiveShadow = true;
    // The bend moves things after three.js decides what is in view, so always draw them.
    this.land.frustumCulled = false;
    for (const trees of [this.trees, this.snowTrees]) {
      trees.frustumCulled = false;
      trees.castShadow = true;
    }
    this.crystals.frustumCulled = false;

    const roof = new THREE.BufferGeometry();
    const points = (ROOF_COLUMNS.length - 1) * ROOF_ROWS * 6;
    for (const name of ['position', 'color']) roof.setAttribute(name, new THREE.BufferAttribute(new Float32Array(points * 3), 3));
    this.roof = new THREE.Mesh(roof, paint);
    this.roof.frustumCulled = false;
    this.group.add(this.land, this.trees, this.snowTrees, this.crystals, this.roof);
  }

  shape(index: number): void {
    this.index = index;
    const from = index * CHUNK;
    const step = CHUNK / ROWS;
    const heights = Array.from({ length: ROWS + 1 }, (_, row) => COLUMNS.map((x) => groundHeight(x, from + row * step)));

    const position = this.land.geometry.getAttribute('position') as THREE.BufferAttribute;
    const color = this.land.geometry.getAttribute('color') as THREE.BufferAttribute;
    let corner = 0;
    for (let row = 0; row < ROWS; row++) {
      for (let column = 0; column < COLUMNS.length - 1; column++) {
        const point = (r: number, c: number) => [COLUMNS[c], heights[r][c], -r * step] as const;
        const a = point(row, column);
        const b = point(row, column + 1);
        const c = point(row + 1, column);
        const d = point(row + 1, column + 1);
        const seed = hash(column, index * ROWS + row);
        for (const [i, triangle] of [[a, b, c], [b, d, c]].entries()) {
          const shade = this.colorOf(triangle, from + row * step, from, seed + i * 0.17);
          for (const [x, y, z] of triangle) {
            position.setXYZ(corner, x, y, z);
            color.setXYZ(corner, shade.r, shade.g, shade.b);
            corner++;
          }
        }
      }
    }
    position.needsUpdate = true;
    color.needsUpdate = true;
    this.land.geometry.computeVertexNormals();
    this.plantTrees(index, from);
    this.buildRoof(from);
    this.growCrystals(index, from);
  }

  private buildRoof(from: number): void {
    this.roof.visible = inCave(from) || inCave(from + CHUNK - 0.01);
    if (!this.roof.visible) return;
    const step = CHUNK / ROOF_ROWS;
    const position = this.roof.geometry.getAttribute('position') as THREE.BufferAttribute;
    const color = this.roof.geometry.getAttribute('color') as THREE.BufferAttribute;
    let corner = 0;
    for (let row = 0; row < ROOF_ROWS; row++) {
      const at = from + row * step;
      const covered = inCave(at) && inCave(at + step - 0.01);
      for (let column = 0; column < ROOF_COLUMNS.length - 1; column++) {
        const tone = LAND.cave.rock[Math.floor(hash(column, Math.round(at)) * 3)];
        for (const [r, c] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) {
          const x = ROOF_COLUMNS[column + c];
          // Rows outside the cave shrink to nothing.
          position.setXYZ(corner, covered ? x : 0, covered ? roofHeight(x, at + r * step) : 0, covered ? -(row + r) * step : 0);
          color.setXYZ(corner, tone.r * 0.8, tone.g * 0.8, tone.b * 0.8);
          corner++;
        }
      }
    }
    position.needsUpdate = true;
    color.needsUpdate = true;
    this.roof.geometry.computeVertexNormals();
  }

  private growCrystals(index: number, from: number): void {
    let count = 0;
    for (let i = 0; i < CRYSTALS; i++) {
      const along = hash(i, index * 5 + 2) * CHUNK;
      if (!inCave(from + along)) continue;
      const side = i % 2 ? 1 : -1;
      const size = 0.7 + hash(i, index * 5) * 1.1;
      const hangs = i % 3 === 0;
      const x = hangs ? (hash(i, index * 5 + 3) * 2 - 1) * 14 : side * (11.8 + hash(i, index * 5 + 4) * 4);
      const y = hangs ? roofHeight(x, from + along) + 0.3 : groundHeight(x, from + along) - 0.2;
      matrix.compose(spot.set(x, y, -along), turn.setFromAxisAngle(AHEAD, (hangs ? Math.PI : 0) + side * 0.25), size3.setScalar(size));
      this.crystals.setMatrixAt(count, matrix);
      this.crystals.setColorAt(count, SHINES[Math.floor(hash(i, index) * SHINES.length)]);
      count++;
    }
    this.crystals.count = count;
    this.crystals.visible = count > 0;
    this.crystals.instanceMatrix.needsUpdate = true;
    if (this.crystals.instanceColor) this.crystals.instanceColor.needsUpdate = true;
  }

  private readonly shade = new THREE.Color();

  private colorOf(triangle: (readonly [number, number, number])[], at: number, from: number, seed: number): THREE.Color {
    // Where two places meet, the patches of each are mixed.
    const { place, before, share } = placeAt(at);
    const { rock, floor, top } = LAND[(seed * 7.3) % 1 < share ? place : before];
    const ys = triangle.map((p) => p[1]);
    const xs = triangle.map((p) => p[0]);
    const width = Math.max(...xs) - Math.min(...xs);
    const drop = Math.max(...ys) - Math.min(...ys);
    const middle = (ys[0] + ys[1] + ys[2]) / 3;
    const steep = drop > Math.max(1.3, width * 0.55);

    if (steep) {
      // Bands of rock, like layers laid down over time.
      const band = Math.floor(middle / 2.6 + noise(from * 0.02, middle * 0.3) * 1.5) % 3;
      return this.shade.copy(rock[Math.abs(band)]).multiplyScalar(0.92 + (seed % 1) * 0.16);
    }
    if (middle < 2.4) return this.shade.copy(floor).multiplyScalar(0.92 + (seed % 1) * 0.12);
    return this.shade.lerpColors(top[0], top[1], seed % 1);
  }

  private plantTrees(index: number, from: number): void {
    const counts = [0, 0];
    for (let i = 0; i < TREES; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const along = hash(i, index * 3 + 1) * CHUNK;
      const { place, before, share } = placeAt(from + along);
      const here = hash(i, index + 90) < share ? place : before;
      // The forest is full of trees. No tree grows in the cave.
      if (here === 'cave' || (here !== 'forest' && i >= 20)) continue;
      const giant = here === 'forest' && i >= 20;
      const x = side * (giant ? 16 + hash(i, index * 3 + 2) * 5 : lerp(from < 0 ? 13 : 24, 62, hash(i, index * 3 + 2) ** 1.6));
      const size = giant ? 1.9 + hash(i, index * 3) * 0.9 : 0.8 + hash(i, index * 3) * 1.1;
      matrix.compose(
        spot.set(x, groundHeight(x, from + along) - 0.2 * size, -along),
        turn.setFromAxisAngle(UP, i * 1.7),
        size3.set(size, size * 1.15, size),
      );
      const which = here === 'mountain' ? 1 : 0;
      [this.trees, this.snowTrees][which].setMatrixAt(counts[which]++, matrix);
    }
    [this.trees, this.snowTrees].forEach((trees, i) => {
      trees.count = counts[i];
      trees.visible = counts[i] > 0;
      trees.instanceMatrix.needsUpdate = true;
    });
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const AHEAD = new THREE.Vector3(0, 0, 1);
const matrix = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const spot = new THREE.Vector3();
const size3 = new THREE.Vector3();

/** The land, river, sky and clouds. */
export class Scenery {
  readonly group = new THREE.Group();
  private readonly chunks = Array.from({ length: CHUNKS }, () => new Chunk());
  private readonly river: THREE.Mesh;
  private readonly clouds: THREE.Mesh[] = [];
  private readonly fluff = new THREE.MeshLambertMaterial({
    color: 0xffffff, emissive: 0xffe6c8, emissiveIntensity: 0.55, flatShading: true, fog: false,
  });
  private readonly sky: THREE.Mesh;

  /** The sky colours belong to the weather, which changes them. */
  constructor(skyTop: THREE.Color, skyLow: THREE.Color, haze: THREE.Color) {
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(420, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { top: { value: skyTop }, low: { value: skyLow }, haze: { value: haze } },
        vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `
          uniform vec3 top; uniform vec3 low; uniform vec3 haze; varying vec3 vAt;
          void main() {
            float h = normalize(vAt).y;
            vec3 color = mix(haze, low, smoothstep(-0.05, 0.08, h));
            color = mix(color, top, smoothstep(0.06, 0.62, h));
            gl_FragColor = vec4(color, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.sky.renderOrder = -1;
    this.sky.frustumCulled = false;

    const surface = new THREE.PlaneGeometry(30, 360, 12, 90).toNonIndexed();
    surface.rotateX(-Math.PI / 2);
    this.river = new THREE.Mesh(surface, water);
    this.river.position.set(0, -0.35, -160);
    this.river.frustumCulled = false;
    this.river.receiveShadow = true;

    for (let i = 0; i < 12; i++) {
      const puffs = Array.from({ length: 4 }, (_, k) =>
        piece(ball(4 + hash(i, k) * 4, 1), 0xffffff, { at: [k * 6 - 9, hash(k, i) * 2.5, hash(i + 5, k) * 4], size: [1.3, 0.55, 1] }),
      );
      const cloud = new THREE.Mesh(join(...puffs), this.fluff);
      const side = i % 2 === 0 ? -1 : 1;
      cloud.position.set(side * (30 + hash(i, 1) * 150), 62 + hash(i, 2) * 55, -120 - hash(i, 3) * 190);
      this.clouds.push(cloud);
    }

    this.group.add(this.sky, this.river, ...this.clouds, ...this.chunks.map((chunk) => chunk.group));
  }

  /** Darkens the clouds: 0 is a clear day, 1 a storm. */
  set gloom(gloom: number) {
    this.fluff.color.setScalar(1 - 0.62 * gloom);
    this.fluff.emissiveIntensity = 0.55 * (1 - gloom * 0.85);
  }

  /** In another world only the sky is left of it. */
  leave(camera: THREE.Camera): void {
    for (const part of this.group.children) part.visible = part === this.sky;
    this.sky.position.copy(camera.position);
  }

  /** Moves the land so that `at` metres from the cliff is right where the chicken is. */
  update(at: number, dt: number, camera: THREE.Camera): void {
    if (!this.river.visible) for (const part of this.group.children) part.visible = true;
    const first = Math.floor(at / CHUNK) - BEHIND;
    for (let i = first; i < first + CHUNKS; i++) {
      const chunk = this.chunks[((i % CHUNKS) + CHUNKS) % CHUNKS];
      if (chunk.index !== i) chunk.shape(i);
      chunk.group.position.z = at - i * CHUNK;
    }

    const { place, before, share } = placeAt(at);
    water.color.copy(RIVER[before]).lerp(RIVER[place], share);

    this.sky.position.copy(camera.position);
    this.ripple(at);
    for (const cloud of this.clouds) {
      cloud.position.x += dt * 0.8;
      if (cloud.position.x > 190) cloud.position.x = -190;
    }

    // Straight at the cliff, then slowly winding and always dipping away.
    const out = smooth(at, 0, 160);
    bend.value.set(Math.sin(at * 0.0042) * 0.0011 * out, -0.00055 * out);
  }

  private ripple(at: number): void {
    const position = this.river.geometry.getAttribute('position') as THREE.BufferAttribute;
    const z = this.river.position.z;
    for (let i = 0; i < position.count; i++) {
      const world = at - (position.getZ(i) + z);
      position.setY(i, Math.sin(world * 0.55 + position.getX(i) * 0.8) * 0.13 + Math.sin(world * 0.23 - position.getX(i)) * 0.12);
    }
    position.needsUpdate = true;
  }
}
