import * as THREE from 'three';
import { ball, box, cone, hash, piece, rod } from './shapes.ts';

type Piece = THREE.BufferGeometry;
/** One stretch of a world. It repeats itself. `solid` is lit by the light, `bright` shines by itself. */
export interface Tile {
  length: number;
  solid: Piece[];
  bright: Piece[];
}

/** `many(12, (i, r) => …)`: `r(1)`, `r(2)` and so on are repeatable numbers from 0 to 1. */
export const many = (count: number, seed: number, make: (i: number, r: (n: number) => number) => Piece | Piece[]): Piece[] => (
  Array.from({ length: count }, (_, i) => make(i, (n) => hash(i * 13 + n, seed))).flat()
);
export const sideOf = (i: number) => (i % 2 ? 1 : -1);
const tau = Math.PI * 2;

/** He flies over the counter of a kitchen that is far too big for him. */
export function kitchen(): Tile {
  const length = 96;
  const along = (share: number) => -share * length;
  const middle = -length / 2;
  const [STEEL, DARK, WOOD, CREAM] = [0xc3ccd4, 0x2f3338, 0xa9683a, 0xfff4dc];
  const pot = (x: number, z: number, size: number, color: number) => [
    piece(rod(3 * size, 2.8 * size, 4 * size, 16), color, { at: [x, 2 * size - 0.9, z] }), piece(rod(3.15 * size, 3.15 * size, 0.35 * size, 16), STEEL, { at: [x, 4 * size - 0.9, z] }),
    ...[-1, 1].map((side) => piece(new THREE.TorusGeometry(0.75 * size, 0.2 * size, 5, 10), DARK, { at: [x, 3 * size - 0.9, z + side * 3.2 * size], turn: [Math.PI / 2, 0, 0] })),
  ];
  const vegetable = (i: number, r: (n: number) => number): Piece[] => {
    const [x, z] = [sideOf(i) * (12.5 + r(1) * 3), along((i + r(2)) / 14)];
    if (i % 4 === 0) return [piece(ball(1.7, 2), 0xe2452f, { at: [x, 0.4, z], size: [1.1, 0.9, 1.1] }), piece(cone(0.9, 0.4, 5), 0x4d9a34, { at: [x, 2, z] })];
    if (i % 4 === 1) return [piece(cone(0.9, 5.5, 8), 0xf08a2c, { at: [x, 0, z], turn: [0.2, r(3), Math.PI / 2] }), piece(ball(0.9, 0), 0x4d9a34, { at: [x + 2.9, 0.3, z] })];
    if (i % 4 === 2) return [piece(ball(1.5, 1), 0xd9a0c0, { at: [x, 0.2, z], size: [1, 1.1, 1] }), piece(cone(0.4, 1.2, 5), 0xe9d9b0, { at: [x, 2, z] })];
    return [piece(ball(1.3, 1), CREAM, { at: [x, 0.1, z], size: [1, 1.25, 1] }), piece(ball(1.3, 1), 0xe9c39a, { at: [x + 1.6, 0, z + 1.4], size: [1, 1.2, 1] })];
  };
  return {
    length,
    solid: [
      // A chequered counter, and tiles on the walls.
      ...many(48, 31, (i) => piece(box(8.5, 0.6, 7.9), (i + Math.floor(i / 4)) % 2 ? 0xf6e7c8 : 0x9cc7c0, { at: [(i % 4) * 8.5 - 12.75, -1.4, -(Math.floor(i / 4) + 0.5) * 8] })),
      ...[-1, 1].map((side) => piece(box(0.6, 26, length), side < 0 ? 0xe9d2a6 : 0xdfc598, { at: [side * 21, 11, middle] })),
      ...many(96, 32, (i, r) => piece(box(0.2, 3.7, 3.7), [0x7fb8b0, 0x8cc6bd, 0xf6ecd6][Math.floor(r(1) * 3)], { at: [sideOf(i) * 20.6, 2 + (Math.floor(i / 2) % 4) * 4, -(Math.floor(i / 8) + 0.5) * 8 + 2] })),
      // Cupboards above, with knobs.
      ...many(16, 33, (i) => {
        const [x, z] = [sideOf(i) * 18.6, -(Math.floor(i / 2) + 0.5) * 12];
        return [piece(box(4.4, 6, 11.4), i % 4 < 2 ? WOOD : 0x935730, { at: [x, 21.5, z] }), piece(box(0.3, 4.8, 9.6), 0xc58350, { at: [x - sideOf(i) * 2.2, 21.5, z] }), piece(ball(0.4, 1), 0xf2b632, { at: [x - sideOf(i) * 2.5, 19.8, z + 3.6] })];
      }),
      // Ladles and pans on a rail.
      ...[-1, 1].map((side) => piece(rod(0.16, 0.16, length, 6), STEEL, { at: [side * 15.5, 18, middle], turn: [Math.PI / 2, 0, 0] })),
      ...many(14, 34, (i, r) => {
        const [x, z] = [sideOf(i) * 15.5, along((Math.floor(i / 2) + 0.3 + r(1) * 0.4) / 7)];
        return i % 3 ? [piece(rod(0.14, 0.14, 4, 5), STEEL, { at: [x, 15.9, z] }), piece(ball(0.95, 1), STEEL, { at: [x, 13.6, z], size: [1, 0.8, 1] })]
          : [piece(box(0.5, 3.4, 0.3), DARK, { at: [x, 16.2, z] }), piece(rod(2, 2, 0.35, 16), 0x4a4f56, { at: [x, 12.8, z], turn: [Math.PI / 2, 0, 0] })];
      }),
      ...pot(-15.5, along(0.2), 1.15, 0xd63d2e), ...pot(15.8, along(0.66), 1.3, 0x3f8f92), ...pot(15.2, along(0.12), 0.8, 0xe3a62f),
      ...many(14, 35, vegetable),
      // The burners stand on a stove.
      ...[0.2, 0.66].map((share, i) => piece(box(9, 0.5, 11), DARK, { at: [sideOf(i) * 15.5, -1, along(share)] })),
      // Bottles as tall as houses.
      ...many(8, 36, (i, r) => {
        const [x, z, color] = [sideOf(i) * (16.5 + r(1)), along((i + 0.45) / 8), [0x3d7a3a, 0x7a2c1c, 0xe8c04a, 0xd9e4ea][i % 4]];
        return [piece(rod(1.2, 1.3, 6, 10), color, { at: [x, 1.8, z] }), piece(rod(0.45, 1.2, 1.6, 10), color, { at: [x, 5.6, z] }), piece(rod(0.5, 0.5, 1.2, 8), 0xd63d2e, { at: [x, 6.9, z] }), piece(rod(1.33, 1.33, 2.4, 10), CREAM, { at: [x, 1.8, z] })];
      }),
    ],
    bright: [
      ...[[-15.5, 0.2], [15.8, 0.66]].flatMap(([x, share]) => Array.from({ length: 12 }, (_, i) => piece(cone(0.45, 1.7, 5), i % 2 ? 0x54b8ff : 0xa6e4ff, { at: [x + Math.cos(i * tau / 12) * 3.9, -0.1, along(share) + Math.sin(i * tau / 12) * 3.9] }))),
      // The windows.
      ...many(3, 37, (i) => {
        const z = along((i + 0.5) / 3);
        return [piece(box(0.3, 9, 11), 0xfffbe6, { at: [20.5, 10.5, z] }), piece(box(0.5, 9.4, 0.5), WOOD, { at: [20.4, 10.5, z] }), piece(box(0.5, 0.5, 11.4), WOOD, { at: [20.4, 10.5, z] })];
      }),
      ...[0.25, 0.75].flatMap((share) => [piece(rod(0.6, 2.6, 1.6, 12), 0xd63d2e, { at: [0, 24.3, along(share)] }), piece(ball(1.2, 1), 0xfff0b8, { at: [0, 23.3, along(share)] })]),
    ],
  };
}

const TARPS = [0x2f7fd6, 0xd63d2e, 0x3fa35a, 0xf0a52e, 0x7a4fb8];

/** The wet market, early in the morning. */
export function palengke(): Tile {
  const length = 84;
  const along = (share: number) => -share * length;
  const middle = -length / 2;
  const [WOOD, POLE] = [0xa06a3c, 0x7a5434];
  return {
    length,
    solid: [
      piece(box(64, 0.6, length), 0x8f9490, { at: [0, -1.4, middle] }),
      ...many(24, 41, (_, r) => piece(rod(1 + r(1) * 1.8, 1 + r(1) * 1.8, 0.06, 9), 0xa9c2cc, { at: [(r(2) * 2 - 1) * 10, -1.07, along(r(3))], size: [1.6, 1, 1] })),
      ...many(14, 42, (i, r) => {
        const [side, z] = [sideOf(i), along((Math.floor(i / 2) + 0.5) / 7)];
        const x = side * 17;
        const goods = [[0xf2b632, 0xffd23c], [0xd63d2e, 0xe8644a], [0x5fae3c, 0x86c95a], [0xb8c4cf, 0x8fa3b5], [0xf08a2c, 0xf6a64c], [0x8a4fb0, 0xa56bca]][Math.floor(r(1) * 6)];
        return [
          // A table, a tarp above it, and what is for sale.
          piece(box(6, 2.4, 10.4), WOOD, { at: [x, 0, z] }), piece(box(6.3, 0.3, 10.8), 0xc58a54, { at: [x - side * 0.3, 1.3, z], turn: [0, 0, side * 0.12] }),
          piece(box(8.4, 0.22, 11), TARPS[(i + Math.floor(i / 2)) % 5], { at: [x + side * 0.4, 9.4, z], turn: [0, 0, side * 0.2] }),
          ...[-4.9, 4.9].map((at) => piece(rod(0.16, 0.16, 10.5, 5), POLE, { at: [x - side * 3, 4, z + at] })),
          ...Array.from({ length: 15 }, (_, k) => piece(ball(0.72, 0), goods[k % 2], { at: [x - side * (2.2 - (k % 3) * 1.4), 1.95 + (k % 3) * 0.32, z - 4 + Math.floor(k / 3) * 2] })),
          // Bananas, or more fish.
          ...(i % 2 ? [0, 1, 2, 3].map((k) => piece(ball(0.35, 0), 0xffd23c, { at: [x - side * 3 + Math.cos(k * 1.6) * 0.4, 6.7 - k * 0.35, z + 2 + Math.sin(k * 1.6) * 0.4], size: [0.8, 1.8, 0.8], turn: [0, 0, 0.4] }))
            : [-2, 0, 2].flatMap((k) => [piece(ball(0.42, 0), 0xa9bccb, { at: [x - side * 3.2, 6.4, z + k], size: [0.5, 2, 1] }), piece(cone(0.4, 0.6, 3), 0x8fa3b5, { at: [x - side * 3.2, 7.5, z + k], size: [0.4, 1, 1] })])),
          // A sign without words: just stripes, like a price.
          piece(box(0.15, 1.2, 2), 0xfff4dc, { at: [x - side * 3.35, 2.9, z - 3.5] }), piece(box(0.18, 0.2, 1.3), 0xd63d2e, { at: [x - side * 3.4, 3, z - 3.5] }),
        ];
      }),
      // Buildings behind the stalls.
      ...many(10, 43, (i, r) => piece(box(9, 13 + r(1) * 9, 16), [0xe3b27a, 0xc98a6a, 0xd9c49a, 0x9ab0a4][i % 4], { at: [sideOf(i) * 27, 6, along((Math.floor(i / 2) + 0.5) / 5)] })),
      ...many(18, 44, (i, r) => piece(box(1.8, 1.3, 1.6), i % 2 ? WOOD : 0x3f8f92, { at: [sideOf(i) * (12 + r(1) * 1.4), -0.45 + Number(r(3) > 0.6) * 1.35, along(r(2))], turn: [0, r(4), 0] })),
      // Wires across the street.
      ...[0.2, 0.55, 0.9].map((share) => piece(rod(0.05, 0.05, 40, 4), 0x33302c, { at: [0, 18.5, along(share)], turn: [0, 0, Math.PI / 2] })),
    ],
    bright: [
      ...many(14, 45, (i) => piece(ball(0.45, 1), 0xffe9a0, { at: [sideOf(i) * 13.6, 7.6, along((Math.floor(i / 2) + 0.5) / 7)] })),
      ...[0.2, 0.55, 0.9].flatMap((share) => [-12, -6, 0, 6, 12].map((x) => piece(ball(0.32, 1), 0xffe07a, { at: [x, 18.1, along(share)] }))),
    ],
  };
}

/** The widest road in the city, at five in the afternoon. */
export function edsa(): Tile {
  const length = 104;
  const along = (share: number) => -share * length;
  const middle = -length / 2;
  const CONCRETE = 0xb8b2a8;
  const car = (x: number, z: number, color: number, long: number, tall: number): Piece[] => [
    piece(box(2.7, tall, long), color, { at: [x, -0.4 + tall / 2, z] }), piece(box(2.4, tall * 0.55, long * 0.6), 0x2a3440, { at: [x, -0.4 + tall * 1.1, z] }), piece(box(2.3, 0.2, long * 0.62), color, { at: [x, -0.4 + tall * 1.4, z] }),
  ];
  const lights = many(26, 51, (i, r) => {
    const x = [-9.5, -5.7, -1.9, 1.9, 5.7, 9.5][i % 6];
    const z = along((Math.floor(i / 6) + 0.2 + r(1) * 0.5) / 5);
    return [-0.9, 0.9].map((off) => piece(ball(0.24, 0), x < 0 ? 0xff3a2a : 0xfff2b0, { at: [x + off, 0.4, z + 2.7] }));
  });
  return {
    length,
    solid: [
      piece(box(27, 0.6, length), 0x4f5157, { at: [0, -1.4, middle] }), piece(box(60, 0.5, length), 0x8f8a80, { at: [0, -1.7, middle] }),
      ...many(26, 51, (i, r) => car([-9.5, -5.7, -1.9, 1.9, 5.7, 9.5][i % 6], along((Math.floor(i / 6) + 0.2 + r(1) * 0.5) / 5), [0xd63d2e, 0xe9e4da, 0x2f7fd6, 0x33363c, 0xf2b632, 0x3fa35a, 0xb8c0c8][Math.floor(r(2) * 7)], 5, 1.25)),
      // The train runs along the road, on columns.
      ...many(7, 52, (i) => [piece(box(1.8, 13, 1.8), CONCRETE, { at: [-15.6, 5, along((i + 0.5) / 7)] }), piece(box(6.4, 1.1, 2.4), CONCRETE, { at: [-16.2, 11.4, along((i + 0.5) / 7)] })]),
      piece(box(6.6, 0.8, length), 0xa39c90, { at: [-16.4, 12.3, middle] }), ...[-1, 1].map((side) => piece(box(0.3, 1.1, length), CONCRETE, { at: [-16.4 + side * 3.1, 13.2, middle] })),
      ...[0.22, 0.42, 0.62].flatMap((share) => [piece(box(4.4, 4, 20), 0xe9eef2, { at: [-16.4, 15, along(share)] }), piece(box(4.5, 0.8, 20), 0x2f7fd6, { at: [-16.4, 13.8, along(share)] })]),
      // Offices, flats and hotels.
      ...many(18, 53, (i, r) => {
        const [x, z, tall] = [sideOf(i) * (25 + r(1) * 5), along((Math.floor(i / 2) + 0.5) / 9), 18 + r(2) * 30];
        return [
          piece(box(10, tall, 10), [0x8a98a8, 0xc9a58a, 0x9d8f9e, 0xd8cdb8][i % 4], { at: [x, tall / 2 - 2, z] }),
          ...Array.from({ length: Math.floor(tall / 4) }, (_, k) => piece(box(0.3, 1.4, 8.6), 0x3a4654, { at: [x - sideOf(i) * 5, 2 + k * 4, z] })),
        ];
      }),
      // Billboards, with a chicken who made it.
      ...[[17.5, 0.28], [17.5, 0.78]].flatMap(([x, share], i) => [
        piece(rod(0.5, 0.6, 14, 8), 0x5d6570, { at: [x, 5, along(share)] }), piece(box(0.6, 8, 13), 0x3a4048, { at: [x, 15, along(share)] }),
        piece(box(0.3, 7.2, 12.2), i ? 0xf2b632 : 0x3fb8c8, { at: [x - 0.3, 15, along(share)] }), piece(ball(2.1, 2), 0xfff4dc, { at: [x - 0.6, 14.6, along(share)], size: [0.2, 1, 1] }),
        piece(ball(0.7, 1), 0xd63d2e, { at: [x - 0.7, 16.9, along(share)], size: [0.3, 1, 1.4] }), piece(cone(0.5, 1.1, 5), 0xf0732b, { at: [x - 0.8, 14.8, along(share) + 2.3], turn: [Math.PI / 2, 0, 0], size: [0.4, 1, 1] }), piece(ball(0.28, 1), 0x1a120c, { at: [x - 1, 15.4, along(share) + 1], size: [0.5, 1, 1] }),
      ]),
      // A footbridge he flies under, and lamps.
      ...many(10, 54, (i) => [piece(rod(0.15, 0.2, 12, 5), 0x7a818a, { at: [sideOf(i) * 13.4, 4.8, along((Math.floor(i / 2) + 0.5) / 5)] }), piece(box(3, 0.2, 0.3), 0x7a818a, { at: [sideOf(i) * 12.2, 10.8, along((Math.floor(i / 2) + 0.5) / 5)] })]),
      piece(box(34, 1, 3.4), CONCRETE, { at: [0, 20.6, along(0.5)] }), ...[-1, 1].map((side) => piece(box(34, 1.3, 0.2), 0x3f8f92, { at: [0, 21.7, along(0.5) + side * 1.6] })),
    ],
    bright: [
      ...lights,
      ...many(40, 55, (i) => piece(box(0.22, 0.06, 2.6), 0xf4f0e4, { at: [[-7.6, -3.8, 3.8, 7.6][i % 4], -1.07, -(Math.floor(i / 4) + 0.5) * 10.4] })),
      piece(box(0.3, 0.06, length), 0xffc93c, { at: [-0.3, -1.07, middle] }), piece(box(0.3, 0.06, length), 0xffc93c, { at: [0.3, -1.07, middle] }),
      ...many(10, 54, (i) => piece(ball(0.5, 1), 0xffe9a8, { at: [sideOf(i) * 10.8, 10.6, along((Math.floor(i / 2) + 0.5) / 5)] })),
      ...many(60, 56, (i, r) => piece(box(0.4, 1.3, 1.1), r(4) > 0.5 ? 0xffe08a : 0xffc66a, { at: [sideOf(i) * (19.6 + r(1) * 0.3), 2 + Math.floor(r(2) * 5) * 4, along(r(3))] })),
    ],
  };
}

/** A star made of bamboo and paper, with two tails. */
const parol = (x: number, y: number, z: number, size: number, color: number): Piece[] => [
  ...Array.from({ length: 5 }, (_, i) => {
    const angle = Math.PI / 2 + (i / 5) * tau;
    return piece(cone(0.42 * size, 1.1 * size, 4), i % 2 ? color : 0xfff0a8, { at: [x + Math.cos(angle) * 0.72 * size, y + Math.sin(angle) * 0.72 * size, z], turn: [0, 0, angle - Math.PI / 2], size: [1, 1, 0.4] });
  }),
  piece(ball(0.45 * size, 1), 0xffffff, { at: [x, y, z], size: [1, 1, 0.6] }),
  ...[-0.6, 0.6].map((off) => piece(cone(0.16 * size, 1.2 * size, 4), color, { at: [x + off * size, y - 1.5 * size, z], turn: [Math.PI, 0, 0] })),
];
const FLAGS = [0xff4f6d, 0xffd23c, 0x3fd0ff, 0x7be86a, 0xff8a2e, 0xc06bff];

/** The night of the fiesta, high above the town. */
export function fiesta(): Tile {
  const length = 90;
  const along = (share: number) => -share * length;
  return {
    length,
    solid: [
      // The town far below, and its church.
      piece(box(140, 0.6, length), 0x2c3a4a, { at: [0, -9, -length / 2] }),
      ...many(44, 61, (i, r) => {
        const [x, z] = [(r(1) * 2 - 1) * 50, along(r(2))];
        const tall = 2 + r(3) * 2;
        return [piece(box(4, tall, 4), [0xd9b08a, 0xa9c0b0, 0xc98f8f][i % 3], { at: [x, -8.7 + tall / 2, z] }), piece(rod(0.1, 3.4, 1.7, 4), 0x9c4a3a, { at: [x, -8 + tall, z], turn: [0, Math.PI / 4, 0] })];
      }),
      piece(box(8, 7, 14), 0xe9dcc0, { at: [-22, -5.5, along(0.5)] }), piece(box(4, 13, 4), 0xe9dcc0, { at: [-22, -3, along(0.42)] }), piece(rod(0.1, 3, 3.4, 4), 0xb5563a, { at: [-22, 5.2, along(0.42)], turn: [0, Math.PI / 4, 0] }),
      // Bamboo arches with flags, tall enough to fly under.
      ...many(5, 62, (i) => {
        const z = along((i + 0.5) / 5);
        return [
          ...[-1, 1].flatMap((side) => [0, 1, 2, 3, 4].map((k) => piece(rod(0.26, 0.3, 6, 7), k % 2 ? 0x8fbf4a : 0x7aa93c, { at: [side * (15.5 - (k === 4 ? 1.2 : 0)), -5 + k * 5.9, z], turn: [0, 0, k === 4 ? side * 0.4 : 0] }))),
          piece(rod(0.06, 0.06, 28, 4), 0xf4ead0, { at: [0, 19.5, z], turn: [0, 0, Math.PI / 2] }),
        ];
      }),
      ...many(12, 63, (i, r) => piece(ball(2.6 + r(1) * 2.4, 1), 0x8f78c4, { at: [sideOf(i) * (20 + r(2) * 24), -3 + r(3) * 5, along(r(4))], size: [2, 0.5, 1.2] })),
    ],
    bright: [
      ...many(5, 62, (i) => Array.from({ length: 21 }, (_, k) => piece(cone(0.62, 1.5, 3), FLAGS[(k + i) % 6], { at: [-13 + k * 1.3, 18.6 - Math.sin((k / 20) * Math.PI) * 0.8, along((i + 0.5) / 5)], turn: [Math.PI, 0, 0], size: [1, 1, 0.12] }))),
      // More flags along both sides.
      ...many(40, 64, (i) => piece(cone(0.55, 1.4, 3), FLAGS[i % 6], { at: [sideOf(i) * 15.3, 13.5 - Math.abs(((i >> 1) % 4) - 1.5) * 0.5, along(((i >> 1) + 0.5) / 20)], turn: [Math.PI, Math.PI / 2, 0], size: [1, 1, 0.12] })),
      ...many(6, 65, (i) => parol(sideOf(i) * 13.6, 8 + (i % 3) * 2, along((i + 0.5) / 6), 1.5, FLAGS[i % 6])).flat(),
      ...many(50, 66, (_, r) => piece(box(0.6, 0.6, 0.6), r(1) > 0.4 ? 0xffd98a : 0xffb45a, { at: [(r(2) * 2 - 1) * 48, -7.4, along(r(3))] })),
    ],
  };
}

const CRAYONS = [0xf2695c, 0xf6c244, 0x6cc36a, 0x58a6e8, 0xb07ad8, 0xf59a4a];

/** What he drew when he was a chick, on paper as wide as the sky. */
export function nest(): Tile {
  const length = 88;
  const along = (share: number) => -share * length;
  const middle = -length / 2;
  /** Wobbly lines around a flat shape, like a drawing that stands up. */
  const outlined = (shape: Piece, color: number, at: [number, number, number], size: number): Piece[] => [
    piece(shape.clone(), 0x4a4a5a, { at: [at[0], at[1], at[2] - 0.12], size: [size * 1.09, size * 1.09, 0.06] }), piece(shape, color, { at, size: [size, size, 0.1] }),
  ];
  const tree = (x: number, z: number, size: number, color: number) => [
    piece(box(0.9 * size, 4 * size, 0.2), 0xa9683a, { at: [x, size - 1, z] }), ...outlined(ball(2.4, 1), color, [x, 4.4 * size - 1, z], size),
  ];
  const house = (x: number, z: number, color: number) => [
    piece(box(5.4, 4.4, 0.2), 0x4a4a5a, { at: [x, 0.9, z - 0.15] }), piece(box(5, 4, 0.3), color, { at: [x, 0.9, z] }), piece(cone(4, 3, 4), 0xf2695c, { at: [x, 4.4, z], size: [1, 1, 0.06] }),
    piece(box(1.1, 2, 0.4), 0xa9683a, { at: [x - 0.9, -0.1, z] }), piece(box(1.1, 1.1, 0.4), 0x9ad4f6, { at: [x + 1.2, 1.4, z] }),
  ];
  return {
    length,
    solid: [
      piece(box(90, 0.4, length), 0xfffaf0, { at: [0, -1.4, middle] }),
      // Crayons stand along the way like trees.
      ...many(16, 71, (i, r) => {
        const [x, z, tall] = [sideOf(i) * (14.5 + r(1) * 1.5), along((Math.floor(i / 2) + 0.5) / 8), 9 + r(2) * 9];
        const color = CRAYONS[i % 6];
        return [piece(rod(1, 1, tall, 10), color, { at: [x, tall / 2 - 1.5, z] }), piece(cone(1, 1.9, 10), color, { at: [x, tall - 0.6, z] }), ...[0.12, 0.8].map((at) => piece(rod(1.04, 1.04, 0.4, 10), 0x3a3a48, { at: [x, tall * at - 1.5, z] }))];
      }),
      ...many(12, 72, (i, r) => tree(sideOf(i) * (20 + r(1) * 11), along((i + r(2)) / 12), 1 + r(3) * 0.6, i % 3 ? 0x86d07a : 0xf6a9c4)).flat(),
      ...house(-22, along(0.3), 0xffe08a), ...house(23, along(0.75), 0xa9dcf6),
      // Hills like camel humps.
      ...many(8, 73, (i, r) => outlined(ball(1, 2), [0xb7e39a, 0x9fd8c4][i % 2], [sideOf(i) * (38 + r(1) * 8), -3, along((i + 0.5) / 8)], 10 + r(2) * 5)).flat(),
      ...many(10, 74, (i, r) => [-1.3, 0, 1.3].flatMap((off, k) => outlined(ball(1.4, 1), 0xffffff, [sideOf(i) * (17 + r(1) * 18) + off * 1.3, 17 + r(2) * 9 + (k === 1 ? 0.6 : 0), along(r(3)) + k * 0.05], 1.2))).flat(),
    ],
    bright: [
      // The lines of his notebook.
      ...many(22, 75, (i) => piece(box(90, 0.05, 0.14), 0x9fc8ee, { at: [0, -1.16, -(i + 0.5) * 4] })), piece(box(0.2, 0.05, length), 0xf29a9a, { at: [-9, -1.15, middle] }),
      // Stars, hearts and birds like the letter V.
      ...many(16, 76, (i, r) => {
        const [x, y, z] = [sideOf(i) * (13 + r(1) * 16), 9 + r(2) * 14, along(r(3))];
        return i % 2 ? Array.from({ length: 5 }, (_, k) => piece(cone(0.4, 1, 3), 0xffcf3c, { at: [x + Math.cos(k * tau / 5 + Math.PI / 2) * 0.6, y + Math.sin(k * tau / 5 + Math.PI / 2) * 0.6, z], turn: [0, 0, k * tau / 5], size: [1, 1, 0.2] }))
          : [-1, 1].map((side) => piece(box(1.5, 0.2, 0.1), 0x4a4a5a, { at: [x + side * 0.65, y, z], turn: [0, 0, side * 0.5] }));
      }),
    ],
  };
}

/** Something is wrong here. */
export function glitch(): Tile {
  const length = 80;
  const along = (share: number) => -share * length;
  const middle = -length / 2;
  const NEON = [0xff3df0, 0x3df5ff, 0xf6ff4a, 0x7a5cff];
  return {
    length,
    solid: [
      piece(box(90, 0.4, length), 0x0c0a24, { at: [0, -1.5, middle] }),
      ...many(30, 81, (i, r) => {
        const size = 1.6 + r(1) * 5;
        return piece(box(size, size * (0.6 + r(5) * 2), size), [0x241a5c, 0x1b2a6a, 0x3a1a5e][i % 3], { at: [sideOf(i) * (16 + r(2) * 18), r(3) * 20, along(r(4))] });
      }),
    ],
    bright: [
      // A grid on the floor.
      ...many(16, 82, (i) => piece(box(90, 0.06, 0.12), 0xff3df0, { at: [0, -1.25, -(i + 0.5) * 5] })), ...many(19, 83, (i) => piece(box(0.12, 0.06, length), 0xa03af0, { at: [(i - 9) * 5, -1.25, middle] })),
      // Edges of blocks, and pixels that came loose.
      ...many(26, 84, (i, r) => {
        const [x, y, z, size] = [sideOf(i) * (14.5 + r(1) * 9), 1 + r(2) * 18, along(r(3)), 1 + r(4) * 2.4];
        return [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [
          piece(box(size * 2, 0.12, 0.12), NEON[i % 4], { at: [x, y + a * size, z + b * size] }), piece(box(0.12, size * 2, 0.12), NEON[i % 4], { at: [x + a * size, y, z + b * size] }), piece(box(0.12, 0.12, size * 2), NEON[i % 4], { at: [x + a * size, y + b * size, z] }),
        ]));
      }),
      ...many(70, 85, (i, r) => piece(box(0.35 + r(5), 0.35, 0.35), NEON[Math.floor(r(1) * 4)], { at: [sideOf(i) * (12.5 + r(2) * 22), r(3) * 24, along(r(4))] })),
    ],
  };
}
