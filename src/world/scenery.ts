import * as THREE from 'three';
import { CLIFF_HEIGHT } from '../config.ts';
import { PALETTE, ball, bend, cone, hash, join, lerp, noise, paint, piece, rod, smooth, water } from './shapes.ts';

const CHUNK = 40;
const CHUNKS = 9;
/** Chunks kept behind the camera. */
const BEHIND = 2;
const ROWS = 16;
/** Ground points from one side to the other: close together near the canyon walls. */
const COLUMNS = [-90, -66, -48, -36, -28, -23, -20, -17.5, -15, -13, -10, -6, -2, 2, 6, 10, 13, 15, 17.5, 20, 23, 28, 36, 48, 66, 90];
const TREES = 20;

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

const COLORS = Object.fromEntries(
  Object.entries(PALETTE).map(([name, value]) => [name, new THREE.Color(value)]),
) as Record<keyof typeof PALETTE, THREE.Color>;

const treeShape = join(
  piece(rod(0.16, 0.26, 1.4, 5), PALETTE.bark, { at: [0, 0.5, 0] }),
  piece(cone(1.3, 2.2, 6), PALETTE.pine, { at: [0, 2, 0] }),
  piece(cone(1.05, 1.9, 6), 0x4b835a, { at: [0, 3.1, 0], turn: [0, 0.5, 0] }),
  piece(cone(0.7, 1.6, 6), 0x5b9466, { at: [0, 4.2, 0] }),
);

/** One stretch of land. It is reshaped and moved to the front once it is behind the camera. */
class Chunk {
  readonly group = new THREE.Group();
  private readonly land: THREE.Mesh;
  private readonly trees = new THREE.InstancedMesh(treeShape, paint, TREES);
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
    this.trees.frustumCulled = false;
    this.trees.castShadow = true;
    this.group.add(this.land, this.trees);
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
          const shade = this.colorOf(triangle, from, seed + i * 0.17);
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
  }

  private readonly shade = new THREE.Color();

  private colorOf(triangle: (readonly [number, number, number])[], from: number, seed: number): THREE.Color {
    const ys = triangle.map((p) => p[1]);
    const xs = triangle.map((p) => p[0]);
    const width = Math.max(...xs) - Math.min(...xs);
    const drop = Math.max(...ys) - Math.min(...ys);
    const middle = (ys[0] + ys[1] + ys[2]) / 3;
    const steep = drop > Math.max(1.3, width * 0.55);

    if (steep) {
      // Bands of rock, like layers laid down over time.
      const band = Math.floor(middle / 2.6 + noise(from * 0.02, middle * 0.3) * 1.5) % 3;
      return this.shade.copy([COLORS.rock, COLORS.rockLight, COLORS.rockDark][Math.abs(band)]).multiplyScalar(0.92 + (seed % 1) * 0.16);
    }
    if (middle < 2.4) return this.shade.copy(COLORS.sand).multiplyScalar(0.92 + (seed % 1) * 0.12);
    return this.shade.lerpColors(COLORS.grass, COLORS.grassDark, seed % 1);
  }

  private plantTrees(index: number, from: number): void {
    const matrix = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < TREES; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const along = hash(i, index * 3 + 1) * CHUNK;
      const x = side * lerp(from < 0 ? 13 : 24, 62, hash(i, index * 3 + 2) ** 1.6);
      const size = 0.8 + hash(i, index * 3) * 1.1;
      matrix.compose(
        new THREE.Vector3(x, groundHeight(x, from + along) - 0.2, -along),
        turn.setFromAxisAngle(up, i * 1.7),
        new THREE.Vector3(size, size * 1.15, size),
      );
      this.trees.setMatrixAt(i, matrix);
    }
    this.trees.instanceMatrix.needsUpdate = true;
  }
}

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

  /** Moves the land so that `at` metres from the cliff is right where the chicken is. */
  update(at: number, dt: number, camera: THREE.Camera): void {
    const first = Math.floor(at / CHUNK) - BEHIND;
    for (let i = first; i < first + CHUNKS; i++) {
      const chunk = this.chunks[((i % CHUNKS) + CHUNKS) % CHUNKS];
      if (chunk.index !== i) chunk.shape(i);
      chunk.group.position.z = at - i * CHUNK;
    }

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
