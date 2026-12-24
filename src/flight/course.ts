import { TUNING } from '../config.ts';
import type { Handling } from './equipment.ts';
import { type Pickup, pickupsBetween } from './pickups.ts';
import { CALM, type Trouble } from './weather.ts';

export type Look = 'rock' | 'log' | 'branch' | 'bolt';

/** A round bar standing across the flight path: from (ax, ay) to (bx, by), `r` thick. */
export interface Bar {
  look: Look;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  r: number;
  /** On fire. Only for show: the flames don't reach further than the bar. */
  burning?: boolean;
}

/** An animal, an arrow or a burning log. It moves, and is at (x, y) at the moment he reaches it. */
export interface Flyer {
  look: 'bird' | 'bat' | 'blaze' | 'piranha' | 'arrow' | 'feather' | 'eagle';
  x: number;
  y: number;
  r: number;
  /** How far it weaves to each side and up, and how often for each metre he comes closer. */
  weaveX: number;
  weaveY: number;
  often: number;
  /** How far it flies sideways for each metre he comes closer. */
  dash?: number;
  /** A piranha leaps out of the water, and an arrow or feather is shot, when he is this many metres away. */
  starts?: number;
  /** Where an arrow or a feather is shot from, and where the eagle starts to swoop. */
  from?: { x: number; y: number };
}

export interface Obstacle {
  /** Distance from the cliff. */
  at: number;
  /** A point he can always steer to from the previous obstacle's `path`. */
  path: { x: number; y: number };
  bars: Bar[];
  flyers: Flyer[];
  /** How many metres before he gets here it makes its move, and true once it has. */
  strikes: number;
  struck?: boolean;
  /** Archers on their watchtowers. They only shoot: he can't reach them. */
  goblins: { x: number; y: number }[];
  /** Part of the eagle's attack, with the number of attacks still to come after this one. */
  eagle?: { left: number };
  /** Set on the first of its kind, to announce it. */
  debut?: string;
  /** True if it already cost him a clone. It can't hurt him twice. */
  passed?: boolean;
  /** Seconds since it was pushed out of the way, if it was. */
  pushed?: number;
  /** What there is to collect on the way here. */
  pickups: Pickup[];
}

/** Where a piranha waits, under the water. */
const DEEP = -2;

/** Where a flyer is when he still has `ahead` metres to go. */
export function flyerAt(flyer: Flyer, ahead: number): { x: number; y: number } {
  const { x, y, weaveX, weaveY, often, dash = 0, starts, from } = flyer;
  if (starts && from) {
    const share = Math.min(1, ahead / starts);
    return { x: x + (from.x - x) * share, y: y + (from.y - y) * share };
  }
  if (starts) return { x, y: y - (y - DEEP) * Math.min(1, Math.abs(ahead) / starts) ** 2 };
  return { x: x + weaveX * Math.sin(ahead * often) + dash * ahead, y: y + weaveY * Math.sin(ahead * often * 1.6) };
}

const { difficulty, bounds, course, eagle, hitRadius, joins, strike } = TUNING;

/** Bars start behind the canyon walls. */
const WALL = 17;
/** The watchtowers stand outside the space he can fly in. */
const TOWER_SIDE = bounds.side + 2.4;
const PATH_SIDE = bounds.side - 1.5;
const PATH_LOW = bounds.low + 1;
const PATH_HIGH = bounds.high - 1.5;

function ramp({ start, end }: { start: number; end: number }, flown: number): number {
  const metres = Math.max(0, flown);
  return start + (end - start) * (metres / (metres + difficulty.halfwayMetres));
}

export const speedAt = (flown: number) => ramp(difficulty.speed, flown);
export const clearanceAt = (flown: number) => ramp(difficulty.clearance, flown);
export const spacingAt = (flown: number) => speedAt(flown) * ramp(difficulty.secondsBetween, flown);

/** How far he can move from a standstill in `seconds`, given his top speed on that axis. */
function travel(topSpeed: number, response: number, seconds: number): number {
  return topSpeed * (seconds - (1 - Math.exp(-response * seconds)) / response);
}

/** Distance from a point to the surface of a bar, both seen from behind. */
export function distanceToBar(x: number, y: number, bar: Bar): number {
  const dx = bar.bx - bar.ax;
  const dy = bar.by - bar.ay;
  const along = ((x - bar.ax) * dx + (y - bar.ay) * dy) / (dx * dx + dy * dy);
  const t = Math.min(1, Math.max(0, along));
  return Math.hypot(x - bar.ax - dx * t, y - bar.ay - dy * t) - bar.r;
}

/** True if his body touches the obstacle. `ahead` is how far in front of him it is. */
export function touches(x: number, y: number, ahead: number, obstacle: Obstacle): boolean {
  if (Math.abs(ahead) > 4 || obstacle.pushed !== undefined || obstacle.passed) return false;
  const hitsBar = obstacle.bars.some((bar) => {
    const across = Math.max(0, distanceToBar(x, y, bar) + bar.r);
    return Math.hypot(across, ahead) < bar.r + hitRadius;
  });
  return hitsBar || obstacle.flyers.some((flyer) => {
    const now = flyerAt(flyer, ahead);
    return Math.hypot(now.x - x, now.y - y, ahead) < flyer.r + hitRadius;
  });
}

/** How far his body is from the nearest part of an obstacle he is passing. Below 0 is a hit. */
export function roomToSpare(x: number, y: number, ahead: number, { bars, flyers }: Obstacle): number {
  return Math.min(
    ...bars.map((bar) => distanceToBar(x, y, bar)),
    ...flyers.map((flyer) => {
      const now = flyerAt(flyer, ahead);
      return Math.hypot(now.x - x, now.y - y) - flyer.r;
    }),
  ) - hitRadius;
}

type Random = () => number;
type Builder = (x: number, y: number, clearance: number, random: Random) => Bar[];

/** Tall rock columns to weave between. */
const pillars: Builder = (x, y, clearance, random) => {
  void y;
  const side = random() < 0.5 ? -1 : 1;
  const column = (cx: number, r: number): Bar => ({ look: 'rock', ax: cx, ay: -2, bx: cx, by: 21 + random() * 5, r });
  const near = 1.2 + random() * 0.6;
  const far = 1.2 + random() * 0.6;
  const bars = [
    column(x + side * (clearance + near), near),
    column(x - side * (clearance + far + random() * 2.5), far),
  ];
  if (random() < 0.6) bars.push(column(x + side * (clearance + near * 2 + 4 + random() * 2), 1.3));
  return bars.filter((bar) => Math.abs(bar.ax) < WALL - 3);
};

/** Fallen trunks from wall to wall: go over, under or between. */
const logs: Builder = (x, y, clearance, random) => {
  const burning = random() < 0.4;
  const trunk = (direction: number): Bar => {
    const r = 0.6 + random() * 0.3;
    const slope = (random() - 0.5) * 0.24;
    const middle = y + direction * (clearance + r) * Math.hypot(1, slope);
    return {
      look: 'log', r, burning,
      ax: -WALL, ay: middle + slope * (-WALL - x),
      bx: WALL, by: middle + slope * (WALL - x),
    };
  };
  const roomBelow = y - clearance > 2;
  const roomAbove = y + clearance < bounds.high;
  if (roomBelow && roomAbove && random() < 0.65) return [trunk(-1), trunk(1)];
  return [trunk(roomBelow && (!roomAbove || random() < 0.5) ? -1 : 1)];
};

/** A natural stone gateway. */
const arch: Builder = (x, y, clearance, random) => {
  const r = 1 + random() * 0.4;
  const half = clearance + r;
  const top = y + half;
  return [
    { look: 'rock', ax: x - half, ay: -2, bx: x - half, by: top, r },
    { look: 'rock', ax: x + half, ay: -2, bx: x + half, by: top, r },
    { look: 'rock', ax: x - half - 0.8, ay: top, bx: x + half + 0.8, by: top, r },
  ];
};

/** Trees leaning in from both walls. */
const branches: Builder = (x, y, clearance, random) => {
  const bars: Bar[] = [];
  let side = random() < 0.5 ? -1 : 1;
  for (let height = 2 + random() * 1.5; height < bounds.high + 1; height += 3.4 + random()) {
    const r = 0.4 + random() * 0.2;
    const nearPath = Math.abs(height - y) < clearance + r;
    const tip = nearPath ? x + side * (clearance + r) : side * (random() * 9 - 4);
    const bar: Bar = { look: 'branch', ax: side * WALL, ay: height, bx: tip, by: height, r };
    // Droop or climb towards the tip, unless that would close the way through.
    const leaning = { ...bar, ay: height + (random() - 0.5) * 4 };
    bars.push(distanceToBar(x, y, leaning) >= clearance ? leaning : bar);
    side = -side;
  }
  return bars;
};

/** Lightning that comes straight down. A glow shows where, well before it strikes. */
const lightning: Builder = (x, y, clearance, random) => {
  void y;
  const r = 0.7;
  const bolts: Bar[] = [];
  for (const side of [-1, 1]) {
    let away = clearance + r + random() * 1.5;
    while (Math.abs(x + side * away) < bounds.side + 2) {
      bolts.push({ look: 'bolt', ax: x + side * away, ay: -2, bx: x + side * away, by: 34, r });
      away += 4 + random() * 3;
    }
  }
  return bolts;
};

type Flock = (x: number, y: number, clearance: number, random: Random) => Flyer[];

/** Spreads flyers around the way through, `apart` from each other. */
function spread(count: number, apart: number, x: number, y: number, space: number, random: Random): { x: number; y: number }[] {
  const spots: { x: number; y: number }[] = [];
  for (let tries = 0; tries < 80 && spots.length < count; tries++) {
    const angle = random() * Math.PI * 2;
    const away = space + random() * 5;
    const spot = { x: x + Math.cos(angle) * away, y: y + Math.sin(angle) * away };
    const inside = Math.abs(spot.x) < bounds.side + 1 && spot.y > 1.2 && spot.y < bounds.high + 1;
    if (inside && spots.every((other) => Math.hypot(other.x - spot.x, other.y - spot.y) > apart)) spots.push(spot);
  }
  return spots;
}

/** Crows that sweep from side to side together, so the opening moves with them. */
const birds: Flock = (x, y, clearance, random) => {
  const r = 0.55;
  const weaveX = (random() < 0.5 ? -1 : 1) * (2 + random() * 1.5);
  return spread(5, 2.3, x, y, clearance + r + 0.4, random).map((spot) => (
    { look: 'bird', r, ...spot, weaveX, weaveY: 0.5, often: 0.05 }
  ));
};

/** A swarm of bats, each fluttering its own way. */
const bats: Flock = (x, y, clearance, random) => {
  const r = 0.4;
  return spread(8, 1.7, x, y, clearance + r + 0.6, random).map((spot) => ({
    look: 'bat', r, ...spot,
    weaveX: (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.6), weaveY: 0.4 + random() * 0.5, often: 0.16 + random() * 0.06,
  }));
};

/** Burning logs, fired across the canyon from both walls. */
const blaze: Flock = (x, y, clearance, random) => {
  const r = 0.75;
  return spread(5, 2.8, x, y, clearance + r + 0.6, random).map((spot) => ({
    look: 'blaze', r, ...spot, weaveX: 0, weaveY: 0, often: 0,
    dash: (random() < 0.5 ? -1 : 1) * (0.22 + random() * 0.1),
  }));
};

/** A shoal of piranhas. Ripples show where they wait, then they jump. */
const piranhas: Flock = (x, y, clearance, random) => {
  const r = 0.6;
  return spread(6, 2.4, x, y, clearance + r + 0.15, random).map((spot) => (
    { look: 'piranha', r, ...spot, weaveX: 0, weaveY: 0, often: 0, starts: strike.piranhas }
  ));
};

/** Arrows, each shot by one of the goblins on the watchtowers. */
const arrows: Flock = (x, y, clearance, random) => {
  const r = 0.4;
  const towers = [-1, 1].map((side) => ({ x: side * TOWER_SIDE, y: 5 + random() * 5 }));
  return spread(6, 2, x, y, clearance + r + 0.75, random).map((spot, i) => (
    { look: 'arrow', r, ...spot, weaveX: 0, weaveY: 0, often: 0, starts: strike.goblins, from: towers[i % 2] }
  ));
};

/** What the eagle does, in turn: throw feathers, or swoop at him. */
const ATTACKS = ['feathers', 'feathers', 'swoop', 'feathers', 'swoop', 'feathers', 'swoop'] as const;
export const EAGLE_ATTACKS = ATTACKS.length;
const EAGLE_SIZE = 1.7;

/** Feathers like daggers, thrown by the eagle. */
const feathers = (count: number, x: number, y: number, clearance: number, from: { x: number; y: number }, random: Random): Flyer[] =>
  spread(count, 2.2, x, y, clearance + 0.4 + 0.75, random).map((spot) => (
    { look: 'feather', r: 0.4, ...spot, weaveX: 0, weaveY: 0, often: 0, starts: eagle.ahead, from }
  ));

/** The eagle itself. It aims at the last way through, so staying there is a bad idea. */
function swoop(x: number, y: number, clearance: number, from: { x: number; y: number }, last: { x: number; y: number }): Flyer {
  const space = clearance + EAGLE_SIZE + 0.7;
  const away = Math.hypot(last.x - x, last.y - y);
  // Straight up from the way through, if that is just where he was.
  const [wayX, wayY] = away < 0.1 ? [0, 1] : [(last.x - x) / away, (last.y - y) / away];
  const far = Math.max(space, away);
  return { look: 'eagle', r: EAGLE_SIZE, x: x + wayX * far, y: y + wayY * far, weaveX: 0, weaveY: 0, often: 0, starts: eagle.ahead, from };
}

interface Kind {
  /** The score it joins at. */
  from: number;
  strikes: number;
  /** What to call out when it first turns up. */
  debut?: string;
  bars?: Builder;
  flyers?: Flock;
}

/** Every kind of obstacle, in the order they join. */
const KINDS: Kind[] = [
  { from: 0, strikes: 0, bars: pillars },
  { from: 0, strikes: 0, bars: logs },
  { from: 0, strikes: 0, bars: arch },
  { from: 0, strikes: 0, bars: branches },
  { from: joins.crows, strikes: strike.crows, debut: 'Crows!', flyers: birds },
  { from: joins.piranhas, strikes: strike.piranhas, debut: 'Piranhas!', flyers: piranhas },
  { from: joins.bats, strikes: strike.bats, debut: 'Bats!', flyers: bats },
  { from: joins.goblins, strikes: strike.goblins, debut: 'Goblin archers!', flyers: arrows },
  { from: joins.fire, strikes: strike.fire, debut: 'Fire!', flyers: blaze },
  { from: joins.lightning, strikes: strike.lightning, debut: 'Lightning!', bars: lightning },
];
const FIRST_KINDS = KINDS.filter(({ from }) => from === 0).length;

/**
 * Makes the obstacles of a flight, one after another. Each is built around a
 * point within steering reach of the one before, so there is always a way through,
 * even in the worst weather and with the equipment he has on.
 */
export class Course {
  private readonly random: Random;
  private readonly handling: Handling;
  private nextAt: number = course.firstObstacle;
  private x = 0;
  private y = 8;
  private last = -1;
  /** How many kinds have turned up. */
  private known = FIRST_KINDS;
  private paired = false;
  /** The eagle's attacks still to make, and the score it comes back at. */
  private attacks = 0;
  private nextEagle: number = eagle.first;
  private lastAt = 0;

  constructor(handling: Handling, random: Random = Math.random) {
    this.handling = handling;
    this.random = random;
  }

  /** Sends the eagle away before it is done. */
  chaseOffEagle(): void {
    this.attacks = 0;
  }

  /** Distance of the obstacle that `next()` will return. */
  get upcoming(): number {
    return this.nextAt;
  }

  /**
   * `score` decides which dangers may turn up. `trouble` is the worst of the
   * weather on the way there, so the way through can always be reached.
   */
  next(score = this.nextAt, trouble: Trouble = CALM): Obstacle {
    const { random, handling } = this;
    const at = this.nextAt;
    const before = { at: this.lastAt, x: this.x, y: this.y };
    const clearance = clearanceAt(at);
    const seconds = Math.max(0, spacingAt(at) - 4) / speedAt(at);

    const slowed = 1 - trouble.drag;
    const pick = (from: number, topSpeed: number, low: number, high: number) => {
      const reach = travel(topSpeed, handling.response * slowed, seconds) * course.reach;
      const min = Math.max(low, from - reach);
      const max = Math.min(high, from + reach);
      return min + random() * (max - min);
    };
    this.x = pick(this.x, handling.sideSpeed - trouble.push, -PATH_SIDE, PATH_SIDE);
    this.y = pick(this.y, handling.climbSpeed * slowed - trouble.lift, PATH_LOW, PATH_HIGH);

    if (this.attacks > 0) return this.attack(at, clearance, before);

    // Never the same kind twice in a row.
    const kinds = KINDS.filter(({ from }) => from <= score).length;
    let index = Math.floor(random() * (kinds - 1));
    if (index >= this.last && this.last >= 0) index += 1;
    // A new kind comes first, so a higher score is answered at once.
    const isNew = this.known < kinds;
    if (isNew) index = this.known++;
    this.last = index;
    const kind = KINDS[index];

    // Faster equipment gets more room, so he always has the same time to steer.
    this.nextAt = at + spacingAt(at) * handling.speed;
    this.lastAt = at;
    const { x, y } = this;
    const bars = kind.bars?.(x, y, clearance, random) ?? [];
    let flyers = kind.flyers?.(x, y, clearance, random) ?? [];
    let { strikes, debut } = isNew ? kind : { ...kind, debut: undefined };

    // Later on, animals and archers wait among the rocks and trees too.
    if (score >= joins.pairs && kind.bars && !isNew && random() < ramp(TUNING.pairs, score - joins.pairs)) {
      const flocks = KINDS.filter(({ flyers: flock, from }) => flock && from <= score);
      const second = flocks[Math.floor(random() * flocks.length)];
      flyers = second.flyers?.(x, y, clearance, random) ?? [];
      strikes = Math.max(strikes, second.strikes);
      if (!this.paired) debut = 'Double trouble!';
      this.paired = true;
    }
    if (score >= this.nextEagle) {
      this.nextEagle = score + eagle.every;
      this.attacks = ATTACKS.length;
      // Some empty sky, for the eagle to arrive in.
      this.nextAt += spacingAt(at) * handling.speed * 1.5;
    }
    return {
      at,
      path: { x, y },
      bars,
      flyers,
      strikes,
      debut,
      goblins: [...new Set(flyers.flatMap(({ from }) => from ?? []))],
      pickups: pickupsBetween(before, { at, x, y }, random),
    };
  }

  /** One attack of the eagle, built around the way through like any other obstacle. */
  private attack(at: number, clearance: number, before: { at: number; x: number; y: number }): Obstacle {
    const { x, y, random, handling } = this;
    const turn = ATTACKS.length - this.attacks;
    this.attacks -= 1;
    const gap = spacingAt(at) * handling.speed;
    const swoops = ATTACKS[turn] === 'swoop';
    // After a swoop it needs time to get in front of him again.
    this.nextAt = at + gap * (swoops ? 2 : 1);
    this.lastAt = at;
    const from = { x: (random() * 2 - 1) * 5, y: bounds.high - 1 - random() * 2 };
    const thrown = feathers(swoops ? 4 : 6, x, y, clearance, from, random);
    return {
      at,
      path: { x, y },
      bars: [],
      flyers: swoops ? [swoop(x, y, clearance, from, before), ...thrown] : thrown,
      strikes: eagle.ahead,
      eagle: { left: this.attacks },
      debut: turn === 0 ? 'Giant eagle!' : undefined,
      goblins: [],
      // A firework to ram it with, just before the first swoop.
      pickups: turn === 1
        ? [{ kind: 'firework', at: (before.at + at) / 2, x: (before.x + x) / 2, y: (before.y + y) / 2, to: { x, y } }]
        : pickupsBetween(before, { at, x, y }, random),
    };
  }
}
