import * as THREE from 'three';
import { type Flyer, type Obstacle, flyerAt, turnAt } from '../flight/course.ts';
import { DEEP, NO_FIRE, fall } from './fall.ts';
import type { Realm } from '../flight/portals.ts';
import { WHEEL } from '../flight/realms.ts';
import type { Hazards } from './hazards.ts';
import { artist, bangus, bus, doodle, echo, enforcer, jeepney, knife, kwitis, lechon, pan, paperPlane, pencil, trafficCone, tsinelas, umbrella, vendor } from './locals.ts';
import { PUSH_SECONDS } from './obstacles.ts';
import { PALETTE, ball, bendable, box, cone, gear, hash, join, paint, piece, rod, sheet } from './shapes.ts';

const DARK = 0x1c1420;
const { brass } = PALETTE;
const STEEL = 0xb9c4cf;
const COPPER = 0xb8673a;

/** The same piece on his left and on his right. */
const both = (make: (side: number) => THREE.BufferGeometry | THREE.BufferGeometry[]) => [-1, 1].flatMap(make);

/** Everything here looks at him: along z. */
export const ghost = () => join(
  piece(ball(0.62, 2), 0xe9e4ff, { at: [0, 0.18, 0] }),
  piece(rod(0.6, 0.72, 0.85, 9), 0xe9e4ff, { at: [0, -0.3, 0] }),
  ...[0, 1, 2, 3, 4].map((i) => piece(cone(0.24, 0.55, 5), i % 2 ? 0xcfc5ff : 0xe9e4ff, { at: [Math.cos(i * 1.257) * 0.5, -0.92, Math.sin(i * 1.257) * 0.5], turn: [Math.PI, 0, 0] })),
  ...both((side) => [
    piece(ball(0.15, 1), DARK, { at: [side * 0.23, 0.28, 0.52], size: [0.85, 1.35, 0.5] }),
    piece(ball(0.05, 0), 0x7dfcff, { at: [side * 0.23, 0.28, 0.61] }),
    piece(ball(0.2, 1), 0xe9e4ff, { at: [side * 0.72, 0.05, 0.2], size: [1.3, 0.7, 0.8], turn: [0, 0, side * 0.6] }),
  ]),
  piece(ball(0.17, 1), DARK, { at: [0, -0.1, 0.56], size: [0.9, 1.4, 0.4] }),
);

export const skull = () => join(
  piece(ball(0.52, 2), 0xf6ecd2, { at: [0, 0.08, 0], size: [1, 0.95, 1.05] }),
  piece(box(0.55, 0.3, 0.45), 0xe9dcbc, { at: [0, -0.42, 0.14] }),
  ...both((side) => [
    piece(ball(0.17, 1), DARK, { at: [side * 0.2, 0.05, 0.43], size: [1, 1.05, 0.5] }),
    piece(ball(0.08, 0), 0xff6a1f, { at: [side * 0.2, 0.05, 0.53] }),
  ]),
  piece(cone(0.08, 0.16, 3), DARK, { at: [0, -0.14, 0.52] }),
  ...[-0.18, -0.06, 0.06, 0.18].map((x) => piece(box(0.025, 0.24, 0.02), DARK, { at: [x, -0.42, 0.375] })),
);

/** The right wing of a bird, seen from the front, in one or two colours. */
const feathered = (side: number, color: number, tip: number, size = 1) => [0, 1, 2, 3, 4].map((i) => piece(
  ball(0.42 * size, 1), i % 2 ? tip : color,
  { at: [side * (0.42 + i * 0.25) * size, (0.5 - i * 0.02 + Math.sin(i * 0.8) * 0.16) * size, -0.16], size: [0.55, 1.5 - i * 0.17, 0.2], turn: [0, 0, side * (0.25 + i * 0.16)] },
));

/** What every angel has: a robe, a halo and a stern look. */
const heavenly = () => [
  piece(cone(0.5, 1.35, 8), 0xffffff, { at: [0, -0.5, 0] }),
  piece(rod(0.27, 0.3, 0.09, 8), 0xffcf4a, { at: [0, -0.28, 0] }),
  piece(ball(0.27, 1), 0xf2c49a, { at: [0, 0.35, 0.04] }),
  piece(ball(0.29, 1), 0xf0b33a, { at: [0, 0.43, -0.05], size: [1.05, 0.9, 1] }),
  piece(new THREE.TorusGeometry(0.29, 0.045, 5, 16), 0xffe27a, { at: [0, 0.86, 0], turn: [Math.PI / 2 - 0.35, 0, 0] }),
  ...both((side) => [
    piece(ball(0.035, 0), DARK, { at: [side * 0.1, 0.35, 0.29] }),
    piece(box(0.13, 0.03, 0.03), 0xa06a1c, { at: [side * 0.1, 0.43, 0.29], turn: [0, 0, side * 0.45] }),
    ...feathered(side, 0xffffff, 0xdfe9ff),
  ]),
];

/** An angel with a golden sword. */
export const angel = () => join(
  ...heavenly(),
  piece(rod(0.07, 0.07, 0.6, 5), 0xffffff, { at: [0.42, 0.02, 0.2], turn: [0.6, 0, -1] }),
  piece(box(0.08, 1.15, 0.03), 0xffd84d, { at: [0.72, 0.72, 0.36] }),
  piece(box(0.32, 0.07, 0.07), 0xc98a1a, { at: [0.72, 0.16, 0.36] }),
);

/** One with a bow. The origin is where the arrows leave. */
const archer = () => join(
  ...heavenly(),
  piece(new THREE.TorusGeometry(0.72, 0.05, 4, 12, Math.PI), 0xffc22e, { at: [0, 0, 0.6], turn: [0, 0, Math.PI / 2] }),
  piece(box(0.02, 1.44, 0.02), 0xfff6cf, { at: [0, 0, 0.6] }),
  ...both((side) => piece(rod(0.06, 0.07, 0.62, 5), 0xffffff, { at: [side * 0.2, 0.02, 0.32], turn: [1.2, 0, side * 0.35] })),
  // A small cloud to stand on.
  ...[-0.55, 0, 0.5].map((x, i) => piece(ball(0.5, 1), i % 2 ? 0xffffff : 0xeaf2ff, { at: [x, -1.32, 0], size: [1.2, 0.6, 1] })),
);

/** An arrow of light, pointing along x, with its tip at the origin. */
export const light = () => join(
  piece(box(2.3, 0.1, 0.1), 0xffd84d, { at: [-1.25, 0, 0] }),
  piece(cone(0.24, 0.6, 4), 0xfffbe0, { at: [-0.1, 0, 0], turn: [0, 0, -Math.PI / 2] }),
  ...[0, Math.PI / 2].map((turn) => piece(box(0.6, 0.5, 0.04), 0xffb52a, { at: [-2.2, 0, 0], turn: [turn, 0, 0] })),
  piece(box(3.6, 0.05, 0.05), 0xfff6c4, { at: [-4.2, 0, 0] }),
);

/** A dented ball with craters, one unit big. */
const lump = (color: number, dark: number, seed: number) => {
  const shape = ball(1, 2);
  const position = shape.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const dent = 0.86 + hash(Math.round(x * 3) + seed, Math.round(y * 3) * 7 + Math.round(z * 3)) * 0.24;
    position.setXYZ(i, x * dent, y * dent, z * dent);
  }
  return join(piece(shape, color), ...Array.from({ length: 7 }, (_, i) => {
    const up = 1 - (i / 6) * 2;
    const flat = Math.sqrt(1 - up * up);
    return piece(ball(0.24 + hash(i, seed) * 0.14, 1), dark, { at: [Math.cos(i * 2.4) * flat * 0.84, up * 0.84, Math.sin(i * 2.4) * flat * 0.84] });
  }));
};
/** Its craters glow, unlike those of the rocks that only drift by. */
export const asteroid = () => lump(0xa5614a, 0xffa63a, 3);

/** A loose cogwheel, painted red so that nobody takes it for one on the wall. */
const looseCog = () => join(gear(1.45, 0xe0402c, 10), piece(new THREE.TorusGeometry(0.85, 0.09, 5, 20), 0xfff0d0, { at: [0, 0, 0.2] }));

/** A burning rock, flying along x. */
const meteor = () => join(
  piece(ball(0.72, 1), 0xffa63a),
  piece(ball(0.62, 1), 0xfff0a8, { at: [0.24, 0, 0] }),
  ...[0, 1, 2, 3, 4].map((i) => piece(cone(0.3 - i * 0.01, 2.4 + (i % 3) * 0.9, 5), i % 2 ? 0xff5a1f : 0xff8a2a, {
    at: [-1.25 - (i % 3) * 0.4, Math.cos(i * 1.257) * 0.36, Math.sin(i * 1.257) * 0.36], turn: [0, 0, Math.PI / 2],
  })),
  ...[0, 1, 2].map((i) => piece(ball(0.2, 0), 0x6a3324, { at: [0.35, Math.cos(i * 2.1) * 0.5, Math.sin(i * 2.1) * 0.5] })),
);

/** A flying saucer with an alien at the wheel. */
export const saucer = () => join(
  piece(ball(1.2, 2), 0x8d9cc4, { size: [1, 0.24, 1] }),
  piece(rod(0.55, 0.78, 0.2, 12), 0x5d6a94, { at: [0, -0.24, 0] }),
  piece(new THREE.TorusGeometry(1.12, 0.09, 5, 20), 0xff5fc8, { turn: [Math.PI / 2, 0, 0] }),
  piece(rod(0.55, 0.6, 0.1, 12), 0xd6e2ff, { at: [0, 0.27, 0] }),
  piece(ball(0.36, 1), 0x7ddc5a, { at: [0, 0.58, 0], size: [1, 1.1, 1] }),
  ...both((side) => [
    piece(ball(0.12, 1), DARK, { at: [side * 0.15, 0.6, 0.29], size: [0.8, 1.4, 0.6], turn: [0, 0, side * -0.45] }),
    piece(rod(0.025, 0.025, 0.4, 4), 0x7ddc5a, { at: [side * 0.17, 1.02, 0], turn: [0, 0, side * -0.3] }),
    piece(ball(0.07, 0), 0xffe45c, { at: [side * 0.23, 1.22, 0] }),
  ]),
  ...[-0.85, -0.45, 0, 0.45, 0.85].map((x, i) => piece(ball(0.12, 0), i % 2 ? 0xffe45c : 0x7dffe0, { at: [x, -0.06, Math.sqrt(1.3 - x * x)] })),
);

/** A shot from a saucer, along x, with its tip at the origin. */
const beam = () => join(
  piece(rod(0.17, 0.17, 3.4, 6), 0xff5fc8, { at: [-1.7, 0, 0], turn: [0, 0, Math.PI / 2] }),
  piece(rod(0.08, 0.08, 3.6, 6), 0xffe6fa, { at: [-1.7, 0, 0.12], turn: [0, 0, Math.PI / 2] }),
  piece(ball(0.28, 1), 0xffc4f0),
);

/** A red devil with horns, bat wings and a trident. */
const demon = () => {
  const RED = 0xd8352a;
  return join(
    piece(ball(0.42, 1), RED, { at: [0, 0.42, 0] }),
    piece(ball(0.5, 1), RED, { at: [0, -0.35, 0], size: [0.95, 1.15, 0.75] }),
    piece(ball(0.34, 1), 0xf0705a, { at: [0, -0.36, 0.2], size: [0.95, 1.15, 0.7] }),
    piece(cone(0.1, 0.35, 4), 0x2a1218, { at: [0, 0.05, 0.36], turn: [Math.PI, 0, 0] }),
    piece(box(0.4, 0.06, 0.05), 0xfff0c0, { at: [0, 0.27, 0.4] }),
    ...both((side) => [
      piece(cone(0.12, 0.6, 5), 0xf6ecd2, { at: [side * 0.32, 0.92, 0], turn: [0, 0, side * -0.4] }),
      piece(ball(0.1, 1), 0xffe45c, { at: [side * 0.16, 0.5, 0.35] }),
      piece(box(0.24, 0.05, 0.05), 0x2a1218, { at: [side * 0.17, 0.63, 0.38], turn: [0, 0, side * 0.45] }),
      piece(sheet([[side * 0.3, 0, 0.1], [side * 0.9, 0, 0.95], [side * 1.75, 0, 0.7], [side * 1.45, 0, 0.1], [side * 1.2, 0, -0.35], [side * 0.85, 0, 0], [side * 0.55, 0, -0.45]]), 0x8c1c2a, { turn: [-Math.PI / 2, 0, 0], at: [0, 0, -0.2] }),
      piece(rod(0.12, 0.09, 0.6, 5), RED, { at: [side * 0.2, -1.05, 0] }),
      piece(rod(0.1, 0.1, 0.7, 5), RED, { at: [side * 0.55, -0.1, 0.2], turn: [0.9, 0, side * 0.7] }),
    ]),
    piece(rod(0.05, 0.05, 2.3, 5), 0x3a2430, { at: [0.8, 0, 0.35] }),
    ...[-0.2, 0, 0.2].map((x) => piece(cone(0.06, 0.5, 4), STEEL, { at: [0.8 + x, 1.3, 0.35] })),
    piece(box(0.46, 0.07, 0.07), STEEL, { at: [0.8, 1.06, 0.35] }),
  );
};

/** What the workers throw. It lies across, and spins. */
export const wrench = () => join(
  piece(box(0.24, 1.05, 0.13), STEEL),
  ...[-1, 1].flatMap((end) => [
    piece(rod(0.27, 0.27, 0.17, 8), 0xdbe3ea, { at: [0, end * 0.56, 0], turn: [Math.PI / 2, 0, 0] }),
    ...both((side) => piece(box(0.14, 0.34, 0.17), 0xdbe3ea, { at: [side * 0.17, end * 0.82, 0], turn: [0, 0, side * end * -0.15] })),
  ]),
  piece(box(0.1, 0.7, 0.15), 0xd63d2e),
);

/** A worker with a hard hat, a moustache and no patience, on his platform. `rail` ends where the wall is. */
export const worker = (platform = true) => {
  const BLUE = 0x3f6fb0;
  const SKIN = 0xe8b48a;
  return join(
    piece(ball(0.36, 1), SKIN, { at: [0, 0.42, 0] }),
    piece(ball(0.41, 2), 0xffc629, { at: [0, 0.6, -0.02], size: [1.02, 0.72, 1.05] }),
    piece(rod(0.48, 0.48, 0.05, 12), 0xf0ad12, { at: [0, 0.55, 0.06] }),
    piece(box(0.36, 0.1, 0.08), 0x5a3320, { at: [0, 0.27, 0.35] }),
    piece(ball(0.08, 1), 0xd8946a, { at: [0, 0.38, 0.38] }),
    piece(rod(0.4, 0.46, 1, 8), BLUE, { at: [0, -0.42, 0] }),
    piece(box(0.4, 0.42, 0.1), 0x5b8ccc, { at: [0, -0.3, 0.38] }),
    ...both((side) => [
      piece(ball(0.05, 0), DARK, { at: [side * 0.13, 0.45, 0.33] }),
      piece(box(0.17, 0.05, 0.04), 0x5a3320, { at: [side * 0.13, 0.53, 0.35], turn: [0, 0, side * 0.4] }),
      piece(rod(0.12, 0.12, 0.7, 6), 0xe9e2d4, { at: [side * 0.5, -0.05, 0.12], turn: [0.5, 0, side * 0.9] }),
      piece(rod(0.14, 0.16, 0.5, 6), 0x2f5488, { at: [side * 0.2, -1.05, 0] }),
      piece(box(0.24, 0.13, 0.4), 0x3a2a22, { at: [side * 0.2, -1.28, 0.06] }),
    ]),
    ...(platform ? [
      piece(box(2.6, 0.16, 1.7), 0x59626e, { at: [0, -1.42, 0] }),
      ...[-1.2, -0.4, 0.4, 1.2].map((x, i) => piece(box(0.42, 0.18, 0.06), i % 2 ? DARK : 0xffc629, { at: [x, -1.42, 0.86] })),
      ...both((side) => piece(box(3, 0.14, 0.14), 0x59626e, { at: [side * 2.4, -1.75, -0.5], turn: [0, 0, side * 0.25] })),
    ] : []),
  );
};

/** The great cogwheel, as big as `WHEEL` says, with one spoke along x. */
function greatWheel(): THREE.BufferGeometry {
  const { size, spokes, spoke, hub, rim } = WHEEL;
  const ring = (index: number, far: number, count: number) => {
    const angle = (index / count) * Math.PI * 2;
    return { at: [Math.cos(angle) * far, Math.sin(angle) * far, 0] as [number, number, number], angle };
  };
  return join(
    ...Array.from({ length: 20 }, (_, i) => {
      const { at, angle } = ring(i + 0.5, size, 20);
      return piece(box(rim * 1.9, 2 * size * Math.sin(Math.PI / 20) * 1.04, 1.1), i % 2 ? brass : 0xd2952a, { at, turn: [0, 0, angle] });
    }),
    ...Array.from({ length: 20 }, (_, i) => {
      const { at, angle } = ring(i, size + 1.15, 20);
      return piece(box(1.5, 1.7, 0.95), COPPER, { at, turn: [0, 0, angle] });
    }),
    ...Array.from({ length: spokes }, (_, i) => {
      const { at, angle } = ring(i, size / 2, spokes);
      return [
        piece(box(size, spoke * 1.9, 0.8), 0xc07a30, { at, turn: [0, 0, angle] }),
        ...[0.35, 0.55, 0.75].map((share) => piece(ball(0.2, 0), 0xffe09a, { at: [at[0] * share * 2, at[1] * share * 2, 0.45] })),
      ];
    }).flat(),
    piece(rod(hub, hub, 1.4, 18), brass, { turn: [Math.PI / 2, 0, 0] }),
    piece(rod(hub * 0.62, hub * 0.62, 1.7, 14), COPPER, { turn: [Math.PI / 2, 0, 0] }),
    piece(rod(hub * 0.25, hub * 0.25, 2, 6), 0xffe09a, { turn: [Math.PI / 2, 0, 0] }),
  );
}

type Being = Extract<Flyer['look'], 'ghost' | 'skull' | 'angel' | 'light' | 'asteroid' | 'meteor' | 'saucer' | 'beam' | 'cog' | 'wrench'
  | 'knife' | 'pan' | 'bangus' | 'umbrella' | 'tsinelas' | 'jeepney' | 'bus' | 'cone' | 'kwitis' | 'lechon' | 'plane' | 'doodle' | 'pencil' | 'echo'>;

const SHAPES: Record<Being, () => THREE.BufferGeometry> = {
  ghost, skull, angel, light, asteroid, meteor, saucer, beam, wrench, cog: looseCog,
  knife, pan, bangus, umbrella, tsinelas, jeepney, bus, cone: trafficCone, kwitis, lechon, plane: paperPlane, doodle, pencil, echo,
};
/** These shine by themselves. */
const SHINING: Being[] = ['light', 'meteor', 'beam', 'kwitis', 'echo'];
/** These point the way they fly. */
const POINTED: Being[] = ['light', 'meteor', 'beam', 'kwitis', 'pencil'];
/** These tumble through the air. */
const TUMBLING: Being[] = ['wrench', 'tsinelas', 'cone'];
/** Nobody throws these. They come by themselves. */
const ALONE: Being[] = ['meteor', 'knife', 'kwitis', 'echo'];
const THROWERS: Partial<Record<Realm, () => THREE.BufferGeometry>> = { underworld: demon, olympus: archer, space: saucer, machine: worker, palengke: vendor, edsa: enforcer, nest: artist };
/** These throwers stand on something. The others float. */
const STANDING: Realm[] = ['machine', 'palengke', 'edsa'];

export const isBeing = (look: Flyer['look']): look is Being => look in SHAPES;

/** They stand this far behind the place where what they throw crosses his path, so they throw it towards him. */
const BEHIND = 13;
const MOST = 60;

/** Draws who lives in the other worlds, and what they throw. */
export class Beings {
  readonly group = new THREE.Group();
  /** Each kind is made when it first turns up. */
  private readonly meshes = new Map<string, THREE.InstancedMesh>();
  private readonly bright = bendable(new THREE.MeshBasicMaterial({ vertexColors: true }));
  /** How far the stunned ones of this obstacle have fallen. */
  private fallen = 0;

  private mesh(name: string, shape: () => THREE.BufferGeometry, count: number, material: THREE.Material = paint): THREE.InstancedMesh {
    let mesh = this.meshes.get(name);
    if (!mesh) {
      mesh = new THREE.InstancedMesh(shape(), material, count);
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
      this.meshes.set(name, mesh);
    }
    return mesh;
  }

  update(obstacles: readonly Obstacle[], at: number, time: number, hazards: Hazards): void {
    for (const mesh of this.meshes.values()) mesh.count = 0;
    for (const obstacle of obstacles) {
      const { realm, path, wheel, pushed = 0 } = obstacle;
      if ((!realm && !obstacle.boss) || pushed > PUSH_SECONDS) continue;
      this.fallen = fall(obstacle.stunned);
      if (this.fallen > DEEP) continue;
      const fires = this.fallen > 0 ? NO_FIRE : hazards;
      const ahead = obstacle.at - at;
      const away = pushed / PUSH_SECONDS;
      const flung = 1 + 9 * away ** 1.5;
      if (wheel) {
        // Pushed or cut, it drops out of the machine.
        root.position.set(wheel.x, wheel.y - 40 * away ** 2, -ahead);
        root.rotation.set(-away * 1.2, 0, wheel.turned + turnAt(obstacle, ahead));
        root.scale.setScalar(1);
        this.place(this.mesh('wheel', greatWheel, 10));
      }
      if (realm) obstacle.goblins.forEach(({ x, y }, i) => {
        const thrower = THROWERS[realm];
        if (!thrower) return;
        const stands = STANDING.includes(realm);
        const floats = stands ? 0 : Math.sin(time * 2.4 + i * 2 + obstacle.at) * 0.35;
        root.position.set(x, y + floats, -ahead - BEHIND);
        root.rotation.set(0, -Math.sign(x) * (stands ? 0.25 : 0.4), Math.sin(time * 5 + i * 2) * 0.06);
        root.scale.setScalar(realm === 'space' ? 1.6 : 1.85);
        this.place(this.mesh(realm, thrower, 24));
      });
      obstacle.flyers.forEach((flyer, i) => {
        if (!isBeing(flyer.look)) return;
        const { look, starts = 0, r } = flyer;
        if (starts > 0 && (ahead > starts || obstacle.passed)) return;
        const now = flyerAt(flyer, ahead);
        const next = flyerAt(flyer, ahead - 1);
        const [x, y] = [path.x + (now.x - path.x) * flung, path.y + (now.y - path.y) * flung];
        // What is thrown starts further away, where its thrower is.
        const deeper = ALONE.includes(look) || obstacle.boss ? 0 : BEHIND;
        const z = starts > 0 ? -ahead - deeper * Math.min(1, Math.max(0, ahead / starts)) : -ahead;
        root.position.set(x, y, z);
        root.rotation.set(0, 0, 0);
        root.scale.setScalar(1);
        const seed = i * 1.7 + obstacle.at;
        if (POINTED.includes(look)) {
          direction.set(next.x - now.x, next.y - now.y, 1 + deeper / Math.max(1, starts)).normalize();
          root.quaternion.setFromUnitVectors(ALONG, direction);
          root.scale.setScalar(look === 'light' ? 1.5 : 1.15);
        } else if (look === 'asteroid') {
          root.rotation.set(time * 0.5 + seed, time * 0.35 + i, 0);
          root.scale.setScalar(r * 1.04);
        } else if (look === 'cog') {
          root.rotation.z = time * (i % 2 ? 1.6 : -1.6) + i;
        } else if (TUMBLING.includes(look)) {
          root.rotation.set(0.35, 0, time * 11 + seed);
          root.scale.setScalar(look === 'wrench' ? 0.85 : 0.95);
        } else if (look === 'pan') {
          root.rotation.set(0, Math.sin(time * 1.7 + seed) * 0.35, Math.sin(time * 2.1 + seed) * 0.5 + (i % 2 ? Math.PI : 0));
        } else if (look === 'bangus') {
          // It swings on its hook.
          root.rotation.set(0, Math.sin(time * 1.3 + seed) * 0.5, (now.x - next.x) * 2);
        } else if (look === 'umbrella') {
          root.rotation.set(0.3, time * 1.2 + seed, Math.sin(time * 2 + seed) * 0.2);
        } else if (look === 'jeepney' || look === 'bus') {
          // They shake: the road is bad, even up here.
          root.position.y += Math.sin(time * 19 + seed) * 0.03;
          root.rotation.set(0, (next.x - now.x) * 2.5, Math.sin(time * 13 + seed) * 0.02);
        } else if (look === 'plane') {
          root.rotation.set(0.1, (next.x - now.x) * 2, (now.x - next.x) * 2.5);
        } else if (look === 'knife') {
          root.rotation.set(0, Math.sin(time * 9 + seed) * 0.5, Math.sin(time * 7 + seed) * 0.08);
        } else if (look === 'skull') {
          root.rotation.set(Math.sin(time * 6 + seed) * 0.25, Math.sin(time * 3 + seed) * 0.3, 0);
          fires.flame(x, y + 0.1, z - 0.35, 1.5, time + i);
          fires.flame(x, y + 0.45, z - 1, 1.1, time + i + 2);
        } else {
          // They lean into their turns.
          root.rotation.set(0, 0, (now.x - next.x) * 1.6 + Math.sin(time * 3 + seed) * 0.08);
          if (look === 'saucer') root.scale.setScalar(0.92);
          else root.position.y += Math.sin(time * 7 + seed) * 0.06;
        }
        this.place(this.mesh(look, SHAPES[look], MOST, SHINING.includes(look) ? this.bright : paint));
      });
    }
    for (const mesh of this.meshes.values()) mesh.instanceMatrix.needsUpdate = true;
  }

  private place(mesh: THREE.InstancedMesh): void {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    root.position.y -= this.fallen;
    root.updateMatrix();
    mesh.setMatrixAt(mesh.count++, root.matrix);
  }
}

const ALONG = new THREE.Vector3(1, 0, 0);
const root = new THREE.Object3D();
const direction = new THREE.Vector3();
