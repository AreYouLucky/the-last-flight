import type * as THREE from 'three';
import { ball, cone, join, piece } from './shapes.ts';

/** A whale made of water, seen from the front: its nose points up, and its belly to him. */
export const whale = (): THREE.BufferGeometry => {
  const WATER = 0x3f9fd8;
  const DEEP = 0x2b78b8;
  const LIGHT = 0xc8f3ff;
  return join(
    piece(ball(1.25, 2), WATER, { size: [1, 1.45, 0.95] }),
    piece(ball(1.1, 1), LIGHT, { at: [0, 0.1, 0.3], size: [0.86, 1.4, 0.9] }),
    // The grooves in its throat.
    ...[-0.5, -0.25, 0, 0.25, 0.5].map((x) => piece(ball(0.09, 0), WATER, { at: [x, 0.45, 1.24 - Math.abs(x) * 0.32], size: [0.6, 9, 0.6] })),
    piece(cone(0.95, 2.6, 8), WATER, { at: [0, -2.2, -0.1], turn: [Math.PI, 0, 0] }),
    ...[-1, 1].flatMap((side) => [
      piece(ball(0.17, 1), 0xffffff, { at: [side * 0.98, 0.85, 0.5] }),
      piece(ball(0.1, 1), 0x10202e, { at: [side * 1.05, 0.87, 0.6] }),
      piece(ball(0.6, 1), DEEP, { at: [side * 1.5, -0.3, 0.1], size: [1.35, 0.5, 0.3], turn: [0, 0, side * -0.75] }),
      piece(ball(0.62, 1), DEEP, { at: [side * 0.62, -3.5, -0.1], size: [1.3, 0.55, 0.28], turn: [0, 0, side * 0.45] }),
      piece(ball(0.2, 0), 0xffffff, { at: [side * 1.35, -1.7, 0.3] }),
      piece(ball(0.13, 0), LIGHT, { at: [side * 1.7, -2.4, 0.1] }),
    ]),
    piece(ball(0.24, 0), 0xffffff, { at: [0.25, 2.1, 0.1] }),
    piece(ball(0.16, 0), LIGHT, { at: [-0.35, 2.3, 0] }),
  );
};
