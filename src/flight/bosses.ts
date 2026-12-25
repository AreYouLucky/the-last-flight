import { type Rage, TUNING } from '../config.ts';
import type { Bar, Flyer } from './course.ts';
import { type Point, type Random, columns, spread, whereHeWas } from './around.ts';

export type Boss = 'eagle' | 'dragon' | 'medusa' | 'aliens' | 'yeti' | 'zeus' | 'poseidon' | 'nomads';

const { bosses, bounds } = TUNING;
const { ahead } = bosses;

/** What to call them: when they come, while they fight, when they get furious, and when they are beaten. */
export const BOSS_NAMES: Record<Boss, { comes: string; name: string; rages: string; beaten: string }> = {
  eagle: { comes: 'Giant eagle!', name: 'Eagle', rages: 'Furious eagle!', beaten: 'You beat the eagle!' },
  dragon: { comes: 'Dragon!', name: 'Dragon', rages: 'Furious dragon!', beaten: 'Dragon buried!' },
  medusa: { comes: 'Medusa!', name: 'Medusa', rages: 'Furious Medusa!', beaten: 'Back to hell!' },
  aliens: { comes: 'Alien invasion!', name: 'Aliens', rages: 'Furious aliens!', beaten: 'The aliens flee!' },
  yeti: { comes: 'Yeti!', name: 'Yeti', rages: 'Furious yeti!', beaten: 'The yeti fell in!' },
  zeus: { comes: 'Zeus!', name: 'Zeus', rages: 'Furious Zeus!', beaten: 'Zeus got zapped!' },
  poseidon: { comes: 'Poseidon!', name: 'Poseidon', rages: 'Furious Poseidon!', beaten: 'Poseidon gulped!' },
  nomads: { comes: 'Raft nomads!', name: 'Nomads', rages: 'Furious nomads!', beaten: 'The raft fell apart!' },
};

/** One attack: what comes at him, and from where. */
export interface Volley {
  bars: Bar[];
  flyers: Flyer[];
  /** Where the boss is while it attacks: one place for each eagle or flying saucer. */
  from: Point[];
  /** Times the normal distance to the next attack. */
  gap: number;
  /** It cannot get ready any faster than this, however angry it is. */
  leastGap?: number;
  /** Its look turns him to stone for a moment. */
  freezes?: boolean;
}

interface Situation {
  /** Counts the attacks, from 0. */
  turn: number;
  /** The way through, and the one before it. */
  x: number;
  y: number;
  before: Point;
  clearance: number;
  random: Random;
  /** How many eagles come at once. */
  eagles: 1 | 2;
  rage: Rage;
  /** It is nearly beaten, and does all it can. */
  furious: boolean;
}

/** Where the things it throws end up: `count` of them, or more if it is angry. */
function thrown(count: number, apart: number, space: number, { x, y, before, random, rage, furious }: Situation, tries?: number): Point[] {
  const more = rage.more + (furious ? 0.25 : 0);
  const aimed = rage.aims > 0 && random() < rage.aims ? whereHeWas(before, x, y, space) : [];
  return spread(Math.round(count * (1 + more)), apart * (1 - more / 4), x, y, space, random, tries, aimed);
}

const still = { weaveX: 0, weaveY: 0, often: 0, starts: ahead };

/** What the eagle does, in turn: throw feathers, or swoop at him. */
const EAGLE = ['feathers', 'feathers', 'swoop', 'feathers', 'swoop', 'feathers', 'swoop'] as const;
const EAGLE_SIZE = 1.7;

/** Where a second eagle ends its swoop: as far from the first as it can get, but never on the way through. */
function flank(first: Flyer, x: number, y: number, clearance: number, from: Point): Flyer {
  const space = clearance + EAGLE_SIZE + 0.7;
  const opposite = Math.atan2(y - first.y, x - first.x);
  const spots = [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8].map((aside) => (
    { x: x + Math.cos(opposite + aside) * space, y: y + Math.sin(opposite + aside) * space }
  ));
  const spot = spots.find((to) => Math.abs(to.x) < bounds.side + 1 && to.y > 1.5 && to.y < bounds.high + 1) ?? spots[0];
  return { ...first, ...spot, from };
}

/** The eagle itself. It aims at the last way through, so staying there is a bad idea. */
function swoop(x: number, y: number, clearance: number, from: Point, last: Point): Flyer {
  const space = clearance + EAGLE_SIZE + 0.7;
  const away = Math.hypot(last.x - x, last.y - y);
  // Straight up from the way through, if that is just where he was.
  const [wayX, wayY] = away < 0.1 ? [0, 1] : [(last.x - x) / away, (last.y - y) / away];
  const far = Math.max(space, away);
  return { look: 'eagle', r: EAGLE_SIZE, x: x + wayX * far, y: y + wayY * far, ...still, from };
}

const ATTACKS: Record<Boss, (situation: Situation) => Volley> = {
  eagle: (situation) => {
    const { turn, x, y, before, clearance, random, eagles } = situation;
    const swoops = EAGLE[turn % EAGLE.length] === 'swoop';
    const high = () => bounds.high - 1 - random() * 2;
    // Two eagles each keep to their own side of the canyon, and throw half of the feathers.
    const from = eagles === 2
      ? [{ x: -3 - random() * 3, y: high() }, { x: 3 + random() * 3, y: high() }]
      : [{ x: (random() * 2 - 1) * 5, y: high() }];
    const feathers = thrown(swoops ? 4 : 6, 2.2, clearance + 0.4 + 0.75, situation).map((spot, i): Flyer => (
      { look: 'feather', r: 0.4, ...spot, ...still, from: from[i % from.length] }
    ));
    const swooping = swoops ? [swoop(x, y, clearance, from[0], before)] : [];
    if (swoops && from[1]) swooping.push(flank(swooping[0], x, y, clearance, from[1]));
    // After a swoop it needs time to get in front of him again.
    return { bars: [], flyers: [...swooping, ...feathers], from, gap: swoops ? 2 : 1, leastGap: swoops ? 1.6 : 1 };
  },

  /** Eight fires at once. */
  dragon: (situation) => {
    const { clearance, random } = situation;
    const r = 0.55;
    const from = [{ x: (random() * 2 - 1) * 4, y: 11 + random() * 2 }];
    const flyers = thrown(8, 2.1, clearance + r + 0.7, situation, 600).map((spot): Flyer => (
      { look: 'fireball', r, ...spot, ...still, from: from[0] }
    ));
    return { bars: [], flyers, from, gap: 1.2 };
  },

  /** Snakes that wriggle through the air, and a look that turns him to stone. */
  medusa: (situation) => {
    const { clearance, random } = situation;
    const r = 0.45;
    const from = [{ x: (random() * 2 - 1) * 4, y: 9.5 + random() * 2.5 }];
    const flyers = thrown(6, 2.2, clearance + r + 1, situation, 200).map((spot): Flyer => ({
      look: 'snake', r, ...spot, weaveX: (random() < 0.5 ? -1 : 1) * 0.9, weaveY: 0.4, often: 0.22, starts: ahead, from: from[0],
    }));
    return { bars: [], flyers, from, gap: 1.35, leastGap: 1.25, freezes: true };
  },

  /** Three flying saucers. They shoot, and then burn the river with their rays. */
  aliens: (situation) => {
    const { turn, x, clearance, random, furious } = situation;
    const from = [-6, 0, 6].map((side) => ({ x: side + random() * 2 - 1, y: 11.5 + random() * 2.5 }));
    const rays = turn % 2 === 1 || furious ? columns('ray', x, clearance, random) : [];
    if (turn % 2 === 1 && !furious) return { bars: rays, flyers: [], from, gap: 1.1 };
    const flyers = thrown(7, 2, clearance + 0.4 + 0.75, situation, 200).map((spot, i): Flyer => (
      { look: 'laser', r: 0.4, ...spot, ...still, from: from[i % 3] }
    ));
    return { bars: rays, flyers, from, gap: 1.1 };
  },

  /** Throws its young, in high curves. */
  yeti: (situation) => {
    const { clearance, random } = situation;
    const r = 0.65;
    const from = [{ x: (random() * 2 - 1) * 4, y: 9 }];
    const flyers = thrown(6, 2.5, clearance + r + 1, situation, 200).map((spot): Flyer => (
      { look: 'yetimite', r, ...spot, ...still, arc: 2 + random() * 3, from: from[0] }
    ));
    return { bars: [], flyers, from, gap: 1.15 };
  },

  /** Zaps the river at random, or throws lightning at him. */
  zeus: (situation) => {
    const { x, clearance, random, furious } = situation;
    const r = 0.45;
    const from = [{ x: (random() * 2 - 1) * 5, y: 11 + random() * 2.5 }];
    const strikes = random() < 0.5;
    const bolts = strikes || furious ? columns('bolt', x, clearance, random) : [];
    if (strikes && !furious) return { bars: bolts, flyers: [], from, gap: 1.1 };
    const flyers = thrown(7, 2.1, clearance + r + 0.75, situation, 200).map((spot): Flyer => (
      { look: 'spark', r, ...spot, ...still, from: from[0] }
    ));
    return { bars: bolts, flyers, from, gap: 1.1 };
  },

  /** Makes the water burst, and whales of water leap out of it. */
  poseidon: (situation) => {
    const { turn, x, clearance, random, furious } = situation;
    const r = 1.5;
    const from = [{ x: (random() * 2 - 1) * 4, y: 6.5 }];
    const bursts = turn % 2 === 1 || furious ? columns('geyser', x, clearance, random) : [];
    if (turn % 2 === 1 && !furious) return { bars: bursts, flyers: [], from, gap: 1.15 };
    const flyers = thrown(3, 4.2, clearance + r + 0.8, situation, 400).map((spot): Flyer => (
      { look: 'whale', r, ...spot, ...still, starts: bosses.leap, arc: 1.5, from: { x: spot.x * 0.8, y: -5 } }
    ));
    return { bars: bursts, flyers, from, gap: 1.2 };
  },

  /** Throw nets from their raft, to catch him. */
  nomads: (situation) => {
    const { clearance, random } = situation;
    const r = 1;
    const from = [{ x: (random() * 2 - 1) * 4.5, y: 4.2 }];
    const flyers = thrown(5, 3, clearance + r + 0.8, situation, 300).map((spot): Flyer => (
      { look: 'net', r, ...spot, ...still, arc: 1.5 + random() * 2.5, from: from[0] }
    ));
    return { bars: [], flyers, from, gap: 1.15 };
  },
};

/** The angrier it is, the sooner it attacks again. Never sooner than he needs to reach the way through. */
export function attackOf(boss: Boss, situation: Situation): Volley {
  const volley = ATTACKS[boss](situation);
  return { ...volley, gap: Math.max(volley.leastGap ?? 1, 1 + (volley.gap - 1) * situation.rage.rest) };
}

/** Decides which boss comes when. */
export class Bosses {
  private readonly random: Random;
  /** The score at which the next one comes. */
  next: number = bosses.first;
  private bag: Boss[] = [];
  private last: Boss | null = null;

  constructor(random: Random) {
    this.random = random;
  }

  /** Every boss turns up once, in a random order, before any comes again. Never the same one twice in a row. */
  pick(): Boss {
    const { random } = this;
    if (this.bag.length === 0) this.bag = Object.keys(ATTACKS) as Boss[];
    const choices = this.bag.filter((boss) => boss !== this.last);
    const boss = choices[Math.floor(random() * choices.length)] ?? this.bag[0];
    this.bag = this.bag.filter((other) => other !== boss);
    this.last = boss;
    return boss;
  }

  /** Call when a fight is over. `worth` is how much more points are worth now, so the rest is as long as ever. */
  rest(score: number, worth: number): void {
    const { least, most } = bosses.rest;
    this.next = score + (least + this.random() * (most - least)) * worth;
  }
}

