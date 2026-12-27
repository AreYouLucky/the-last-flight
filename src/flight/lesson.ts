import { TUNING } from '../config.ts';
import type { Bar, Obstacle } from './course.ts';
import type { Pickup } from './pickups.ts';

/** What he learns before his very first flight, one thing after another. The last step is the real flight. */
export type Step = 'steer' | 'climb' | 'coins' | 'firework' | 'real';

/** The wall that only a firework gets him through. */
const BLOCKED = 375;

export const LESSON = {
  /** Metres from the cliff at which each step begins. */
  steps: [
    { step: 'steer', from: -Infinity }, { step: 'climb', from: 122 }, { step: 'coins', from: 192 },
    { step: 'firework', from: BLOCKED - 80 }, { step: 'real', from: BLOCKED + 45 },
  ] as const satisfies readonly { step: Step; from: number }[],
  blocked: BLOCKED,
  /** From here on everything counts. */
  metres: BLOCKED + 45,
  /** This close to the wall he slows down to this share of his speed, until the firework burns. */
  waits: 45,
  slow: 0.3,
} as const;

const WALL = 17;
const rock = (x: number, r: number): Bar => ({ look: 'rock', ax: x, ay: -2, bx: x, by: 23, r });
const log = (y: number): Bar => ({ look: 'log', ax: -WALL, ay: y, bx: WALL, by: y, r: 0.9 });
/** Trunks on top of each other, from the water up. */
const pile = (upTo: number) => Array.from({ length: Math.ceil(upTo / 1.9) }, (_, i) => log(0.9 + i * 1.9));

const coin = (at: number, x: number, y: number): Pickup => ({ kind: 'coin', at, x, y, to: { x, y } });

const plain = () => ({ flyers: [], strikes: 0, goblins: [] });

/** One wide gap on the left, a wall to climb over with coins behind it, and a wall without a way through. */
export function lesson(): Obstacle[] {
  return [
    {
      ...plain(), at: 115, path: { x: -5, y: 8 },
      bars: [rock(-11, 1.4), rock(1.2, 1.6), rock(4.4, 1.7), rock(7.7, 1.6), rock(10.8, 1.6)],
      // They show the way.
      pickups: [0.25, 0.5, 0.75, 1].map((share, i) => coin(78 + i * 9, -5 * share, 8)),
    },
    { ...plain(), at: 185, path: { x: 0, y: 12 }, bars: pile(8), pickups: [] },
    {
      ...plain(), at: BLOCKED, path: { x: 0, y: 8 }, bars: pile(TUNING.bounds.high + 3),
      pickups: Array.from({ length: 11 }, (_, i) => coin(202 + i * 8, 4.5 * Math.sin(i * 0.63), 11 - i * 0.3)),
    },
  ];
}
