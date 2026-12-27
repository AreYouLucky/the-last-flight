import { type Stage, TUNING } from '../config.ts';
import type { Portal } from './portals.ts';

type Random = () => number;

interface Point {
  x: number;
  y: number;
}

/** The powers that last for some seconds, and only do something good. */
export const TIMED = ['slow', 'magnet', 'golden', 'tiny', 'corn', 'lantern', 'chili', 'boots', 'egg', 'fiesta'] as const;
export type Timed = (typeof TIMED)[number];
/** What a bad balut does to him. */
export const AILMENTS = ['dizzy', 'heavy'] as const;
/** Everything that lasts for some seconds. */
export const LASTING = [...TIMED, ...AILMENTS] as const;
export type Lasting = (typeof LASTING)[number];
/** What he holds until the player presses the round button. */
export const ITEMS = ['bomb', 'boomerang', 'tilaok', 'decoy', 'hook', 'rocket', 'gun'] as const;
export type Item = (typeof ITEMS)[number];
/** What he keeps until it saves him. */
export const KEPT = ['eggshell', 'hatch'] as const;
export type Kept = (typeof KEPT)[number];
/** What he carries until the player presses its button. */
export const CARRIED = ['sword', 'shield'] as const;
export type Carried = (typeof CARRIED)[number];
export const POWERS = ['push', 'clone', 'rebirth', 'balut', ...KEPT, ...ITEMS, ...CARRIED, ...TIMED] as const;
export type Power = (typeof POWERS)[number];

export const isTimed = (kind: string): kind is Timed => (TIMED as readonly string[]).includes(kind);
export const isCarried = (kind: string): kind is Carried => (CARRIED as readonly string[]).includes(kind);
export const isPower = (kind: string): kind is Power => (POWERS as readonly string[]).includes(kind);
export const isItem = (kind: string): kind is Item => (ITEMS as readonly string[]).includes(kind);
export const isKept = (kind: string): kind is Kept => (KEPT as readonly string[]).includes(kind);

/** What to call each one when he gets it. */
export const POWER_NAMES: Record<Power | (typeof AILMENTS)[number], string> = {
  push: 'Push all!', clone: 'Clones!', rebirth: '+1 heart', balut: 'Mystery balut!', eggshell: 'Eggshell shield!', hatch: 'Second hatch!',
  bomb: 'Egg bomb!', boomerang: 'Boomerang feather!', tilaok: 'Tilaok!', decoy: 'Decoy chick!', hook: 'Grappling hook!', rocket: 'Overheated rocket!', gun: 'Portal gun!',
  sword: 'Sword!', shield: 'Shield!', slow: 'Slow-mo goggles!', magnet: 'Coin magnet!', golden: 'Double points!', tiny: 'Tiny chick!',
  corn: 'Corn cannon!', lantern: 'Lantern!', chili: 'Sili breath!', boots: 'Spring boots!', egg: 'Golden egg!', fiesta: 'Fiesta mode!',
  dizzy: 'Dizzy!', heavy: 'So heavy!',
};

/** What can come out of a balut, good and bad. */
const GOOD = ['slow', 'magnet', 'golden', 'tiny', 'corn', 'chili', 'boots', 'egg', 'fiesta', 'rebirth', 'eggshell', 'clone', 'push'] as const;
/** What a balut does. `roll` runs from 0 to 1. */
export function crack(roll: number): Exclude<Power, 'balut'> | (typeof AILMENTS)[number] {
  const { good } = TUNING.balut;
  const from = roll < good ? GOOD : AILMENTS;
  const share = roll < good ? roll / good : (roll - good) / (1 - good);
  return from[Math.min(from.length - 1, Math.floor(share * from.length))];
}

/** Picks a power, but not the `last` one again. `roll` runs from 0 to 1. */
export function powerFor(roll: number, dark: boolean, last?: Power): Power {
  const { powerShares } = TUNING;
  const choices = POWERS.filter((power) => power !== last && (power !== 'lantern' || dark));
  let left = roll * choices.reduce((sum, power) => sum + powerShares[power], 0);
  return choices.find((power) => (left -= powerShares[power]) < 0) ?? 'push';
}

/** Something good in the air: fly through it to take it. */
export interface Pickup extends Point {
  kind: 'coin' | 'firework' | 'gush' | 'portal' | 'ring' | 'page' | Power;
  at: number;
  /** Where a gush of wind throws him: the next way through. */
  to: Point;
  /** Where a portal leads, and true once it is announced. */
  portal?: Portal;
  seen?: boolean;
  /** Decides what is in a balut, from 0 to 1. */
  roll?: number;
}

/** How close he has to come. Generous, so a near miss still counts. */
export const reachFor = (kind: Pickup['kind']): number => (kind === 'coin' ? 1.5 : kind === 'gush' || kind === 'portal' || kind === 'ring' ? 2.4 : 1.7);

const { bounds, pickups } = TUNING;
/** Pickups keep this far from the obstacles before and after them. */
const ROOM = 9;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** A point on the way from one opening to the next. `t` runs from 0 to 1. */
function along(from: Point & { at: number }, to: Point & { at: number }, t: number, aside: Point): Point & { at: number } {
  const eased = t * t * (3 - 2 * t);
  return {
    at: from.at + ROOM + (to.at - from.at - ROOM * 2) * t,
    x: clamp(from.x + (to.x - from.x) * eased + aside.x, -bounds.side + 1, bounds.side - 1),
    y: clamp(from.y + (to.y - from.y) * eased + aside.y, bounds.low + 0.8, bounds.high - 0.8),
  };
}

/** A row of coins from one opening to the next. It can bulge out on the way. */
export function coinTrail(from: Point & { at: number }, to: Point & { at: number }, bulge: Point = { x: 0, y: 0 }): Pickup[] {
  const count = pickups.coinsInTrail;
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const out = Math.sin(t * Math.PI);
    return { kind: 'coin', to: { x: to.x, y: to.y }, ...along(from, to, t, { x: bulge.x * out, y: bulge.y * out }) };
  });
}

/** A power halfway between two obstacles, close to the way. */
export function powerBetween(from: Point & { at: number }, to: Point & { at: number }, random: Random, kind: Power): Pickup {
  const aside = { x: (random() * 2 - 1) * 2.5, y: (random() * 2 - 1) * 2.5 };
  return { kind, to: { x: to.x, y: to.y }, roll: random(), ...along(from, to, 0.5, aside) };
}

/**
 * Fills the space between two obstacles, given the way through each of them. The stage
 * decides how often fireworks turn up.
 */
export function pickupsBetween(from: Point & { at: number }, to: Point & { at: number }, random: Random, { rescues }: Pick<Stage, 'rescues'>): Pickup[] {
  const target = { x: to.x, y: to.y };
  const roll = random();
  const aside = (most: number) => ({ x: (random() * 2 - 1) * most, y: (random() * 2 - 1) * most });

  if (roll < pickups.coins) {
    // Usually the trail shows the way. Sometimes it bulges out, for those who dare.
    return coinTrail(from, to, random() < 0.35 ? aside(5) : undefined);
  }

  if (roll < pickups.coins + pickups.fireworks * rescues) return [{ kind: 'firework', to: target, ...along(from, to, 0.5, aside(3)) }];
  if (roll >= pickups.coins + pickups.fireworks && roll < pickups.coins + pickups.fireworks + pickups.gushes) return [{ kind: 'gush', to: target, ...along(from, to, 0.2, aside(2.5)) }];
  return [];
}
