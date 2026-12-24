import { TUNING } from '../config.ts';

type Random = () => number;

interface Point {
  x: number;
  y: number;
}

/** The powers that come in eggs. */
export type Power = 'push' | 'clone' | 'rebirth';

/** Something good in the air: fly through it to take it. */
export interface Pickup extends Point {
  kind: 'coin' | 'firework' | 'gush' | Power;
  at: number;
  /** Where a gush of wind throws him: the next way through. */
  to: Point;
}

/** How close he has to come. Generous, so a near miss still counts. */
export const PICKUP_REACH = { coin: 1.5, firework: 1.7, gush: 2.4, push: 1.7, clone: 1.7, rebirth: 1.7 } as const;

const { bounds, pickups } = TUNING;
/** Pickups keep this far from the obstacles before and after them. */
const ROOM = 9;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Fills the space between two obstacles, given the way through each of them. */
export function pickupsBetween(from: Point & { at: number }, to: Point & { at: number }, random: Random): Pickup[] {
  /** A point on the way from one opening to the next. `t` runs from 0 to 1. */
  const along = (t: number, aside: Point): Point & { at: number } => {
    const eased = t * t * (3 - 2 * t);
    return {
      at: from.at + ROOM + (to.at - from.at - ROOM * 2) * t,
      x: clamp(from.x + (to.x - from.x) * eased + aside.x, -bounds.side + 1, bounds.side - 1),
      y: clamp(from.y + (to.y - from.y) * eased + aside.y, bounds.low + 0.8, bounds.high - 0.8),
    };
  };
  const target = { x: to.x, y: to.y };
  const roll = random();
  const aside = (most: number) => ({ x: (random() * 2 - 1) * most, y: (random() * 2 - 1) * most });

  if (roll < pickups.coins) {
    // Usually the trail shows the way. Sometimes it bulges out, for those who dare.
    const bulge = random() < 0.35 ? aside(5) : { x: 0, y: 0 };
    const count = pickups.coinsInTrail;
    return Array.from({ length: count }, (_, i) => {
      const t = i / (count - 1);
      const out = Math.sin(t * Math.PI);
      return { kind: 'coin', to: target, ...along(t, { x: bulge.x * out, y: bulge.y * out }) };
    });
  }
  if (roll > 1 - pickups.eggs) {
    const which = random();
    const kind = which < pickups.push ? 'push' : which < pickups.push + pickups.clone ? 'clone' : 'rebirth';
    return [{ kind, to: target, ...along(0.5, aside(2.5)) }];
  }
  if (roll < pickups.coins + pickups.fireworks) return [{ kind: 'firework', to: target, ...along(0.5, aside(3)) }];
  if (roll < pickups.coins + pickups.fireworks + pickups.gushes) return [{ kind: 'gush', to: target, ...along(0.2, aside(2.5)) }];
  return [];
}
