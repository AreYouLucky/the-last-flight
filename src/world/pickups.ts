import * as THREE from 'three';
import { TUNING } from '../config.ts';
import { flyerAt } from '../flight/course.ts';
import type { Cob } from '../flight/flight.ts';
import { type Pickup, POWERS, type Power } from '../flight/pickups.ts';
import { PALETTE, ball, bendable, box, cone, join, piece, rod, sheet, solid } from './shapes.ts';

const { brass, comb, patch, woodLight } = PALETTE;
const CREAM = 0xfff4dc;

/** Coins and fireworks glow a little, so they stand out in the shade. */
const shiny = bendable(
  new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0xff9a1f, emissiveIntensity: 0.34 }),
);
const candy = bendable(
  new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0xffffff, emissiveIntensity: 0.07, side: THREE.DoubleSide }),
);
const breeze = bendable(
  new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
);

/** The colour of each power: of its glow, and of the flash when he gets it. */
export const POWER_COLORS: Record<Power | 'firework', number> = {
  push: 0x2fd4ff, clone: 0xb27bff, rebirth: 0xff6a2b, firework: 0xffcb2e,
  slow: 0x7f95ff, magnet: 0xff5f86, golden: 0xffe45c, tiny: 0x7be86a, corn: 0xd6f04a, sword: 0xd8f4ff, shield: 0x4fa8ff, lantern: 0xfff0c0,
};

/** A ring with rays, that turns around a power. */
function halo(): THREE.BufferGeometry {
  const ray = (i: number) => {
    const angle = (i / 8) * Math.PI * 2;
    return piece(cone(0.17, i % 2 ? 0.42 : 0.7, 3), 0xffffff, {
      at: [Math.cos(angle) * 1.95, Math.sin(angle) * 1.95, 0], turn: [0, 0, angle - Math.PI / 2], size: [1, 1, 0.3],
    });
  };
  return join(piece(new THREE.TorusGeometry(1.6, 0.075, 5, 28), 0xffffff), ...Array.from({ length: 8 }, (_, i) => ray(i)));
}

/** A firework rocket pointing up, about 1.5 long. */
function rocket(): THREE.BufferGeometry {
  return join(
    piece(rod(0.2, 0.2, 0.8, 10), comb),
    piece(rod(0.21, 0.21, 0.14, 10), CREAM, { at: [0, 0.12, 0] }),
    piece(rod(0.21, 0.21, 0.14, 10), CREAM, { at: [0, -0.18, 0] }),
    piece(cone(0.28, 0.42, 10), patch, { at: [0, 0.6, 0] }),
    piece(box(0.05, 1.1, 0.05), woodLight, { at: [0.2, -0.7, 0] }),
  );
}

const egg = (color: number, x = 0, size = 1) =>
  piece(ball(0.62, 2), color, { at: [x, 0, 0], size: [size, size * 1.28, size] });

/** A cob of corn, standing up. Also what the cannon shoots. */
export const cobShape = (): THREE.BufferGeometry => join(
  piece(ball(0.42, 1), 0xffd52e, { size: [1, 2, 1] }),
  ...[-0.4, -0.05, 0.3].map((y) => piece(rod(0.4, 0.4, 0.07, 8), 0xf0a81c, { at: [0, y, 0] })),
  ...[-1, 1].map((side) => piece(cone(0.26, 1.1, 4), 0x4f9e3f, { at: [side * 0.32, -0.55, 0], turn: [0, 0, side * -0.45] })),
);

/** A sword, pointing up. Also what he swings. */
export const swordShape = (): THREE.BufferGeometry => join(
  piece(box(0.3, 1.5, 0.09), 0xe9f6ff, { at: [0, 0.45, 0] }),
  piece(box(0.08, 1.4, 0.13), 0xa9c6dc, { at: [0, 0.42, 0] }),
  piece(cone(0.21, 0.4, 4), 0xe9f6ff, { at: [0, 1.38, 0], turn: [0, Math.PI / 4, 0], size: [1, 1, 0.32] }),
  piece(box(0.95, 0.18, 0.22), 0xffc83a, { at: [0, -0.36, 0] }),
  piece(rod(0.1, 0.1, 0.5, 6), 0x7a3f22, { at: [0, -0.68, 0] }),
  piece(ball(0.16, 1), 0xffc83a, { at: [0, -0.98, 0] }),
);

/** What each power looks like. The first three are eggs: one with a ring, a pair, and one with wings. */
const EGGS: Record<Power, () => THREE.BufferGeometry> = {
  push: () => join(
    egg(0x1fa9c9),
    piece(new THREE.TorusGeometry(0.98, 0.09, 6, 20), 0xffffff, { turn: [Math.PI / 2 - 0.35, 0, 0] }),
  ),
  clone: () => join(egg(0x9a5fe0, -0.5, 0.82), egg(0xd9b8ff, 0.5, 0.82)),
  rebirth: () => join(
    egg(0xff5226),
    piece(cone(0.2, 0.6, 5), 0xffd23c, { at: [0, 0.95, 0] }),
    ...[-1, 1].map((side) => piece(
      sheet([[side * 0.45, 0, 0.2], [side * 1.5, 0.6, 0.1], [side * 1.25, 0.15, 0], [side * 1.1, -0.1, 0], [side * 0.45, -0.25, 0]]), 0xffd23c,
    )),
  ),
  sword: swordShape,
  shield: () => join(
    ...([[1, 0xffc83a, 0], [0.84, 0x2f7fd6, 0.09]] as const).flatMap(([wide, color, z]) => [
      piece(box(1.5 * wide, 0.95 * wide, 0.2), color, { at: [0, 0.3, z] }),
      piece(rod(0.75 * wide, 0.02, 1.05 * wide, 4), color, { at: [0, 0.3 - 0.99 * wide, z], turn: [0, Math.PI / 4, 0], size: [1.41, 1, 0.19] }),
    ]),
    piece(box(0.2, 1.1, 0.12), CREAM, { at: [0, 0.05, 0.2] }),
    piece(box(0.85, 0.2, 0.12), CREAM, { at: [0, 0.2, 0.2] }),
  ),
  // A stopwatch.
  slow: () => join(
    piece(rod(0.85, 0.85, 0.3, 18), 0x4a5fd6, { turn: [Math.PI / 2, 0, 0] }),
    piece(rod(0.66, 0.66, 0.36, 18), CREAM, { turn: [Math.PI / 2, 0, 0] }),
    piece(rod(0.13, 0.13, 0.3, 8), 0x4a5fd6, { at: [0, 0.98, 0] }),
    piece(box(0.09, 0.5, 0.42), 0x2a2140, { at: [0, 0.2, 0] }),
    piece(box(0.36, 0.09, 0.42), 0xd63d2e, { at: [0.15, 0, 0] }),
  ),
  magnet: () => join(
    piece(new THREE.TorusGeometry(0.62, 0.24, 6, 14, Math.PI), 0xe0264f, { turn: [0, 0, Math.PI] }),
    ...[-1, 1].flatMap((side) => [
      piece(box(0.46, 0.5, 0.46), 0xe0264f, { at: [side * 0.62, 0.22, 0] }),
      piece(box(0.47, 0.36, 0.47), CREAM, { at: [side * 0.62, 0.62, 0] }),
    ]),
  ),
  // An egg with a crown.
  golden: () => join(
    egg(0xffc21f),
    piece(rod(0.4, 0.34, 0.22, 10), 0xfff0a0, { at: [0, 0.82, 0] }),
    ...[0, 1, 2, 3, 4].map((i) => piece(cone(0.12, 0.36, 4), 0xfff0a0, {
      at: [Math.cos((i / 5) * Math.PI * 2) * 0.34, 1.05, Math.sin((i / 5) * Math.PI * 2) * 0.34],
    })),
  ),
  // A small egg, squeezed by two arrows.
  tiny: () => join(
    egg(0x46b83a, 0, 0.55),
    ...[-1, 1].map((side) => piece(cone(0.3, 0.55, 4), CREAM, { at: [side * 0.78, 0, 0], turn: [0, 0, side * Math.PI / 2] })),
  ),
  corn: cobShape,
  lantern: () => join(
    piece(rod(0.42, 0.42, 0.85, 8), 0xffdf7a),
    piece(rod(0.55, 0.55, 0.16, 8), 0x5a3a24, { at: [0, -0.5, 0] }),
    piece(cone(0.6, 0.45, 8), 0x5a3a24, { at: [0, 0.65, 0] }),
    piece(new THREE.TorusGeometry(0.24, 0.05, 5, 12), 0x5a3a24, { at: [0, 1.02, 0] }),
    ...[0, 1, 2, 3].map((i) => piece(box(0.07, 0.9, 0.07), 0x5a3a24, {
      at: [Math.cos((i / 2 + 0.25) * Math.PI) * 0.46, 0, Math.sin((i / 2 + 0.25) * Math.PI) * 0.46],
    })),
  ),
};

const coin = (): THREE.BufferGeometry => {
  const flat = { turn: [Math.PI / 2, 0, 0] } as const;
  return join(
    piece(rod(0.66, 0.66, 0.14, 16), 0xffb41f, flat),
    piece(rod(0.46, 0.46, 0.2, 16), 0xffd24a, flat),
    piece(box(0.14, 0.48, 0.25), brass),
  );
};

/** Anything in the air that has a shape of its own. */
export type Shown = Power | 'coin' | 'firework';
export const pickupShape = (kind: Shown): THREE.BufferGeometry => (kind === 'coin' ? coin() : kind === 'firework' ? rocket() : EGGS[kind]());

/** The rockets under his wings while a firework burns. */
export function rockets(): THREE.Group {
  const group = new THREE.Group();
  for (const side of [-1, 1]) {
    const mesh = solid(rocket());
    mesh.position.set(side * 0.42, -0.12, 0.1);
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale.setScalar(0.8);
    group.add(mesh);
  }
  group.visible = false;
  return group;
}

/** Curved lines of wind around a circle, blowing along z. */
function swirl(): THREE.BufferGeometry {
  const lines = [0, 1, 2, 3, 4, 5].map((i) => {
    const start = (i / 6) * Math.PI * 2;
    const points = Array.from({ length: 9 }, (_, k) => {
      const angle = start + k * 0.24;
      const away = 2.4 - k * 0.13;
      return new THREE.Vector3(Math.cos(angle) * away, Math.sin(angle) * away, 2 - k * 0.5);
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, 0.1, 5).toNonIndexed();
  });
  for (const line of lines) line.deleteAttribute('uv');
  return join(...lines);
}

/** Draws the coins, fireworks and gushes of wind that are in sight. */
export class Pickups {
  readonly group = new THREE.Group();
  private readonly meshes: Record<Exclude<Pickup['kind'], 'portal'>, THREE.InstancedMesh>;
  /** What makes a power stand out from a coin: a ring with rays, and a bubble. */
  private readonly halos: THREE.InstancedMesh;
  private readonly bubbles: THREE.InstancedMesh;
  private readonly cobs: THREE.InstancedMesh;

  constructor() {
    const make = (shape: THREE.BufferGeometry, material: THREE.Material, count: number) => {
      const mesh = new THREE.InstancedMesh(shape, material, count);
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
      return mesh;
    };
    this.meshes = {
      coin: make(coin(), shiny, 80),
      firework: make(rocket(), shiny, 16),
      gush: make(swirl(), breeze, 16),
      ...Object.fromEntries(POWERS.map((power) => [power, make(EGGS[power](), candy, 8)])) as Record<Power, THREE.InstancedMesh>,
    };
    this.cobs = make(cobShape(), shiny, 16);
    const glow = (opacity: number) => bendable(new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false }));
    this.halos = make(halo(), glow(0.95), 40);
    this.bubbles = make(new THREE.IcosahedronGeometry(1.5, 2), glow(0.24), 40);
  }

  /** The cobs on their way from him to the animals. */
  private shots(cobs: readonly Cob[], at: number): void {
    this.cobs.count = 0;
    for (const { age, x, y, target } of cobs.slice(0, this.cobs.instanceMatrix.count)) {
      const share = age / TUNING.corn.flies;
      const ahead = target ? target.obstacle.at - at : 60;
      const to = target ? flyerAt(target.flyer, ahead) : { x, y };
      dummy.position.set(x + (to.x - x) * share, y - 0.3 + (to.y - y + 0.3) * share, -1 - (ahead - 1) * share);
      dummy.rotation.set(-Math.PI / 2, age * 25, 0);
      dummy.scale.setScalar(0.75);
      dummy.updateMatrix();
      this.cobs.setMatrixAt(this.cobs.count++, dummy.matrix);
    }
    this.cobs.instanceMatrix.needsUpdate = true;
  }

  update(pickups: readonly Pickup[], at: number, time: number, cobs: readonly Cob[] = []): void {
    this.shots(cobs, at);
    const meshes = [...Object.values(this.meshes), this.halos, this.bubbles];
    for (const mesh of meshes) mesh.count = 0;

    for (const { kind, x, y, at: place, to } of pickups) {
      // Drawn in portal.ts.
      if (kind === 'portal') continue;
      const mesh = this.meshes[kind];
      if (mesh.count >= mesh.instanceMatrix.count) continue;
      // The wind is gone once he has passed it.
      if (kind === 'gush' && at > place) continue;
      dummy.position.set(x, y, at - place);
      dummy.scale.setScalar(1);
      if (kind === 'coin') {
        dummy.rotation.set(0, time * 2.6 - place * 0.12, 0);
      } else if (kind === 'firework') {
        dummy.position.y += Math.sin(time * 2.4) * 0.18;
        dummy.rotation.set(0, time * 1.6, 0.4);
        dummy.scale.setScalar(1.7);
      } else if (kind !== 'gush') {
        dummy.position.y += Math.sin(time * 2.4) * 0.18;
        dummy.rotation.set(0.15, Math.sin(time * 2) * 0.7, 0);
        dummy.scale.setScalar(1.2 + Math.sin(time * 6) * 0.06);
      } else {
        // Points the way it will throw him, and spins around that line.
        way.set(to.x - x, to.y - y, -14).normalize();
        dummy.quaternion.setFromUnitVectors(AHEAD, way).multiply(spin.setFromAxisAngle(AHEAD, time * 5));
        dummy.scale.setScalar(1 + Math.sin(time * 5) * 0.06);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(mesh.count, dummy.matrix);
      mesh.count += 1;
      if (kind === 'coin' || kind === 'gush' || this.halos.count >= this.halos.instanceMatrix.count) continue;

      color.setHex(POWER_COLORS[kind]);
      for (const [glow, turn] of [[this.halos, time * 1.5], [this.bubbles, 0]] as const) {
        dummy.rotation.set(0, 0, turn);
        dummy.scale.setScalar(1 + Math.sin(time * 5) * 0.07);
        dummy.updateMatrix();
        glow.setMatrixAt(glow.count, dummy.matrix);
        glow.setColorAt(glow.count, color);
        glow.count += 1;
      }
    }
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}

const AHEAD = new THREE.Vector3(0, 0, -1);
const dummy = new THREE.Object3D();
const color = new THREE.Color();
const way = new THREE.Vector3();
const spin = new THREE.Quaternion();
