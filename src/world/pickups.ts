import * as THREE from 'three';
import type { Pickup, Power } from '../flight/pickups.ts';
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

/** An egg for each power: one with a ring, a pair, and one with wings. */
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
};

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
  private readonly meshes: Record<Pickup['kind'], THREE.InstancedMesh>;
  /** What makes a power stand out from a coin: a ring with rays, and a bubble. */
  private readonly halos: THREE.InstancedMesh;
  private readonly bubbles: THREE.InstancedMesh;

  constructor() {
    const make = (shape: THREE.BufferGeometry, material: THREE.Material, count: number) => {
      const mesh = new THREE.InstancedMesh(shape, material, count);
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
      return mesh;
    };
    const flat = { turn: [Math.PI / 2, 0, 0] } as const;
    this.meshes = {
      coin: make(join(
        piece(rod(0.66, 0.66, 0.14, 16), 0xffb41f, flat),
        piece(rod(0.46, 0.46, 0.2, 16), 0xffd24a, flat),
        piece(box(0.14, 0.48, 0.25), brass),
      ), shiny, 80),
      firework: make(rocket(), shiny, 16),
      gush: make(swirl(), breeze, 16),
      push: make(EGGS.push(), candy, 8),
      clone: make(EGGS.clone(), candy, 8),
      rebirth: make(EGGS.rebirth(), candy, 8),
    };
    const glow = (opacity: number) => bendable(new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false }));
    this.halos = make(halo(), glow(0.95), 40);
    this.bubbles = make(new THREE.IcosahedronGeometry(1.5, 2), glow(0.24), 40);
  }

  update(pickups: readonly Pickup[], at: number, time: number): void {
    const meshes = [...Object.values(this.meshes), this.halos, this.bubbles];
    for (const mesh of meshes) mesh.count = 0;

    for (const { kind, x, y, at: place, to } of pickups) {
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
