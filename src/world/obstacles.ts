import * as THREE from 'three';
import { type Look, type Obstacle, slideAt } from '../flight/course.ts';
import { type Place, placeAt } from '../flight/places.ts';
import { PALETTE, ball, box, cone, hash, join, paint, piece, rod } from './shapes.ts';

/** More than can ever be in sight at once. */
const MAX_BARS = 90;
const MAX_LEAVES = 260;

/** How long it takes for pushed things to be gone. */
export const PUSH_SECONDS = 0.9;

/** A rough column, one unit thick and one unit long. */
function rockShape(): THREE.BufferGeometry {
  const shape = new THREE.CylinderGeometry(0.95, 1.05, 1, 8, 7);
  const position = shape.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const angle = Math.round((Math.atan2(position.getZ(i), position.getX(i)) / Math.PI) * 4 + 8) % 8;
    const level = Math.round(position.getY(i) * 7 + 3.5);
    const dent = 0.72 + hash(angle, level + 9) * 0.32;
    position.setX(i, position.getX(i) * dent + (hash(level, 3) - 0.5) * 0.22);
    position.setZ(i, position.getZ(i) * dent);
    // Uneven layers, but keep both ends where they are.
    if (level > 0 && level < 7) position.setY(i, position.getY(i) + (hash(angle, level + 40) - 0.5) * 0.09);
  }
  const geometry = piece(shape, PALETTE.rock);
  // Layers of rock, matching the canyon walls.
  const color = geometry.getAttribute('color');
  const at = geometry.getAttribute('position');
  const tones = [PALETTE.rock, PALETTE.rockLight, PALETTE.rockDark].map((tone) => new THREE.Color(tone));
  for (let i = 0; i < color.count; i += 3) {
    const layer = Math.floor(((at.getY(i) + at.getY(i + 1) + at.getY(i + 2)) / 3 + 0.5) * 7);
    const tone = tones[Math.floor(hash(layer, i % 6) * 1.7 + layer) % 3];
    for (let k = 0; k < 3; k++) color.setXYZ(i + k, tone.r, tone.g, tone.b);
  }
  return geometry;
}

type Solid = Exclude<Look, 'bolt' | 'ray' | 'geyser' | 'lava' | 'wheel'>;
/** Lightning, rays, water and lava are drawn in hazards.ts, and wheels in beings.ts. */
const isSolid = (look: Look): look is Solid => look in SHAPES;

const tint = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b);
/** Rock, wood and leaves take on the colours of the place. More than 1 makes them lighter. */
const TINTS: Record<Place, { rock: THREE.Color; wood: THREE.Color; leaves: THREE.Color }> = {
  canyon: { rock: tint(1, 1, 1), wood: tint(1, 1, 1), leaves: tint(1, 1, 1) },
  forest: { rock: tint(0.62, 1.25, 0.7), wood: tint(0.85, 1.05, 0.8), leaves: tint(1.3, 1.15, 0.7) },
  cave: { rock: tint(0.62, 0.95, 3.4), wood: tint(0.9, 0.9, 1.7), leaves: tint(6, 0.7, 5) },
  mountain: { rock: tint(0.95, 2, 5), wood: tint(1.5, 1.9, 2.6), leaves: tint(15, 5, 10) },
};

const SHAPES: Record<Solid, () => THREE.BufferGeometry> = {
  rock: rockShape,
  log: () => join(
    piece(rod(1, 1, 1, 9), PALETTE.bark),
    ...[-0.32, -0.1, 0.13, 0.34].map((y) => piece(rod(1.05, 1.05, 0.012, 9), PALETTE.woodDark, { at: [0, y, 0] })),
  ),
  branch: () => piece(rod(0.55, 1, 1, 7), PALETTE.bark),
  fang: () => join(
    piece(rod(1, 1.25, 1, 7), 0x57282c), ...[-0.3, 0.02, 0.3].map((y, i) => piece(rod(1.06 - y * 0.2, 1.1 - y * 0.2, 0.012, 7), i % 2 ? 0xff7a22 : 0xc2401c, { at: [0, y, 0] })),
  ),
  // Marble, with grooves and a band of gold at both ends.
  column: () => join(
    piece(rod(0.9, 0.9, 1, 12), 0xf0e8da),
    ...Array.from({ length: 8 }, (_, i) => piece(box(0.3, 1, 0.3), 0xffffff, { at: [Math.cos(i * Math.PI / 4) * 0.84, 0, Math.sin(i * Math.PI / 4) * 0.84], turn: [0, -i * Math.PI / 4, 0] })),
    ...[-0.485, 0.485].map((y) => piece(rod(1.08, 1.08, 0.03, 12), 0xf2b632, { at: [0, y, 0] })),
  ),
  piston: () => join(
    piece(rod(0.62, 0.62, 1, 10), 0xcfd8e0), ...[-0.2, 0.05].map((y) => piece(rod(0.7, 0.7, 0.02, 10), PALETTE.brass, { at: [0, y, 0] })),
    piece(rod(1, 1, 0.5, 10), 0x7c4a2c, { at: [0, -0.25, 0] }),
  ),
};
/** What is at the end of a tooth or a piston, one unit big and pointing up. */
const TIPS = {
  fang: () => join(piece(cone(1, 1.5, 7), 0x6b3032, { at: [0, 0.55, 0] }), piece(cone(0.45, 0.8, 6), 0xf0dcb8, { at: [0, 0.95, 0] })),
  piston: () => join(
    piece(rod(1.05, 1.05, 0.75, 14), 0x8f9aa6, { at: [0, 0.5, 0] }),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => piece(box(0.44, 0.34, 0.1), i % 2 ? 0x241c1a : 0xffc629, { at: [Math.sin(i * Math.PI / 4) * 1, 0.5, Math.cos(i * Math.PI / 4) * 1], turn: [0, i * Math.PI / 4, 0] })),
    piece(rod(0.8, 1, 0.14, 14), 0xdfe6ec, { at: [0, 0.92, 0] }),
  ),
};

/** Draws the obstacles that are in sight. */
export class Obstacles {
  readonly group = new THREE.Group();
  private readonly meshes: Record<Solid, THREE.InstancedMesh>;
  private readonly leaves: THREE.InstancedMesh;
  private readonly tips: Record<keyof typeof TIPS, THREE.InstancedMesh>;

  constructor() {
    const make = (shape: THREE.BufferGeometry, count: number) => {
      const mesh = new THREE.InstancedMesh(shape, paint, count);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
      return mesh;
    };
    this.meshes = {
      rock: make(SHAPES.rock(), MAX_BARS),
      log: make(SHAPES.log(), MAX_BARS),
      branch: make(SHAPES.branch(), MAX_BARS),
      fang: make(SHAPES.fang(), MAX_BARS),
      column: make(SHAPES.column(), MAX_BARS),
      piston: make(SHAPES.piston(), MAX_BARS),
    };
    this.tips = { fang: make(TIPS.fang(), MAX_BARS), piston: make(TIPS.piston(), MAX_BARS) };
    this.leaves = make(
      join(piece(ball(1, 1), PALETTE.pine, { size: [1, 0.8, 1] }), piece(ball(0.7, 1), 0x5b9466, { at: [0.35, 0.45, 0.2] })),
      MAX_LEAVES,
    );
  }

  update(obstacles: readonly Obstacle[], at: number): void {
    const all = [...Object.values(this.meshes), ...Object.values(this.tips), this.leaves];
    for (const mesh of all) mesh.count = 0;

    for (const obstacle of obstacles) {
      const { path, pushed = 0 } = obstacle;
      if (pushed > PUSH_SECONDS) continue;
      const z = at - obstacle.at;
      const slid = slideAt(obstacle, -z);
      const tints = TINTS[placeAt(obstacle.at).place];
      // Pushed bars fly off, away from the middle: trunks up or down, the rest sideways.
      const flung = obstacle.sliced ? 0 : 45 * (pushed / PUSH_SECONDS) ** 1.5;
      obstacle.bars.forEach((bar, n) => {
        if (!isSolid(bar.look)) return;
        const tone = obstacle.realm ? PLAIN : bar.look === 'rock' ? tints.rock : tints.wood;
        const jaws = bar.look === 'fang' || bar.look === 'piston';
        const dx = bar.bx - bar.ax;
        const dy = bar.by - bar.ay;
        const length = Math.hypot(dx, dy);
        const shiftX = slid.x + (bar.look === 'log' || jaws ? 0 : flung * Math.sign((bar.look === 'branch' ? bar.ax : bar.ax + bar.bx - path.x * 2) || 1));
        const shiftY = slid.y + (bar.look === 'log' || jaws ? flung * Math.sign((bar.ay + bar.by) / 2 - path.y) : 0);
        if (obstacle.sliced) {
          // Cut in the middle: both halves tip over and fall, away from each other.
          for (const half of [-1, 1]) {
            const fall = 34 * pushed ** 2;
            position.set(
              (bar.ax + bar.bx) / 2 + (dx * half) / 4 + slid.x + (half * dx / length + (dx === 0 ? half : 0)) * pushed * 5,
              (bar.ay + bar.by) / 2 + (dy * half) / 4 + slid.y + (half > 0 ? 5 : 1) * pushed - fall, z,
            );
            turn.setFromUnitVectors(UP, direction.set(dx / length, dy / length, 0));
            turn.premultiply(spin.setFromAxisAngle(FORWARD, half * pushed * 1.1));
            this.place(this.meshes[bar.look], turn, size.set(bar.r, length / 2, bar.r), tone);
          }
          return;
        }
        position.set((bar.ax + bar.bx) / 2 + shiftX, (bar.ay + bar.by) / 2 + shiftY, z);
        turn.setFromUnitVectors(UP, direction.set(dx / length, dy / length, 0));
        spin.setFromAxisAngle(UP, hash(n, Math.round(obstacle.at)) * 6);
        this.place(this.meshes[bar.look], turn.multiply(spin), size.set(bar.r, length, bar.r), tone);
        if (bar.look === 'fang' || bar.look === 'piston') {
          position.set(bar.bx + shiftX, bar.by + shiftY, z);
          this.place(this.tips[bar.look], turn, size.setScalar(bar.r), tone);
        }

        if (bar.look !== 'branch') return;
        // Leaves near the wall end only: the bare tip is the part to watch.
        for (let i = 0; i < 4; i++) {
          const along = 0.12 + i * 0.17;
          const bush = bar.r * (2.3 - i * 0.32);
          position.set(bar.ax + dx * along + shiftX, bar.ay + dy * along + bar.r * 0.4, z);
          this.place(this.leaves, turn.setFromAxisAngle(UP, i * 2 + n), size.setScalar(bush), tints.leaves);
        }
      });
    }
    for (const mesh of all) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private place(mesh: THREE.InstancedMesh, rotation: THREE.Quaternion, scale: THREE.Vector3, tone: THREE.Color): void {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    mesh.setMatrixAt(mesh.count, matrix.compose(position, rotation, scale));
    mesh.setColorAt(mesh.count, tone);
    mesh.count += 1;
  }
}

const PLAIN = new THREE.Color(0xffffff);
const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(0, 0, 1);
const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const direction = new THREE.Vector3();
const size = new THREE.Vector3();
const turn = new THREE.Quaternion();
const spin = new THREE.Quaternion();
