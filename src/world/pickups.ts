import * as THREE from 'three';
import { TUNING } from '../config.ts';
import { flyerAt } from '../flight/course.ts';
import type { Cob } from '../flight/flight.ts';
import { type AILMENTS, type Pickup, type Power } from '../flight/pickups.ts';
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
export const POWER_COLORS: Record<Power | 'firework' | 'page' | (typeof AILMENTS)[number], number> = {
  gun: 0xff8a1f, page: 0xfff6dc,
  bomb: 0xff9a3c, chili: 0xff2a1a, boomerang: 0x28e0b8, tilaok: 0xff5a3a, eggshell: 0xffd6bd, decoy: 0xd9a566, hatch: 0xff9ad5,
  boots: 0x9cff3a, hook: 0xb9cbdc, egg: 0xffb300, fiesta: 0xff4fd8, balut: 0xa3b56a, rocket: 0xff4a12, dizzy: 0xa98bd8, heavy: 0x8a8f98,
  push: 0x2fd4ff, clone: 0xb27bff, rebirth: 0xff6a2b, firework: 0xffcb2e,
  slow: 0x7f95ff, magnet: 0xff5f86, golden: 0xffe45c, tiny: 0x7be86a, corn: 0xd6f04a, sword: 0xd8f4ff, shield: 0x4fa8ff, lantern: 0xfff0c0,
};

export const RING_COLOR = 0xe07bff;
/** A small door with an arrow that turns back: it sends the next attack back. */
const returnShape = () => join(
  piece(new THREE.CircleGeometry(0.95, 20), 0x4a1f8a, { at: [0, 0, -0.05] }),
  piece(new THREE.TorusGeometry(1, 0.13, 6, 24), 0xf08aff),
  piece(new THREE.TorusGeometry(0.46, 0.12, 5, 14, Math.PI), 0xffffff, { at: [0, 0.12, 0.08] }),
  piece(box(0.24, 0.5, 0.2), 0xffffff, { at: [0.46, -0.1, 0.08] }),
  piece(cone(0.32, 0.46, 3), 0xffffff, { at: [-0.46, -0.12, 0.08], turn: [Math.PI, 0, 0], size: [1, 1, 0.5] }),
);

/** A page from his notebook, with a drawing of himself. */
const pageShape = () => join(
  piece(box(1.5, 1.9, 0.06), 0xfffdf4), ...[0.62, 0.42, -0.62].map((y) => piece(box(1.15, 0.05, 0.09), 0x9fc8ee, { at: [0, y, 0] })), piece(box(0.05, 1.9, 0.08), 0xf29a9a, { at: [-0.58, 0, 0] }),
  piece(ball(0.36, 1), 0xf6c244, { at: [0.05, -0.12, 0.03], size: [1, 0.9, 0.2] }), piece(ball(0.2, 1), 0xf6c244, { at: [0.36, 0.16, 0.03], size: [1, 1, 0.25] }), piece(cone(0.08, 0.2, 3), 0xf2695c, { at: [0.6, 0.14, 0.05], turn: [0, 0, -Math.PI / 2], size: [1, 1, 0.4] }),
  piece(ball(0.04, 0), 0x3a3a48, { at: [0.4, 0.2, 0.1] }), ...[-0.05, 0.15].map((x) => piece(box(0.04, 0.2, 0.08), 0xf2695c, { at: [x, -0.48, 0] })),
);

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
  // A dark egg with a burning fuse.
  bomb: () => join(
    egg(0x3b3347),
    piece(rod(0.17, 0.2, 0.2, 8), 0x8a7f9c, { at: [0, 0.8, 0] }),
    piece(rod(0.05, 0.05, 0.42, 5), 0xe8d3a0, { at: [0.12, 1.02, 0], turn: [0, 0, -0.6] }),
    piece(ball(0.17, 0), 0xffd23c, { at: [0.28, 1.22, 0] }), piece(ball(0.11, 0), 0xff5a1f, { at: [0.36, 1.36, 0] }),
  ),
  chili: () => join(
    ...[0, 1, 2, 3, 4].map((i) => piece(rod(0.36 - i * 0.075, 0.41 - i * 0.05, 0.42, 8), 0xe8241a, {
      at: [Math.sin(i * 0.42) * 0.42 - 0.2, 0.5 - i * 0.36, 0], turn: [0, 0, i * 0.24], size: [1, -1, 1],
    })),
    piece(ball(0.4, 1), 0x3f9e3a, { at: [-0.22, 0.74, 0], size: [1, 0.5, 1] }), piece(rod(0.06, 0.08, 0.5, 5), 0x3f9e3a, { at: [-0.3, 1.02, 0], turn: [0, 0, 0.3] }),
  ),
  boomerang: () => join(...[-1, 1].flatMap((side) => [
    piece(sheet([[0, -0.85, 0], [side * 0.45, -0.4, 0], [side * 1.25, 0.8, 0], [side * 0.8, 0.75, 0], [side * 0.15, 0.02, 0]]), side > 0 ? 0x1fc4a0 : 0x37e6c0),
    piece(rod(0.045, 0.045, 1.75, 4), 0xfffaf0, { at: [side * 0.5, 0, 0.03], turn: [0, 0, side * -0.62] }),
  ])),
  // His head, crowing.
  tilaok: () => join(
    piece(ball(0.55, 2), 0xfffaf0), piece(rod(0.42, 0.55, 0.6, 9), 0xfffaf0, { at: [-0.05, -0.6, 0] }),
    ...[-0.25, 0.02, 0.27].map((x, i) => piece(ball(0.2, 1), comb, { at: [x, 0.6 + (i === 1 ? 0.1 : 0), 0], size: [1, 1.25, 0.6] })),
    piece(cone(0.17, 0.55, 5), 0xf0932b, { at: [0.72, 0.17, 0], turn: [0, 0, -1.25] }), piece(cone(0.13, 0.42, 5), 0xf0932b, { at: [0.66, -0.13, 0], turn: [0, 0, -1.95] }),
    piece(ball(0.17, 1), comb, { at: [0.42, -0.45, 0], size: [0.8, 1.4, 0.7] }), ...[-1, 1].map((side) => piece(ball(0.09, 1), 0x1a120c, { at: [0.26, 0.13, side * 0.46] })),
    ...[0, 1].map((i) => piece(new THREE.TorusGeometry(0.42 + i * 0.32, 0.055, 4, 9, 1.3), 0xffd23c, { at: [0.95, 0.02, 0], turn: [0, 0, -0.65] })),
  ),
  // The lower half of a shell, with a zigzag edge.
  eggshell: () => join(
    piece(new THREE.SphereGeometry(0.85, 10, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xffe6d2),
    ...Array.from({ length: 10 }, (_, i) => piece(cone(0.27, 0.42, 3), 0xffe6d2, { at: [Math.cos(i * 0.628) * 0.76, 0.14, Math.sin(i * 0.628) * 0.76], turn: [0, -i * 0.628, 0], size: [0.3, 1, 1] })),
    ...[[0.5, -0.3, 0.6], [-0.4, -0.45, 0.6], [0.05, -0.18, 0.82]].map(([x, y, z]) => piece(ball(0.09, 0), 0xc98a5e, { at: [x, y, z] })),
  ),
  // Made of planks, on a stick.
  decoy: () => join(
    piece(box(0.95, 0.75, 0.6), 0xd3a066, { at: [0, -0.05, 0] }), piece(box(0.55, 0.55, 0.5), 0xe0b67c, { at: [0.32, 0.58, 0] }),
    piece(cone(0.14, 0.34, 4), 0xf0932b, { at: [0.72, 0.56, 0], turn: [0, 0, -Math.PI / 2] }), piece(box(0.3, 0.2, 0.12), comb, { at: [0.3, 0.94, 0] }),
    piece(box(0.5, 0.45, 0.08), 0xa06a3c, { at: [-0.1, 0, 0.35] }), piece(box(0.18, 0.55, 0.4), 0xa06a3c, { at: [-0.56, 0.25, 0], turn: [0, 0, 0.5] }),
    piece(rod(0.06, 0.06, 0.8, 5), 0x7a4c2e, { at: [0, -0.8, 0] }), piece(ball(0.07, 0), 0x1a120c, { at: [0.45, 0.66, 0.27] }),
  ),
  // An egg in a nest, that has begun to crack.
  hatch: () => join(
    egg(0xffc4e6), ...[0, 1, 2, 3].map((i) => piece(box(0.06, 0.24, 0.05), 0x8a3a6c, { at: [-0.2 + i * 0.13, 0.28, 0.56], turn: [0, 0, i % 2 ? 0.7 : -0.7] })),
    ...[0, 1, 2].map((i) => piece(new THREE.TorusGeometry(0.72 - i * 0.05, 0.13, 5, 12), i % 2 ? 0xd3a066 : 0xa06a3c, { at: [0, -0.62 + i * 0.16, 0], turn: [Math.PI / 2, 0, i] })),
  ),
  boots: () => join(...[-0.45, 0.45].flatMap((x) => [
    piece(box(0.5, 0.72, 0.55), 0x4fae1f, { at: [x, 0.52, -0.08] }), piece(box(0.5, 0.36, 0.95), 0x4fae1f, { at: [x, 0.22, 0.14] }), piece(box(0.56, 0.16, 0.6), CREAM, { at: [x, 0.86, -0.08] }),
    ...[0, 1, 2].map((i) => piece(new THREE.TorusGeometry(0.24, 0.055, 4, 10), 0xc9d4de, { at: [x, -0.08 - i * 0.24, 0.1], turn: [Math.PI / 2 + 0.25, 0, 0] })),
    piece(box(0.5, 0.1, 0.8), 0x2f6e14, { at: [x, -0.78, 0.1] }),
  ])),
  hook: () => join(
    piece(rod(0.09, 0.09, 1.1, 6), 0x9fb0c0, { at: [0, 0.05, 0] }), piece(new THREE.TorusGeometry(0.2, 0.07, 5, 10), 0x9fb0c0, { at: [0, 0.8, 0] }),
    ...[0, 1, 2].map((i) => join(
      piece(new THREE.TorusGeometry(0.42, 0.09, 5, 8, Math.PI), 0x9fb0c0, { at: [0.42, -0.5, 0], turn: [0, 0, Math.PI] }), piece(cone(0.17, 0.36, 5), 0xdfe9f2, { at: [0.84, -0.38, 0] }),
    ).rotateY(i * Math.PI * 2 / 3)),
    piece(new THREE.TorusGeometry(0.34, 0.09, 5, 12), 0xd3a066, { at: [0, 0.1, 0.2] }),
  ),
  // An egg of solid gold, on a cushion.
  egg: () => join(
    egg(0xffb300, 0, 1.05), piece(ball(0.2, 1), 0xfff3b8, { at: [-0.24, 0.35, 0.48], size: [0.7, 1.2, 0.5] }),
    piece(box(1.5, 0.4, 1.1), 0xc0224c, { at: [0, -0.92, 0] }), ...[-1, 1].map((side) => piece(ball(0.13, 0), 0xffe07a, { at: [side * 0.78, -0.92, 0.5] })),
  ),
  // A piñata, a star with paper tails.
  fiesta: () => join(
    piece(ball(0.45, 1), 0xffd23c),
    ...Array.from({ length: 5 }, (_, i) => {
      const angle = Math.PI / 2 + (i * Math.PI * 2) / 5;
      return join(
        piece(cone(0.3, 0.85, 6), [0xff4fd8, 0x2fd4ff, 0x7be86a, 0xff6a2b, 0xb27bff][i], { at: [Math.cos(angle) * 0.68, Math.sin(angle) * 0.68, 0], turn: [0, 0, angle - Math.PI / 2] }),
        piece(ball(0.11, 0), CREAM, { at: [Math.cos(angle) * 1.14, Math.sin(angle) * 1.14, 0] }),
      );
    }),
  ),
  // Speckled, with a question mark.
  balut: () => join(
    egg(0xdfe6bd), ...[[0.3, 0.55, 0.32], [-0.42, 0.1, 0.38], [0.45, -0.25, 0.35], [-0.2, -0.6, 0.35]].map(([x, y, z]) => piece(ball(0.11, 0), 0x7f9150, { at: [x, y, z] })),
    piece(new THREE.TorusGeometry(0.22, 0.075, 5, 10, Math.PI * 1.45), 0x4a3a7a, { at: [0, 0.24, 0.62], turn: [0, 0, -0.45 * Math.PI] }),
    piece(box(0.14, 0.24, 0.12), 0x4a3a7a, { at: [0, -0.1, 0.64] }), piece(ball(0.09, 0), 0x4a3a7a, { at: [0, -0.36, 0.62] }),
  ),
  // One door at the front of it, and another one inside.
  gun: () => join(
    piece(box(0.42, 0.5, 1.35), 0xf4f7fa, { at: [0, 0.2, 0], turn: [0, 0.7, 0] }), piece(box(0.3, 0.75, 0.36), 0x3a4450, { at: [-0.25, -0.38, -0.3], turn: [0.35, 0.7, 0] }),
    piece(new THREE.TorusGeometry(0.42, 0.11, 6, 18), 0xff8a1f, { at: [0.5, 0.2, 0.59], turn: [0, 0.7, 0] }), piece(new THREE.TorusGeometry(0.33, 0.09, 6, 18), 0x3fb4ff, { at: [-0.42, 0.2, -0.5], turn: [0, 0.7, 0] }),
    piece(ball(0.2, 1), 0xffc48a, { at: [0.5, 0.2, 0.59] }), piece(box(0.12, 0.14, 0.7), 0x3fb4ff, { at: [0.02, 0.52, 0.02], turn: [0, 0.7, 0] }),
  ),
  // Red hot already.
  rocket: () => join(
    piece(rod(0.34, 0.4, 1.15, 10), 0xff4a12), piece(rod(0.41, 0.41, 0.15, 10), 0xffd23c, { at: [0, 0.25, 0] }), piece(rod(0.43, 0.43, 0.15, 10), 0xffd23c, { at: [0, -0.3, 0] }),
    piece(cone(0.42, 0.7, 10), 0x5a1a12, { at: [0, 0.92, 0] }), ...[0, 1, 2].map((i) => piece(box(0.55, 0.5, 0.07), 0x5a1a12, { at: [0.45, -0.5, 0] }).rotateY(i * 2.1)),
    piece(cone(0.3, 0.7, 7), 0xffe27a, { at: [0, -0.92, 0], turn: [Math.PI, 0, 0] }),
  ),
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

/** What a bad balut does, for its little picture: stars around his head, and a weight. */
const AILING: Record<(typeof AILMENTS)[number], () => THREE.BufferGeometry> = {
  dizzy: () => join(...Array.from({ length: 11 }, (_, i) => piece(ball(0.13 + i * 0.012, 0), 0xf3e6ff, { at: [Math.cos(i * 0.95) * (0.1 + i * 0.1), Math.sin(i * 0.95) * (0.1 + i * 0.1), 0] }))),
  heavy: () => join(piece(rod(0.55, 0.95, 1.1, 4), 0x5b616b, { turn: [0, Math.PI / 4, 0] }), piece(new THREE.TorusGeometry(0.3, 0.1, 5, 12), 0xc9d0da, { at: [0, 0.75, 0] }), piece(box(0.7, 0.18, 0.2), CREAM, { at: [0, -0.05, 0.6] })),
};

/** Anything in the air that has a shape of its own. */
export type Shown = Power | 'coin' | 'firework' | (typeof AILMENTS)[number];
export const pickupShape = (kind: Shown): THREE.BufferGeometry => (
  kind === 'coin' ? coin() : kind === 'firework' ? rocket() : kind === 'dizzy' || kind === 'heavy' ? AILING[kind]() : EGGS[kind]());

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
  /** Powers get theirs when the first one turns up. */
  private readonly meshes: Partial<Record<Pickup['kind'], THREE.InstancedMesh>>;
  /** What makes a power stand out from a coin: a ring with rays, and a bubble. */
  private readonly halos: THREE.InstancedMesh;
  private readonly bubbles: THREE.InstancedMesh;
  private readonly cobs: THREE.InstancedMesh;
  private readonly make: (power: Power | 'ring' | 'page') => THREE.InstancedMesh;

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
    };
    this.make = (power) => make(power === 'ring' ? returnShape() : power === 'page' ? pageShape() : EGGS[power](), candy, 4);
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
      let mesh = this.meshes[kind];
      if (!mesh) {
        mesh = this.make(kind as Power | 'ring' | 'page');
        this.meshes[kind] = mesh;
        meshes.push(mesh);
      }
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

      color.setHex(kind === 'ring' ? RING_COLOR : POWER_COLORS[kind]);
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
