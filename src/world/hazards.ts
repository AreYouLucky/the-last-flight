import * as THREE from 'three';
import { TUNING } from '../config.ts';
import { type Obstacle, slideAt } from '../flight/course.ts';
import { PUSH_SECONDS } from './obstacles.ts';
import { ball, bendable, clamp, cone, hash, join, piece, rod, smooth } from './shapes.ts';

const glowing = (opacity: number, color = 0xd9c8ff, colors = false) => bendable(new THREE.MeshBasicMaterial({
  color: color, vertexColors: colors, transparent: opacity < 1, opacity, side: THREE.DoubleSide, depthWrite: opacity === 1,
}));

/** A jagged bolt, one unit tall and about one unit wide. */
function zigzag(seed: number): THREE.BufferGeometry {
  const points: number[] = [];
  const steps = 19;
  const at = (i: number) => (i === 0 || i === steps ? 0 : (i % 2 ? 1 : -1) * (0.12 + hash(i, seed) * 0.42));
  for (let i = 0; i < steps; i++) {
    const [x, nextX] = [at(i), at(i + 1)];
    const [y, nextY] = [i / steps - 0.5, (i + 1) / steps - 0.5];
    const wide = 0.13;
    points.push(x - wide, y, 0, x + wide, y, 0, nextX + wide, nextY, 0);
    points.push(x - wide, y, 0, nextX + wide, nextY, 0, nextX - wide, nextY, 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return geometry;
}

/** A flame, one unit tall, standing on its base. */
const flame = () => join(
  piece(cone(0.42, 1, 6), 0xff6a1f, { at: [0, 0.5, 0] }),
  piece(ball(0.42, 1), 0xff6a1f, { size: [1, 0.6, 1] }),
  piece(cone(0.26, 0.62, 6), 0xffd23c, { at: [0, 0.3, 0.2] }),
);

/** A burst of water, one unit tall, standing on its base. */
const burst = (color = 0x4fb9dc, light = 0xe2fbff) => join(
  piece(rod(0.72, 1.1, 1, 9), color, { at: [0, 0.5, 0] }),
  ...[0, 1, 2, 3, 4].map((i) => piece(rod(0.12, 0.2, 0.9, 4), light, { at: [Math.cos(i * 1.26) * 0.88, 0.45, Math.sin(i * 1.26) * 0.88], turn: [Math.sin(i * 1.26) * -0.02, 0, Math.cos(i * 1.26) * 0.02] })),
);
const foam = (color = 0xffffff, other = 0xd3f4fb) => join(
  piece(ball(0.8, 1), color),
  ...[0, 1, 2, 3, 4, 5].map((i) => piece(ball(0.42 + (i % 3) * 0.12, 1), i % 2 ? other : color, { at: [Math.cos(i * 1.05) * 0.95, (i % 2) * 0.3 - 0.1, Math.sin(i * 1.05) * 0.95] })),
);

/** Fire, lightning and water. */
export class Hazards {
  readonly group = new THREE.Group();
  private readonly flames: THREE.InstancedMesh;
  private readonly bolts: THREE.InstancedMesh[];
  private readonly glows: THREE.InstancedMesh;
  private readonly beams: THREE.InstancedMesh;
  private readonly rings: THREE.InstancedMesh;
  /** The rays of the aliens: the line that warns, and the ray itself. */
  private readonly aims: THREE.InstancedMesh;
  private readonly rays: THREE.InstancedMesh;
  private readonly ripples: THREE.InstancedMesh;
  private readonly bursts: THREE.InstancedMesh;
  private readonly foams: THREE.InstancedMesh;
  private readonly lava: THREE.InstancedMesh;
  private readonly bubbles: THREE.InstancedMesh;
  private readonly steam: THREE.InstancedMesh;
  private readonly shadows: THREE.InstancedMesh;

  constructor() {
    const make = (shape: THREE.BufferGeometry, material: THREE.Material, count: number) => {
      const mesh = new THREE.InstancedMesh(shape, material, count);
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
      return mesh;
    };
    this.flames = make(flame(), glowing(1, 0xffffff, true), 260);
    this.bolts = [1, 2, 3].map((seed) => make(zigzag(seed), glowing(1, 0xffffff), 24));
    this.glows = make(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), glowing(0.3, 0xb79cff), 48);
    this.beams = make(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), glowing(0.8), 48);
    this.rings = make(new THREE.RingGeometry(0.7, 1, 20).rotateX(-Math.PI / 2), glowing(0.8), 48);
    this.aims = make(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), glowing(0.85, 0x9dff6a), 32);
    this.rays = make(new THREE.CylinderGeometry(1, 1.15, 1, 10, 1, true), glowing(0.72, 0x7dff4a), 32);
    this.bursts = make(burst(), glowing(0.88, 0xffffff, true), 32);
    this.foams = make(foam(), glowing(1, 0xffffff, true), 64);
    this.lava = make(burst(0xff5a1a, 0xffd23c), glowing(1, 0xffffff, true), 32);
    this.bubbles = make(foam(0xffb52a, 0xff7a1f), glowing(1, 0xffffff, true), 64);
    this.steam = make(burst(0xffffff, 0xdfe8ee), glowing(0.85, 0xffffff, true), 32);
    this.shadows = make(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), glowing(0.62, 0x0a2230), 16);
    this.ripples = make(new THREE.RingGeometry(0.8, 1, 18).rotateX(-Math.PI / 2), glowing(0.85, 0xf2ffff), 120);
  }

  update(obstacles: readonly Obstacle[], at: number, time: number): void {
    const meshes = [this.flames, ...this.bolts, this.glows, this.beams, this.rings, this.aims, this.rays, this.ripples, this.bursts, this.foams, this.lava, this.bubbles, this.shadows, this.steam];
    for (const mesh of meshes) mesh.count = 0;

    for (const obstacle of obstacles) {
      // Pushed lightning just goes out, and so does the fire on pushed trunks.
      if (obstacle.pushed !== undefined && obstacle.pushed > PUSH_SECONDS * 0.2) continue;
      const z = at - obstacle.at;
      const slid = slideAt(obstacle, -z);
      // Ripples spread where piranhas and whales are about to jump.
      obstacle.flyers.forEach((flyer, n) => {
        if ((flyer.look !== 'piranha' && flyer.look !== 'whale' && flyer.look !== 'king') || -z > 110 || z > 2) return;
        const wide = flyer.look === 'piranha' ? 1 : 2.6;
        if (flyer.look === 'king') {
          // His shadow, darker and darker.
          dummy.rotation.set(0, time * 0.7, 0);
          dummy.position.set(flyer.x, 0.16, z);
          dummy.scale.set(1.5 + Math.sin(time * 4) * 0.15, 1, 2.5);
          this.place(this.shadows);
        }
        for (let i = 0; i < 2; i++) {
          const age = (time * 0.9 + i / 2 + n * 0.37) % 1;
          dummy.rotation.set(0, 0, 0);
          dummy.position.set(flyer.x, 0.14, z);
          dummy.scale.set((0.3 + age * 1.5) * wide, 1, (0.3 + age * 1.5) * wide);
          this.place(this.ripples);
        }
      });
      obstacle.bars.forEach((bar, n) => {
        if (bar.look === 'ray') this.ray(bar.ax, bar.r, z, obstacle.struck === true, time, n);
        if (bar.look === 'geyser') this.geyser(bar.ax, bar.r, z, obstacle.struck === true, time, n);
        if (bar.look === 'steam') this.geyser(bar.ax, bar.r, z, obstacle.struck === true, time, n, this.steam);
        if (bar.look === 'lava') this.geyser(bar.ax, bar.r, z, obstacle.struck === true, time, n, this.lava, this.bubbles);
        if (bar.look === 'bolt') this.bolt(bar.ax, bar.r, z, obstacle.struck === true, time, n);
        if (!bar.burning) return;
        for (let i = 0; i < 13; i++) {
          const along = (i + 0.5 + hash(i, n) * 0.6) / 13.6;
          const x = bar.ax + (bar.bx - bar.ax) * along + slid.x;
          const y = bar.ay + (bar.by - bar.ay) * along + bar.r * 0.6 + slid.y;
          this.flame(x, y, z, 1.5 + hash(i, n + 5) * 1.1, time + i * 1.3);
        }
      });
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
  }

  /** One flame. It licks and sways, but never blinks. */
  flame(x: number, y: number, z: number, tall: number, time: number, lean = 0): void {
    const lick = 0.85 + Math.sin(time * 9) * 0.14 + Math.sin(time * 14.3) * 0.08;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, Math.sin(time * 4) * 0.12 + lean);
    dummy.scale.set(tall * 0.8, tall * lick, tall * 0.8);
    this.place(this.flames);
  }

  /** Like lightning, but a steady green ray. */
  private ray(x: number, r: number, z: number, struck: boolean, time: number, n: number): void {
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(x, 0.12, z);
    dummy.scale.setScalar(r * (struck ? 2.4 : 1.6 + Math.sin(time * 5 + n) * 0.3));
    this.place(this.rings);
    dummy.position.y = 17;
    const wide = struck ? r * (0.95 + Math.sin(time * 9 + n) * 0.05) : 0.12;
    dummy.scale.set(wide, 36, wide);
    this.place(struck ? this.rays : this.aims);
  }

  /** The water boils first. Then it bursts, higher than he can fly. */
  private geyser(x: number, r: number, z: number, struck: boolean, time: number, n: number, bursts = this.bursts, foams = this.foams): void {
    dummy.rotation.set(0, 0, 0);
    for (let i = 0; i < 2; i++) {
      const age = (time * 1.4 + i / 2 + n * 0.37) % 1;
      dummy.position.set(x, 0.14, z);
      dummy.scale.set(r * (0.6 + age * 2.4), 1, r * (0.6 + age * 2.4));
      this.place(this.ripples);
    }
    const up = struck ? smooth(clamp((TUNING.bosses.ahead + z) / 9, 0, 1), 0, 1) : 0;
    const tall = up * 19 * (1 + Math.sin(time * 11 + n * 2) * 0.03);
    dummy.rotation.y = time * 5 + n;
    if (up > 0) {
      dummy.position.set(x, -0.5, z);
      dummy.scale.set(r * 0.95, tall + 0.5, r * 0.95);
      this.place(bursts);
      dummy.position.y = tall;
      dummy.scale.setScalar(r * 1.35);
      this.place(foams);
    }
    dummy.position.set(x, 0.1, z);
    dummy.scale.setScalar(r * (up > 0 ? 1.3 : 0.55 + Math.sin(time * 9 + n) * 0.12));
    this.place(foams);
  }

  /** Before it strikes there is a thin beam and a ring on the water. After, the bolt itself. */
  private bolt(x: number, r: number, z: number, struck: boolean, time: number, n: number): void {
    const HEIGHT = 36;
    const middle = HEIGHT / 2 - 1;
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(x, 0.12, z);
    dummy.scale.setScalar(struck ? r * 2.4 : r * (1.5 + Math.sin(time * 5 + n) * 0.3));
    this.place(this.rings);

    dummy.position.set(x, middle, z);
    if (!struck) {
      dummy.scale.set(0.13, HEIGHT, 0.13);
      this.place(this.beams);
      return;
    }
    dummy.scale.set(r, HEIGHT, r);
    this.place(this.glows);
    // Changes shape a few times a second. The brightness stays the same.
    const shape = Math.floor(time * 6 + n) % 3;
    dummy.scale.set(shape % 2 ? r * 1.5 : -r * 1.5, HEIGHT, 1);
    this.place(this.bolts[shape]);
  }

  private place(mesh: THREE.InstancedMesh): void {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count, dummy.matrix);
    mesh.count += 1;
  }
}

const dummy = new THREE.Object3D();
