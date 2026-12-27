import * as THREE from 'three';
import { ball, box, cone, join, piece, rod, sheet } from './shapes.ts';

/** Who and what flies in the kitchen, the market, the traffic, the fiesta and the dream. Everything looks at him: along z. */

const DARK = 0x1c1420;
const STEEL = 0xc9d3dc;
const CREAM = 0xfff4dc;
const tau = Math.PI * 2;
const both = (make: (side: number) => THREE.BufferGeometry | THREE.BufferGeometry[]) => [-1, 1].flatMap(make);
const eyes = (x: number, y: number, z: number, r: number) => both((side) => [
  piece(ball(r, 1), 0xffffff, { at: [side * x, y, z] }), piece(ball(r * 0.52, 1), DARK, { at: [side * x * 0.9, y, z + r * 0.72] }),
]);

/** A cleaver-sized kitchen knife, blade down. */
export const knife = () => join(
  piece(box(0.72, 1.9, 0.09), 0xe6eef4, { at: [0, -0.15, 0] }), piece(cone(0.36, 0.7, 4), 0xe6eef4, { at: [0, -1.4, 0], turn: [Math.PI, 0, 0], size: [1.4, 1, 0.18] }),
  piece(box(0.12, 1.9, 0.11), 0xffffff, { at: [-0.34, -0.15, 0] }), piece(box(0.5, 0.2, 0.24), 0xf2b632, { at: [0, 0.88, 0] }),
  piece(box(0.36, 1.15, 0.26), 0xc0392b, { at: [0, 1.5, 0] }), ...[1.2, 1.55, 1.9].map((y) => piece(ball(0.08, 0), CREAM, { at: [0, y, 0.14] })),
);

/** A frying pan with an egg that looks back. */
export const pan = () => join(
  piece(rod(1.5, 1.3, 0.34, 20), 0x3a3f46, { turn: [Math.PI / 2, 0, 0] }), piece(rod(1.32, 1.32, 0.1, 20), 0x23262b, { at: [0, 0, 0.16], turn: [Math.PI / 2, 0, 0] }),
  piece(new THREE.TorusGeometry(1.48, 0.09, 6, 24), 0x7d8792, { at: [0, 0, 0.16] }),
  piece(box(0.4, 1.9, 0.24), 0xd63d2e, { at: [0, 2.35, 0] }), piece(ball(0.12, 0), DARK, { at: [0, 3, 0.13] }),
  ...[[0, 0, 0.85], [0.5, 0.35, 0.5], [-0.55, 0.2, 0.52], [0.15, -0.55, 0.5]].map(([x, y, r]) => piece(rod(r, r, 0.1, 12), 0xffffff, { at: [x, y, 0.24], turn: [Math.PI / 2, 0, 0] })),
  piece(ball(0.48, 2), 0xffb52a, { at: [0, 0, 0.32], size: [1, 1, 0.6] }), ...eyes(0.17, 0.1, 0.56, 0.13), piece(box(0.3, 0.07, 0.05), DARK, { at: [0, -0.2, 0.58] }),
);

/** A milkfish on a hook, on a long line. */
export const bangus = () => join(
  piece(ball(0.55, 2), 0xb9cbd8, { size: [0.75, 1.6, 0.6] }), piece(ball(0.42, 1), 0xf2f7fa, { at: [0, 0, 0.12], size: [0.75, 1.6, 0.6] }),
  piece(cone(0.55, 0.7, 3), 0x7f98ab, { at: [0, -1.05, 0], size: [1, 1, 0.25] }), ...both((side) => piece(cone(0.2, 0.5, 3), 0x7f98ab, { at: [side * 0.48, 0.05, 0], turn: [0, 0, side * 2], size: [1, 1, 0.3] })),
  ...both((side) => [piece(ball(0.14, 1), 0xffffff, { at: [side * 0.24, 0.52, 0.24] }), piece(ball(0.07, 0), DARK, { at: [side * 0.25, 0.52, 0.36] })]), piece(ball(0.1, 0), 0xe8745a, { at: [0, 0.32, 0.36], size: [1.4, 0.8, 0.5] }),
  piece(new THREE.TorusGeometry(0.2, 0.05, 5, 12), STEEL, { at: [0, 1.02, 0] }), piece(rod(0.03, 0.03, 26, 4), 0x4a4038, { at: [0, 14.2, 0] }),
);

/** An umbrella that got away. */
export const umbrella = () => join(
  ...Array.from({ length: 8 }, (_, i) => {
    const [a, b] = [(i / 8) * tau, ((i + 1) / 8) * tau];
    const point = (angle: number, far: number, y: number): [number, number, number] => [Math.cos(angle) * far, y, Math.sin(angle) * far];
    return piece(sheet([point(a, 0, 0.75), point(a, 0.8, 0.5), point(a, 1.35, -0.05), point(b, 1.35, -0.05), point(b, 0.8, 0.5)]), i % 2 ? CREAM : 0xe0402c);
  }),
  piece(rod(0.05, 0.05, 1.9, 5), 0x7a4c2e, { at: [0, -0.2, 0] }), piece(new THREE.TorusGeometry(0.18, 0.05, 5, 8, Math.PI), 0x7a4c2e, { at: [0.18, -1.15, 0], turn: [Math.PI, 0, 0] }), piece(cone(0.08, 0.3, 5), 0xf2b632, { at: [0, 0.9, 0] }),
);

/** The slipper that every child knows. */
export const tsinelas = () => join(
  piece(ball(0.5, 1), 0x2f9ad8, { at: [0, 0.4, 0], size: [0.85, 1, 0.22] }), piece(ball(0.42, 1), 0x2f9ad8, { at: [0, -0.45, 0], size: [0.85, 1, 0.26] }), piece(box(0.68, 0.9, 0.2), 0x2f9ad8),
  piece(ball(0.42, 1), 0xf4f7fa, { at: [0, 0.4, 0.05], size: [0.85, 1, 0.22] }), piece(ball(0.35, 1), 0xf4f7fa, { at: [0, -0.45, 0.05], size: [0.85, 1, 0.26] }), piece(box(0.56, 0.9, 0.2), 0xf4f7fa, { at: [0, 0, 0.04] }),
  ...both((side) => piece(box(0.12, 0.72, 0.12), 0xe0402c, { at: [side * 0.18, 0.25, 0.2], turn: [0, 0, side * 0.45] })), piece(ball(0.09, 0), 0xe0402c, { at: [0, 0.55, 0.2] }),
);

/** A jeepney with its horn, its horses and its lights. */
export const jeepney = () => join(
  piece(box(1.9, 1.05, 3.2), 0xd6dee6, { at: [0, -0.05, -0.7] }), piece(box(2.05, 0.22, 3.5), 0xe0402c, { at: [0, 0.98, -0.7] }), piece(box(1.8, 0.6, 3), 0x26323c, { at: [0, 0.62, -0.75] }),
  piece(box(1.7, 0.5, 0.1), 0x8fd3f0, { at: [0, 0.62, 0.8] }), piece(box(1.35, 0.75, 0.9), 0xe0402c, { at: [0, -0.2, 1.05] }), piece(box(1, 0.55, 0.1), 0xf4f7fa, { at: [0, -0.2, 1.52] }),
  ...[-0.36, -0.18, 0, 0.18, 0.36].map((x) => piece(box(0.06, 0.55, 0.12), 0x5d6b7a, { at: [x, -0.2, 1.55] })),
  piece(box(2.05, 0.22, 0.3), 0xf2b632, { at: [0, -0.66, 1.4] }), piece(box(1.5, 0.35, 0.12), 0xffd23c, { at: [0, 1.25, 0.95] }), piece(box(1.1, 0.1, 0.14), 0x2f7fd6, { at: [0, 1.25, 0.97] }),
  ...both((side) => [
    piece(ball(0.2, 1), 0xfff6c0, { at: [side * 0.66, -0.15, 1.42] }), piece(rod(0.42, 0.42, 0.3, 12), DARK, { at: [side * 0.85, -0.72, 0.95], turn: [0, 0, Math.PI / 2] }), piece(rod(0.42, 0.42, 0.3, 12), DARK, { at: [side * 0.85, -0.72, -1.6], turn: [0, 0, Math.PI / 2] }),
    piece(box(0.1, 0.35, 3), 0x2f9ad8, { at: [side * 0.96, 0.05, -0.7] }), piece(box(0.12, 0.12, 3), 0xffd23c, { at: [side * 0.97, -0.22, -0.7] }),
    // Little chrome horses on the hood.
    piece(ball(0.13, 1), 0xf6fafc, { at: [side * 0.4, 0.33, 1.2], size: [0.7, 0.9, 1.4] }), piece(ball(0.08, 0), 0xf6fafc, { at: [side * 0.4, 0.48, 1.35] }),
    // It has to stay in the air somehow.
    piece(sheet([[side * 0.95, 0.35, 0], [side * 1.75, 0.6, -0.2], [side * 1.75, 0.6, -0.9], [side * 0.95, 0.35, -1.2]]), 0xf2b632),
  ]),
);

/** A city bus, and it is late. */
export const bus = () => join(
  piece(box(2.7, 2.9, 5.4), 0xf2b632, { at: [0, 0.05, -1.6] }), piece(box(2.74, 0.5, 5.42), 0xc0392b, { at: [0, -0.75, -1.6] }), piece(box(2.35, 1.2, 0.1), 0x9adcf4, { at: [0, 0.55, 1.12] }), piece(box(0.08, 1.2, 0.14), DARK, { at: [0, 0.55, 1.13] }),
  piece(box(2.2, 0.42, 0.12), DARK, { at: [0, 1.36, 1.12] }), ...[-0.7, -0.35, 0, 0.35, 0.7].map((x) => piece(box(0.22, 0.2, 0.06), 0xffa62e, { at: [x, 1.36, 1.2] })),
  piece(box(2.8, 0.3, 0.3), 0x5d6b7a, { at: [0, -1.3, 1.1] }), piece(box(1.1, 0.3, 0.08), DARK, { at: [0, -0.95, 1.13] }),
  ...both((side) => [
    piece(ball(0.26, 1), 0xfff6c0, { at: [side * 1, -0.75, 1.1], size: [1, 1, 0.5] }), piece(box(0.12, 0.5, 0.2), DARK, { at: [side * 1.55, 0.75, 1.2] }), piece(rod(0.5, 0.5, 0.35, 12), DARK, { at: [side * 1.15, -1.45, 0.1], turn: [0, 0, Math.PI / 2] }), piece(rod(0.5, 0.5, 0.35, 12), DARK, { at: [side * 1.15, -1.45, -3.3], turn: [0, 0, Math.PI / 2] }),
    piece(box(0.1, 0.9, 4.6), 0x3a5a70, { at: [side * 1.35, 0.55, -1.6] }),
    piece(box(0.55, 0.12, 0.1), DARK, { at: [side * 0.62, 1.02, 1.2], turn: [0, 0, side * -0.3] }),
  ]),
);

export const trafficCone = () => join(
  piece(cone(0.42, 1.15, 10), 0xff6a1f, { at: [0, 0.08, 0] }), piece(rod(0.21, 0.29, 0.24, 10), 0xffffff, { at: [0, 0.1, 0] }), piece(box(0.95, 0.12, 0.95), 0xe0531a, { at: [0, -0.5, 0] }),
);

/** A fiesta rocket on a stick, flying along x. */
export const kwitis = () => join(
  piece(rod(0.24, 0.24, 1.1, 8), 0xe0402c, { at: [-0.55, 0, 0], turn: [0, 0, Math.PI / 2] }), piece(cone(0.32, 0.6, 8), 0xffd23c, { at: [0.25, 0, 0], turn: [0, 0, -Math.PI / 2] }), piece(rod(0.255, 0.255, 0.2, 8), 0x3fd0ff, { at: [-0.5, 0, 0], turn: [0, 0, Math.PI / 2] }),
  piece(box(2.6, 0.07, 0.07), 0xf0dcb0, { at: [-1.7, -0.22, 0] }), piece(cone(0.3, 1.5, 6), 0xffb52a, { at: [-1.75, 0, 0], turn: [0, 0, Math.PI / 2] }), piece(cone(0.17, 1.1, 5), 0xfff6c4, { at: [-1.55, 0, 0.1], turn: [0, 0, Math.PI / 2] }),
  ...[0, 1, 2, 3].map((i) => piece(ball(0.1, 0), i % 2 ? 0xffe07a : 0xff8a2e, { at: [-2.7 - i * 0.5, Math.sin(i * 2) * 0.25, Math.cos(i * 2) * 0.25] })),
);

/** A roast pig as a balloon, with an apple in its mouth. */
export const lechon = () => join(
  piece(ball(1.15, 2), 0xc8702e, { size: [1.05, 0.95, 1.2] }), piece(ball(0.78, 2), 0xd8843c, { at: [0, 0.1, 0.85] }), piece(rod(0.36, 0.4, 0.4, 12), 0xe89a58, { at: [0, 0, 1.55], turn: [Math.PI / 2, 0, 0] }),
  piece(ball(0.3, 1), 0xe0402c, { at: [0, -0.42, 1.5] }), piece(ball(0.1, 0), 0x4d9a34, { at: [0.1, -0.16, 1.62] }), ...both((side) => [
    piece(ball(0.07, 0), 0x6a3418, { at: [side * 0.13, 0.05, 1.77] }), piece(cone(0.3, 0.6, 4), 0xa9562a, { at: [side * 0.55, 0.85, 0.7], turn: [0.3, 0, side * -0.5], size: [1, 1, 0.4] }),
    piece(box(0.3, 0.07, 0.06), DARK, { at: [side * 0.32, 0.36, 1.5], turn: [0, 0, side * 0.25] }), ...[-0.5, 0.45].map((z) => piece(rod(0.2, 0.15, 0.6, 7), 0xa9562a, { at: [side * 0.62, -0.98, z], turn: [0, 0, side * 0.25] })),
  ]),
  // Crackling, and the string.
  ...[0, 1, 2].map((i) => piece(new THREE.TorusGeometry(1.1 - i * 0.08, 0.045, 4, 20), 0xe8a050, { at: [0, 0, -0.35 + i * 0.38], size: [1.04, 0.95, 1] })), piece(new THREE.TorusGeometry(0.22, 0.06, 5, 10), 0xa9562a, { at: [0, 0.35, -1.4] }), piece(rod(0.025, 0.025, 4.5, 4), 0xf4ead0, { at: [0, -3.3, 0] }),
);

export const paperPlane = () => join(
  ...both((side) => [piece(sheet([[0, 0.05, 1], [side * 1.05, 0.28, -0.85], [side * 0.14, 0, -0.75]]), 0xffffff), piece(sheet([[0, 0.05, 1], [side * 0.14, 0, -0.75], [0, -0.42, -0.7]]), 0xc9dcf0), piece(box(0.05, 0.05, 1.7), 0xf2695c, { at: [side * 0.55, 0.2, -0.05], turn: [0.06, side * -0.5, 0] })]),
);

/** A monster from under his bed, drawn in wax crayon. */
export const doodle = () => join(
  piece(ball(0.95, 1), 0x4a4a5a, { at: [0, 0, -0.1], size: [1.07, 1.07, 0.4] }), piece(ball(0.95, 1), 0x9a6be0, { size: [1, 1, 0.45] }), ...eyes(0.34, 0.28, 0.34, 0.25),
  piece(box(1, 0.34, 0.1), DARK, { at: [0, -0.34, 0.4] }), ...[-0.36, -0.12, 0.12, 0.36].map((x, i) => piece(cone(0.12, 0.24, 3), 0xffffff, { at: [x, i % 2 ? -0.26 : -0.42, 0.46], turn: [i % 2 ? Math.PI : 0, 0, 0] })),
  ...both((side) => [piece(cone(0.18, 0.6, 4), 0xf6c244, { at: [side * 0.5, 1, 0], turn: [0, 0, side * -0.35], size: [1, 1, 0.5] }), piece(box(0.8, 0.13, 0.1), 0x4a4a5a, { at: [side * 1.2, 0, 0], turn: [0, 0, side * 0.5] }), piece(ball(0.17, 0), 0x4a4a5a, { at: [side * 1.58, 0.2, 0] })]),
  ...[-0.5, 0, 0.5].map((x) => piece(box(0.09, 0.8, 0.08), 0xc9a6ff, { at: [x, -0.75, 0.3], turn: [0, 0, 0.3] })),
);

/** A pencil, flying along x. */
export const pencil = () => join(
  piece(rod(0.17, 0.17, 1.9, 6), 0xf6c244, { at: [-1.2, 0, 0], turn: [0, 0, Math.PI / 2] }), piece(cone(0.17, 0.45, 6), 0xf0d9b0, { at: [-0.05, 0, 0], turn: [0, 0, -Math.PI / 2] }), piece(cone(0.07, 0.2, 6), DARK, { at: [0.12, 0, 0], turn: [0, 0, -Math.PI / 2] }),
  piece(rod(0.18, 0.18, 0.2, 6), STEEL, { at: [-2.2, 0, 0], turn: [0, 0, Math.PI / 2] }), piece(rod(0.17, 0.17, 0.3, 6), 0xf59ab0, { at: [-2.42, 0, 0], turn: [0, 0, Math.PI / 2] }),
);

/** Himself, a few seconds ago, seen from behind. */
export const echo = () => join(
  piece(ball(0.5, 1), 0x9fe8ff, { size: [0.95, 0.95, 1.2] }), piece(ball(0.32, 1), 0xc4f4ff, { at: [0, 0.42, -0.5] }), ...[-0.1, 0.05, 0.2].map((z) => piece(ball(0.12, 0), 0x5cc8f4, { at: [0, 0.78 - Math.abs(z) * 0.3, -0.5 + z] })),
  ...both((side) => [piece(sheet([[side * 0.4, 0.1, -0.35], [side * 1.6, 0.35, -0.2], [side * 1.75, 0.3, 0.2], [side * 0.45, 0.05, 0.4]]), 0x7fdcff), piece(box(1.35, 0.06, 0.06), 0xffffff, { at: [side * 1.05, 0.26, -0.26], turn: [0, 0, side * 0.2] })]),
  piece(cone(0.3, 0.6, 5), 0x7fdcff, { at: [0, 0.2, 0.75], turn: [Math.PI / 2 - 0.5, 0, 0], size: [1, 1, 0.5] }),
);

/** Someone who throws things. The hands are at the origin. */
const thrower = (shirt: number, skin: number, more: THREE.BufferGeometry[]) => join(
  piece(ball(0.36, 1), skin, { at: [0, 0.45, 0] }), piece(rod(0.38, 0.5, 1.1, 8), shirt, { at: [0, -0.45, 0] }),
  ...both((side) => [piece(ball(0.05, 0), DARK, { at: [side * 0.13, 0.5, 0.33] }), piece(box(0.18, 0.05, 0.04), DARK, { at: [side * 0.14, 0.6, 0.34], turn: [0, 0, side * 0.4] }), piece(rod(0.1, 0.11, 0.8, 6), skin, { at: [side * 0.5, 0.05, 0.15], turn: [0.6, 0, side * (side > 0 ? 2.4 : 0.9)] }), piece(rod(0.13, 0.13, 0.5, 6), 0x3a4a63, { at: [side * 0.2, -1.2, 0] })]),
  piece(ball(0.1, 0), DARK, { at: [0, 0.32, 0.33], size: [1.2, 0.9, 0.5] }), ...more,
);

/** At the stall, in an apron and a straw hat, out of patience. */
export const vendor = () => thrower(0x3fa35a, 0xc98a5c, [
  piece(rod(0.12, 0.62, 0.3, 14), 0xe8c46a, { at: [0, 0.86, 0] }), piece(rod(0.62, 0.62, 0.05, 14), 0xd9b050, { at: [0, 0.71, 0] }), piece(box(0.55, 0.85, 0.12), CREAM, { at: [0, -0.45, 0.43] }), piece(box(0.3, 0.22, 0.05), 0xe0402c, { at: [0, -0.6, 0.51] }),
  piece(box(2.6, 1.1, 1.5), 0xa06a3c, { at: [0, -2, 0] }), ...[-0.9, -0.45, 0, 0.45, 0.9].map((x, i) => piece(ball(0.24, 1), i % 2 ? 0xffd23c : 0xe0402c, { at: [x, -1.4, 0.55] })), ...both((side) => piece(rod(0.12, 0.12, 9, 5), 0x7a5434, { at: [side * 1.2, -6.5, 0] })),
]);

/** Keeps the traffic moving, or tries to. */
export const enforcer = () => thrower(0x5fa8e0, 0xc98a5c, [
  piece(rod(0.4, 0.38, 0.22, 12), 0x223a5a, { at: [0, 0.78, 0] }), piece(box(0.5, 0.05, 0.35), 0x15243a, { at: [0, 0.68, 0.36] }), piece(ball(0.07, 0), 0xffd23c, { at: [0, 0.8, 0.4] }),
  piece(box(0.72, 0.85, 0.12), 0xc6ff3a, { at: [0, -0.35, 0.4] }), piece(box(0.74, 0.12, 0.14), 0xf4f7fa, { at: [0, -0.4, 0.41] }), piece(ball(0.06, 0), 0xe0402c, { at: [0, 0.3, 0.42] }),
  piece(rod(1, 1.1, 0.7, 14), 0xffc629, { at: [0, -1.8, 0] }), piece(rod(1.03, 1.08, 0.25, 14), DARK, { at: [0, -1.8, 0] }), piece(rod(0.35, 0.45, 9, 8), 0xb8b2a8, { at: [0, -6.6, 0] }),
]);

/** A teacher of drawing, drawn. */
export const artist = () => join(
  piece(ball(0.6, 1), 0x4a4a5a, { at: [0, 0.35, -0.08], size: [1.08, 1.08, 0.4] }), piece(ball(0.6, 1), 0xf6a9c4, { at: [0, 0.35, 0], size: [1, 1, 0.45] }), ...eyes(0.2, 0.45, 0.24, 0.16), piece(box(0.4, 0.08, 0.05), DARK, { at: [0, 0.12, 0.28] }),
  piece(cone(0.65, 1.3, 3), 0x4a4a5a, { at: [0, -0.75, -0.06], size: [1.1, 1.05, 0.2] }), piece(cone(0.65, 1.3, 3), 0x58a6e8, { at: [0, -0.75, 0], size: [1, 1, 0.24] }),
  ...both((side) => [piece(box(0.8, 0.09, 0.08), 0x4a4a5a, { at: [side * 0.62, -0.35, 0.1], turn: [0, 0, side * 0.7] }), piece(box(0.09, 0.6, 0.08), 0x4a4a5a, { at: [side * 0.2, -1.6, 0] })]), piece(ball(0.45, 1), 0xf2695c, { at: [0.1, 0.92, 0], size: [1.2, 0.35, 0.6] }), piece(ball(0.09, 0), 0xf2695c, { at: [0.1, 1.12, 0] }),
);

/** Colours of the crayons that close in front of him. */
export const WAX = [0xf2695c, 0xf6c244, 0x6cc36a, 0x58a6e8, 0xb07ad8, 0xf59a4a];
