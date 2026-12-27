import { type Rage, TUNING } from '../config.ts';
import type { Bar, Flyer } from './course.ts';
import { type Point, type Random, columns, spread, whereHeWas } from './around.ts';
import type { Power } from './pickups.ts';

export type Boss = 'eagle' | 'dragon' | 'medusa' | 'aliens' | 'yeti' | 'zeus' | 'poseidon' | 'nomads' | 'airship' | 'king' | 'queen' | 'witch' | 'rival';

const { bosses, bounds, strike } = TUNING;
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
  airship: { comes: 'Goblin airship!', name: 'Airship', rages: 'Furious goblins!', beaten: 'The airship popped!' },
  king: { comes: 'Piranha King!', name: 'Piranha King', rages: 'Furious king!', beaten: 'The king lost his bite!' },
  queen: { comes: 'Bat Swarm Queen!', name: 'Bat Queen', rages: 'Furious queen!', beaten: 'Lights out, queen!' },
  witch: { comes: 'Warp Witch!', name: 'Warp Witch', rages: 'Furious witch!', beaten: 'Lost in her own portal!' },
  rival: { comes: 'Rival Inventor!', name: 'Rival', rages: 'Furious rival!', beaten: 'You beat your rival!' },
};
/** The eagle has a second wind. */
export const STORM = { comes: 'Storm Eagle!', name: 'Storm Eagle' };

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
  /** A gust of wind to the left (-1) or right (1). */
  gust?: number;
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
  /** The eagle came back with a storm. */
  storm: boolean;
  /** The last power he took. His rival copies it. */
  copied?: Power;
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

/** The eagle itself, or another boss that comes close. It aims at the last way through, so staying there is a bad idea. */
function swoop(x: number, y: number, clearance: number, from: Point, last: Point, look: Flyer['look'] = 'eagle', r = EAGLE_SIZE): Flyer {
  const space = clearance + r + 0.7;
  const away = Math.hypot(last.x - x, last.y - y);
  // Straight up from the way through, if that is just where he was.
  const [wayX, wayY] = away < 0.1 ? [0, 1] : [(last.x - x) / away, (last.y - y) / away];
  const far = Math.max(space, away);
  return { look, r, x: x + wayX * far, y: y + wayY * far, ...still, from };
}

/** What his rival does with each power that he copies. Without one he throws his tools. */
type Copy = 'bombs' | 'fire' | 'blades' | 'rays' | 'clones' | 'dash' | 'shell';
const COPIES: Partial<Record<Power, Copy>> = {
  bomb: 'bombs', balut: 'bombs', egg: 'bombs', hatch: 'bombs', chili: 'fire', corn: 'fire', lantern: 'fire', boomerang: 'blades', sword: 'blades', magnet: 'blades',
  tilaok: 'rays', push: 'rays', golden: 'rays', fiesta: 'rays', slow: 'rays', clone: 'clones', decoy: 'clones', tiny: 'clones', rebirth: 'clones',
  rocket: 'dash', hook: 'dash', boots: 'dash', shield: 'shell', eggshell: 'shell',
};
export const copyOf = (power: Power | undefined): Copy | undefined => (power ? COPIES[power] : undefined);

const ATTACKS: Record<Boss, (situation: Situation) => Volley> = {
  eagle: (situation) => {
    const { turn, x, y, before, clearance, random, eagles, storm, furious } = situation;
    const swoops = EAGLE[turn % EAGLE.length] === 'swoop';
    const high = () => bounds.high - 1 - random() * 2;
    // Two eagles each keep to their own side of the canyon, and throw half of the feathers.
    const from = eagles === 2
      ? [{ x: -3 - random() * 3, y: high() }, { x: 3 + random() * 3, y: high() }]
      : [{ x: (random() * 2 - 1) * 5, y: high() }];
    const strikes = storm && !swoops && (furious || turn % 2 === 0);
    const feathers = thrown(swoops || strikes ? 4 : 6, 2.2, clearance + 0.4 + 0.75, situation).map((spot, i): Flyer => (
      { look: 'feather', r: 0.4, ...spot, ...still, from: from[i % from.length] }
    ));
    const swooping = swoops ? [swoop(x, y, clearance, from[0], before)] : [];
    if (swoops && from[1]) swooping.push(flank(swooping[0], x, y, clearance, from[1]));
    // After a swoop it needs time to get in front of him again.
    return {
      bars: strikes ? columns('bolt', x, clearance, random) : [], flyers: [...swooping, ...feathers], from,
      gap: swoops ? 2 : storm ? 1.15 : 1, leastGap: swoops ? 1.6 : 1, gust: storm ? (turn % 2 ? 1 : -1) : undefined,
    };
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

  /** Drops bombs from high up. Every third time it comes close, and its balloon can be popped. */
  airship: (situation) => {
    const { turn, x, y, before, clearance, random } = situation;
    const r = 0.6;
    const close = turn % 3 === 2;
    const from = [{ x: (random() * 2 - 1) * 5, y: 12.5 + random() * 1.5 }];
    const bombs = thrown(close ? 3 : 6, 2.6, clearance + r + 0.8, situation, 300).map((spot): Flyer => (
      { look: 'bomb', r, ...spot, ...still, arc: 1 + random() * 2, from: from[0] }
    ));
    const balloon = close ? [swoop(x, y, clearance, from[0], before, 'balloon', 1.9)] : [];
    return { bars: [], flyers: [...balloon, ...bombs], from, gap: close ? 2 : 1.15, leastGap: close ? 1.6 : 1 };
  },

  /** Leaps out of the river, where his shadow is, and his shoal with him. */
  king: (situation) => {
    const { x, y, before, clearance, random, rage, furious } = situation;
    const r = 1.7;
    const space = clearance + r + 0.6;
    const [spot] = [...whereHeWas(before, x, y, space), ...spread(1, 0, x, y, space, random, 300)];
    const kings = [{ ...spot }, ...(furious ? spread(2, 4.5, x, y, space, random, 300, [spot]).slice(1) : [])];
    const small = spread(kings.length + Math.round(4 * (1 + rage.more)), 2.7, x, y, clearance + 0.75, random, 300, kings).slice(kings.length);
    return {
      bars: [], from: [{ x: spot.x * 0.6, y: 2.2 }], gap: 1.2,
      flyers: [
        ...kings.map((at): Flyer => ({ look: 'king', r, ...at, ...still, starts: bosses.leap })),
        ...small.map((at): Flyer => ({ look: 'piranha', r: 0.6, ...at, ...still, starts: strike.piranhas })),
      ],
    };
  },

  /** Sends her swarm through the dark. */
  queen: (situation) => {
    const { clearance, random } = situation;
    const r = 0.4;
    const from = [{ x: (random() * 2 - 1) * 5, y: 9 + random() * 3.5 }];
    const flyers = thrown(8, 1.8, clearance + r + 1, situation, 300).map((spot): Flyer => (
      { look: 'bat', r, ...spot, ...still, weaveX: (random() < 0.5 ? -1 : 1) * 0.8, weaveY: 0.5, often: 0.2, from: from[0] }
    ));
    return { bars: [], flyers, from, gap: 1.2 };
  },

  /** Her shots come out of portals on both sides. */
  witch: (situation) => {
    const { clearance, random } = situation;
    const r = 0.45;
    const doors = [-1, 1].map((side) => ({ x: side * (6 + random() * 3), y: 4 + random() * 8 }));
    const flyers = thrown(6, 2.2, clearance + r + 0.8, situation, 300).map((spot, i): Flyer => (
      { look: 'hex', r, ...spot, ...still, arc: random() * 1.5, from: doors[i % 2] }
    ));
    return { bars: [], flyers, from: [{ x: (random() * 2 - 1) * 3.5, y: 9.5 + random() * 2.5 }, ...doors], gap: 1.3 };
  },

  /** Copies the last power that he took. */
  rival: (situation) => {
    const { turn, x, y, before, clearance, random, copied, furious } = situation;
    const copy = turn % 4 === 3 ? 'dash' : copyOf(copied);
    const high = () => 8 + random() * 5;
    const from = copy === 'clones' ? [{ x: random() * 2 - 1, y: high() }, { x: -6.5, y: high() }, { x: 6.5, y: high() }] : [{ x: (random() * 2 - 1) * 5, y: high() }];
    const shots = (look: Flyer['look'], r: number, count: number, more: Partial<Flyer> = {}, arc = 0) => (
      thrown(count, 2.1 + r, clearance + r + 0.8 + (more.weaveX ?? 0), situation, 300).map((spot, i): Flyer => (
        { look, r, ...spot, ...still, ...more, arc: arc * random(), from: from[i % from.length] }
      )));
    const bars = copy === 'rays' || (furious && copy !== 'dash') ? columns('ray', x, clearance, random) : [];
    const flyers = copy === 'rays' ? shots('spark', 0.45, 3)
      : copy === 'bombs' ? shots('bomb', 0.6, 5, {}, 3)
      : copy === 'fire' ? shots('fireball', 0.55, 7)
      : copy === 'blades' ? shots('blade', 0.45, 6, { weaveX: 0.8, often: 0.15 })
      : copy === 'clones' ? shots('blade', 0.45, 7)
      : copy === 'dash' ? [swoop(x, y, clearance, from[0], before, 'rival', 1.4), ...shots('blade', 0.45, 3)]
      : copy === 'shell' ? shots('blade', 0.45, 5) : shots('wrench', 0.5, 5, {}, 3);
    return { bars, flyers, from, gap: copy === 'dash' ? 2 : 1.15, leastGap: copy === 'dash' ? 1.6 : 1 };
  },
};

/** The angrier it is, the sooner it attacks again. Never sooner than he needs to reach the way through. */
export function attackOf(boss: Boss, situation: Situation): Volley {
  const volley = ATTACKS[boss](situation);
  return { ...volley, gap: Math.max(volley.leastGap ?? 1, 1 + (volley.gap - 1) * situation.rage.rest) };
}

export const BOSSES = Object.keys(ATTACKS) as Boss[];

/** All of them in a random order, for the boss rush. The rival waits until the end. */
export function lineUp(random: Random): Boss[] {
  const left = BOSSES.filter((boss) => boss !== 'rival');
  return [...Array.from({ length: left.length }, () => left.splice(Math.floor(random() * left.length), 1)[0]), 'rival'];
}

/** Decides which boss comes when. */
export class Bosses {
  private readonly random: Random;
  /** The score at which the next one comes. */
  next: number = bosses.first;
  private bag: Boss[] = [];
  private last: Boss | null = null;
  /** The rival waits until he has made a name for himself. */
  private met = false;

  constructor(random: Random) {
    this.random = random;
  }

  /** Every boss turns up once, in a random order, before any comes again. Never the same one twice in a row. */
  pick(score = 0): Boss {
    const { random } = this;
    if (!this.met && score >= bosses.rival) {
      this.met = true;
      this.last = 'rival';
      return 'rival';
    }
    if (this.bag.length === 0) this.bag = BOSSES.filter((boss) => this.met || boss !== 'rival');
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

