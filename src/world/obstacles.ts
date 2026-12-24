import * as THREE from 'three';
import { type Look, type Obstacle, slideAt } from '../flight/course.ts';
import { type Place, placeAt } from '../flight/places.ts';
import { PALETTE, ball, hash, join, paint, piece, rod } from './shapes.ts';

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

type Solid = Exclude<Look, 'bolt' | 'ray' | 'geyser'>;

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
};

/** Draws the obstacles that are in sight. */
export class Obstacles {
  readonly group = new THREE.Group();
  private readonly meshes: Record<Solid, THREE.InstancedMesh>;
  private readonly leaves: THREE.InstancedMesh;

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
    };
    this.leaves = make(
      join(piece(ball(1, 1), PALETTE.pine, { size: [1, 0.8, 1] }), piece(ball(0.7, 1), 0x5b9466, { at: [0.35, 0.45, 0.2] })),
      MAX_LEAVES,
    );
  }

  update(obstacles: readonly Obstacle[], at: number): void {
    for (const mesh of [...Object.values(this.meshes), this.leaves]) mesh.count = 0;

    for (const obstacle of obstacles) {
      const { path, pushed = 0 } = obstacle;
      if (pushed > PUSH_SECONDS) continue;
      const z = at - obstacle.at;
      const slid = slideAt(obstacle, -z);
      const tints = TINTS[placeAt(obstacle.at).place];
      // Pushed bars fly off, away from the middle: trunks up or down, the rest sideways.
      const flung = obstacle.sliced ? 0 : 45 * (pushed / PUSH_SECONDS) ** 1.5;
      obstacle.bars.forEach((bar, n) => {
        // Lightning, rays and water are drawn in hazards.ts.
        if (bar.look === 'bolt' || bar.look === 'ray' || bar.look === 'geyser') return;
        const dx = bar.bx - bar.ax;
        const dy = bar.by - bar.ay;
        const length = Math.hypot(dx, dy);
        const shiftX = slid.x + (bar.look === 'log' ? 0 : flung * Math.sign((bar.look === 'branch' ? bar.ax : bar.ax + bar.bx - path.x * 2) || 1));
        const shiftY = slid.y + (bar.look === 'log' ? flung * Math.sign((bar.ay + bar.by) / 2 - path.y) : 0);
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
            this.place(this.meshes[bar.look], turn, size.set(bar.r, length / 2, bar.r), bar.look === 'rock' ? tints.rock : tints.wood);
          }
          return;
        }
        position.set((bar.ax + bar.bx) / 2 + shiftX, (bar.ay + bar.by) / 2 + shiftY, z);
        turn.setFromUnitVectors(UP, direction.set(dx / length, dy / length, 0));
        spin.setFromAxisAngle(UP, hash(n, Math.round(obstacle.at)) * 6);
        this.place(this.meshes[bar.look], turn.multiply(spin), size.set(bar.r, length, bar.r), bar.look === 'rock' ? tints.rock : tints.wood);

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
    for (const mesh of [...Object.values(this.meshes), this.leaves]) {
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

const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(0, 0, 1);
const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const direction = new THREE.Vector3();
const size = new THREE.Vector3();
const turn = new THREE.Quaternion();
const spin = new THREE.Quaternion();
