import { type Stage, TUNING } from '../config.ts';
import { type Random, columns, spread } from './around.ts';
import { type Gift, noGifts, offer } from './gifts.ts';
import { LESSON, lesson } from './lesson.ts';
import { seeded } from './random.ts';
import { BOSS_NAMES, type Boss, Bosses, STORM, attackOf, copyOf, lineUp } from './bosses.ts';
import type { Handling } from './equipment.ts';
import { POWER_NAMES, type Pickup, type Power, pickupsBetween, powerBetween, powerFor } from './pickups.ts';
import { Portals, type Realm } from './portals.ts';
import { Pace, ramp } from './stages.ts';
import { type Mode, type Plan, type Tape, blankTape } from './tape.ts';
import { CALM, type Trouble } from './weather.ts';

export type Look = 'rock' | 'log' | 'branch' | 'bolt' | 'ray' | 'geyser' | 'fang' | 'lava' | 'column' | 'piston' | 'wheel'
  | 'spoon' | 'steam' | 'stall' | 'concrete' | 'string' | 'bamboo' | 'crayon';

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
  look: 'bird' | 'bat' | 'blaze' | 'piranha' | 'arrow' | 'feather' | 'eagle' | 'fireball' | 'snake' | 'laser' | 'yetimite' | 'spark' | 'whale' | 'net'
    | 'bomb' | 'balloon' | 'king' | 'hex' | 'blade' | 'rival'
    | 'ghost' | 'skull' | 'angel' | 'light' | 'asteroid' | 'meteor' | 'saucer' | 'beam' | 'cog' | 'wrench'
    | 'knife' | 'pan' | 'bangus' | 'umbrella' | 'tsinelas' | 'jeepney' | 'bus' | 'cone' | 'kwitis' | 'lechon' | 'plane' | 'doodle' | 'pencil' | 'echo';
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
  /** Where it is shot or thrown from, and where the eagle starts to swoop. */
  from?: { x: number; y: number };
  /** How much higher than a straight line it is thrown, halfway. */
  arc?: number;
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
  /** Archers on their watchtowers, or the monsters of another world. They only shoot: he can't reach them. */
  goblins: { x: number; y: number }[];
  /** How far the bars slide sideways and up while he is on his way here. See `slideAt`. */
  slide?: { x: number; y: number };
  /** Its bars are a wheel that turns around this point, by `rate` for each metre he comes closer. It is built `turned` this far. */
  wheel?: { x: number; y: number; turned: number; rate: number };
  /** The world it is in, if he went through a portal. */
  realm?: Realm;
  /** Not an obstacle, but the way back to the real world. */
  portal?: boolean;
  /** Not an obstacle, but three gates with a gift in each. `taken` is the one he flew through. */
  gates?: Gift[];
  taken?: number;
  /**
   * Part of the attack of a boss: its number, counted from 0, how many are still to come after it, and where the
   * boss is. A longer fight `pays` that many times more points.
   */
  boss?: {
    kind: Boss; turn: number; left: number; pays: number; furious: boolean; from: { x: number; y: number }[];
    /** The second half of the eagle's fight, which way its gust blows, and what the rival copied. */
    storm?: boolean;
    gust?: number;
    copied?: Power;
  };
  /** When it strikes, he is turned to stone for a moment. */
  freezes?: boolean;
  /** When it strikes, a horn pushes him: -1 is to the left. */
  horn?: number;
  /** The number of the stage that begins here. */
  stage?: number;
  /** Set on the first of its kind, to announce it. */
  debut?: string;
  /** True if it already cost him a clone. It can't hurt him twice. */
  passed?: boolean;
  /** Seconds since it was pushed out of the way, if it was. */
  pushed?: number;
  /** True if the sword cut it in half. Then `pushed` counts too. */
  sliced?: boolean;
  /** Seconds since everything alive in it was stunned. It drops out of the sky, and can't hurt him any more. */
  stunned?: number;
  /** True once its enemies chase the decoy. */
  lured?: boolean;
  /** What there is to collect on the way here. */
  pickups: Pickup[];
}

/** Where a piranha waits, under the water. */
const DEEP = -2;

/** Where a flyer is when he still has `ahead` metres to go. */
export function flyerAt(flyer: Flyer, ahead: number): { x: number; y: number } {
  const { x, y, weaveX, weaveY, often, dash = 0, starts, from, arc = 0 } = flyer;
  if (starts && from) {
    const share = Math.min(1, ahead / starts);
    return {
      x: x + (from.x - x) * share + weaveX * Math.sin(ahead * often),
      y: y + (from.y - y) * share + weaveY * Math.sin(ahead * often * 1.6) + arc * 4 * share * (1 - share),
    };
  }
  if (starts) return { x, y: y - (y - DEEP) * Math.min(1, Math.abs(ahead) / starts) ** 2 };
  return { x: x + weaveX * Math.sin(ahead * often) + dash * ahead, y: y + weaveY * Math.sin(ahead * often * 1.6) };
}

const { bosses, bounds, course, hitRadius, joins, strike } = TUNING;

/** Sliding bars come to rest this many metres before he gets there, so the way through is never a surprise. */
const SETTLED = 4;

/** How far the bars are from where they will be, when he still has `ahead` metres to go. */
export function slideAt({ slide }: Obstacle, ahead: number): { x: number; y: number } {
  if (!slide) return NOWHERE;
  const swing = Math.sin(Math.max(0, ahead - SETTLED) * 0.045);
  return { x: slide.x * swing, y: slide.y * swing };
}
const NOWHERE = { x: 0, y: 0 };

/** How far a wheel still has to turn. */
export const turnAt = ({ wheel }: Obstacle, ahead: number): number => (wheel ? Math.max(0, ahead - SETTLED) * wheel.rate : 0);

/** Where a point is as seen from the bars, which slide and turn. */
function amongBars(x: number, y: number, ahead: number, obstacle: Obstacle): { x: number; y: number } {
  const slid = slideAt(obstacle, ahead);
  const { wheel } = obstacle;
  if (!wheel) return { x: x - slid.x, y: y - slid.y };
  const angle = -turnAt(obstacle, ahead);
  const [dx, dy] = [x - wheel.x, y - wheel.y];
  return { x: wheel.x + dx * Math.cos(angle) - dy * Math.sin(angle), y: wheel.y + dx * Math.sin(angle) + dy * Math.cos(angle) };
}

/** Bars start behind the canyon walls. */
const WALL = 17;
/** The watchtowers stand outside the space he can fly in. */
export const TOWER_SIDE = bounds.side + 2.4;
const PATH_SIDE = bounds.side - 1.5;
const PATH_LOW = bounds.low + 1;
const PATH_HIGH = bounds.high - 1.5;
export const PATH = { side: PATH_SIDE, low: PATH_LOW, high: PATH_HIGH };

/** How far he can move from a standstill in `seconds`, given his top speed on that axis. */
export function travel(topSpeed: number, response: number, seconds: number): number {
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

/** The part of the obstacle his body touches, if any. `ahead` is how far in front of him it is, and `body` how big he is. */
export function touched(x: number, y: number, ahead: number, obstacle: Obstacle, body: number = hitRadius): Bar | Flyer | undefined {
  if (Math.abs(ahead) > 4 || obstacle.pushed !== undefined || obstacle.passed) return undefined;
  const at = amongBars(x, y, ahead, obstacle);
  const bar = obstacle.bars.find((bar) => {
    const across = Math.max(0, distanceToBar(at.x, at.y, bar) + bar.r);
    return Math.hypot(across, ahead) < bar.r + body;
  });
  if (bar || obstacle.stunned !== undefined) return bar;
  return obstacle.flyers.find((flyer) => {
    const now = flyerAt(flyer, ahead);
    return Math.hypot(now.x - x, now.y - y, ahead) < flyer.r + body;
  });
}

export const touches = (...where: Parameters<typeof touched>): boolean => touched(...where) !== undefined;

/** How far his body is from the nearest part of an obstacle he is passing. Below 0 is a hit. */
export function roomToSpare(x: number, y: number, ahead: number, obstacle: Obstacle, body: number = hitRadius): number {
  const at = amongBars(x, y, ahead, obstacle);
  return Math.min(
    ...obstacle.bars.map((bar) => distanceToBar(at.x, at.y, bar)),
    ...(obstacle.stunned === undefined ? obstacle.flyers : []).map((flyer) => {
      const now = flyerAt(flyer, ahead);
      return Math.hypot(now.x - x, now.y - y) - flyer.r;
    }),
  ) - body;
}

type Builder = (x: number, y: number, clearance: number, random: Random) => Bar[];

/** Tall rock columns to weave between. */
export const pillars: Builder = (x, y, clearance, random) => {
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
export const logs: Builder = (x, y, clearance, random) => {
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
export const arch: Builder = (x, y, clearance, random) => {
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
const lightning: Builder = (x, _, clearance, random) => columns('bolt', x, clearance, random);

type Flock = (x: number, y: number, clearance: number, random: Random) => Flyer[];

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

interface Kind {
  /** The score it joins at. */
  from: number;
  strikes: number;
  /** What to call out when it first turns up. */
  debut?: string;
  bars?: Builder;
  /** Which way its bars can slide, and how far. */
  slide?: { x: number; y: number };
  flyers?: Flock;
}

/** Every kind of obstacle, in the order they join. */
const KINDS: Kind[] = [
  { from: 0, strikes: 0, bars: pillars, slide: { x: 3.4, y: 0 } },
  { from: 0, strikes: 0, bars: logs, slide: { x: 0, y: 2.4 } },
  { from: 0, strikes: 0, bars: arch, slide: { x: 3.4, y: 0 } },
  { from: 0, strikes: 0, bars: branches },
  { from: joins.crows, strikes: strike.crows, debut: 'Crows!', flyers: birds },
  { from: joins.piranhas, strikes: strike.piranhas, debut: 'Piranhas!', flyers: piranhas },
  { from: joins.bats, strikes: strike.bats, debut: 'Bats!', flyers: bats },
  { from: joins.goblins, strikes: strike.goblins, debut: 'Goblin archers!', flyers: arrows },
  { from: joins.fire, strikes: strike.fire, debut: 'Fire!', flyers: blaze },
  { from: joins.lightning, strikes: strike.lightning, debut: 'Lightning!', bars: lightning },
];
const LIGHTNING = KINDS.length - 1;
const FIRST_KINDS = KINDS.filter(({ from }) => from === 0).length;

/**
 * Makes the obstacles of a flight, one after another. Each is built around a
 * point within steering reach of the one before, so there is always a way through,
 * even in the worst weather and with the equipment he has on.
 */
export class Course {
  private random: Random;
  /** Every course can be made again from its seed and its tape. */
  readonly seed: number;
  readonly mode: Mode;
  readonly tape: Tape;
  /** The last obstacle on the tape of an earlier flight, or 0. */
  private readonly taped: number;
  /** How many obstacles there were. In the daily flight this decides which dangers come next, not the score. */
  private made = 0;
  /** In a boss rush: who is still to come. */
  private readonly line: Boss[] = [];
  /** The last power he took. His rival copies it. */
  copied: Power | undefined;
  private announced: Power | undefined;
  private readonly handling: Handling;
  private nextAt: number = course.firstObstacle;
  private x = 0;
  private y = 8;
  private last = -1;
  /** How many kinds have turned up. */
  private known = FIRST_KINDS;
  private paired = false;
  /** The boss that is after him, and the attacks it still has to make. */
  private boss: Boss | null = null;
  private attacks = 0;
  /** How many it makes in this fight. */
  private sets = 0;
  private raged = false;
  private stormy = false;
  /** The gates come next. */
  private gatesDue = false;
  /** What he took from the gates so far. */
  readonly gifts = noGifts();
  private readonly bosses: Bosses;
  private readonly portals: Portals;
  /** A portal opens before the next obstacle. */
  private portalDue = false;
  /** Seconds of flying until the next power, and what the last one was. */
  private untilPower: number = TUNING.drops.first;
  private lastPower: Power | undefined;
  private lastAt = 0;
  /** How hard it is at each distance. He flies at its speed. */
  readonly pace: Pace;
  /** What is left of the lesson. It isn't part of the course: it uses no dice, and isn't on the tape. */
  private readonly lesson: Obstacle[];

  constructor(handling: Handling, random: Random = Math.random, { seed, mode = 'normal', tape, lesson: taught = false }: Plan = {}) {
    this.handling = handling;
    this.seed = seed ?? Math.floor(random() * 2 ** 32);
    this.random = seeded(this.seed);
    this.mode = mode;
    this.tape = tape ? { scores: [...tape.scores], marks: [], powers: { ...tape.powers } } : blankTape();
    this.taped = tape?.scores.length ?? 0;
    this.bosses = new Bosses(() => this.random());
    this.portals = new Portals(this.seed);
    this.lesson = taught ? lesson() : [];
    this.pace = new Pace(taught ? LESSON.metres : 0);
    if (taught) this.nextAt = this.lesson[0].at;
    if (mode !== 'rush') return;
    this.line = lineUp(this.random);
    this.known = KINDS.length;
  }

  /** The score that decides what comes next. On the tape of an earlier flight it is what it was then. */
  private scoreAt(made: number, score: number): number {
    if (this.mode === 'daily') return made * TUNING.daily;
    if (this.mode === 'rush') return TUNING.rush.score;
    return (this.tape.scores[made] ??= Math.max(score, this.tape.scores.at(-1) ?? 0));
  }

  /** Sends for a boss, now. Only for trying things out. */
  summon(boss: Boss, at: number): void {
    this.nextAt = at;
    this.lastAt = at - 60;
    this.gatesDue = false;
    this.portalDue = false;
    this.comes(boss, this.pace.at(at));
  }

  /** The next obstacles are the attacks of this boss. */
  private comes(boss: Boss, { rage }: Stage): void {
    this.boss = boss;
    this.sets = bosses.sets[boss] + rage.extra;
    this.attacks = this.sets;
    this.raged = false;
    this.announced = undefined;
  }

  /** What the eagle does next is a storm. Returns how many attacks are left to be made. */
  brew(made: number, score: number): number {
    if (this.boss !== 'eagle') return 0;
    const extra = this.attacks - Math.max(0, bosses.storm - made);
    if (extra > 0) this.shorten('eagle', extra, score);
    return this.attacks;
  }

  /** Sends the boss away before it is done. */
  chaseOff(boss: Boss, score: number): void {
    if (this.boss !== boss) return;
    this.skip(this.attacks, score);
    this.endFight(score);
  }

  /** Attacks that never come use up their dice too, so the rest of the course stays the same. */
  private skip(attacks: number, score: number): void {
    for (let i = 0; i < attacks; i++) this.scoreAt(this.made++, score);
  }

  /** This boss is hurt: it makes this many attacks less. In a rush the next one may be on its way already, and that is not its fault. */
  shorten(boss: Boss, attacks: number, score: number): void {
    if (this.boss !== boss) return;
    this.skip(Math.min(attacks, this.attacks), score);
    this.sets -= attacks;
    this.attacks -= attacks;
    if (this.attacks <= 0) this.endFight(score);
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
    const taught = this.lesson.shift();
    if (taught) {
      this.lastAt = LESSON.metres;
      this.nextAt = this.lesson[0]?.at ?? LESSON.metres + course.firstObstacle;
      return taught;
    }
    const at = this.nextAt;
    // Each obstacle has its own dice, so what one player picks up doesn't change the rest of the course.
    this.random = seeded(this.seed + this.made * 7919);
    score = this.scoreAt(this.made, score);
    this.tape.marks[this.made] = Math.round(at);
    this.made += 1;
    const isNew = this.pace.reach(score, at);
    const obstacle = this.make(at, score, trouble);
    return isNew ? { ...obstacle, stage: this.pace.stageAt(at) } : obstacle;
  }

  private make(at: number, score: number, trouble: Trouble): Obstacle {
    const { random, handling, pace } = this;
    const stage = pace.at(at);
    const before = { at: this.lastAt, x: this.x, y: this.y };
    if (this.boss === 'eagle' && this.attacks <= bosses.storm) trouble = { ...trouble, push: Math.max(trouble.push, bosses.gust) };
    this.untilPower -= (at - this.lastAt) / (pace.speedAt(at) * handling.speed);
    const clearance = pace.clearanceAt(at, trouble.push / handling.sideSpeed);
    const seconds = Math.max(0, pace.spacingAt(at) - 4) / pace.speedAt(at);

    const slowed = 1 - trouble.drag;
    const pick = (from: number, topSpeed: number, low: number, high: number) => {
      const reach = travel(topSpeed, handling.response * slowed, seconds) * stage.reach;
      const min = Math.max(low, from - reach);
      const max = Math.min(high, from + reach);
      return min + random() * (max - min);
    };
    this.x = pick(this.x, handling.sideSpeed - trouble.push, -PATH_SIDE, PATH_SIDE);
    this.y = pick(this.y, handling.climbSpeed * slowed - trouble.lift, PATH_LOW, PATH_HIGH);

    if (this.boss) return this.attack(this.boss, score, at, clearance, before);
    if (this.gatesDue) return this.gates(at);
    // Closer to the middle, so there is room for a portal on both sides of the way.
    if (this.portalDue) this.x *= 0.3;

    // Never the same kind twice in a row.
    const kinds = KINDS.filter(({ from }) => from <= score).length;
    let index = Math.floor(random() * (kinds - 1));
    if (index >= this.last && this.last >= 0) index += 1;
    if (stage.bolts > 0 && this.last !== LIGHTNING && random() < stage.bolts) index = LIGHTNING;
    // A new kind comes first, so a higher score is answered at once.
    const isNew = this.known < kinds;
    if (isNew) index = this.known++;
    this.last = index;
    const kind = KINDS[index];

    // Faster equipment gets more room, so he always has the same time to steer.
    this.nextAt = at + pace.spacingAt(at) * handling.speed;
    this.lastAt = at;
    const { x, y } = this;
    const bars = kind.bars?.(x, y, clearance, random) ?? [];
    let flyers = kind.flyers?.(x, y, clearance, random) ?? [];
    // Building takes more or fewer throws, depending on the wind. What comes next has dice of its own.
    this.random = seeded(this.seed + this.made * 104_729);
    const dice = this.random;
    let { strikes, debut } = isNew ? kind : { ...kind, debut: undefined };

    // Later on, animals and archers wait among the rocks and trees too.
    if (score >= joins.pairs && kind.bars && !isNew && dice() < Math.max(stage.pairs, ramp(TUNING.pairs, score - joins.pairs))) {
      const flocks = KINDS.filter(({ flyers: flock, from }) => flock && from <= score);
      const second = flocks[Math.floor(dice() * flocks.length)];
      flyers = second.flyers?.(x, y, clearance, random) ?? [];
      strikes = Math.max(strikes, second.strikes);
      if (stage.triples > 0 && dice() < stage.triples) {
        const rest = flocks.filter((flock) => flock !== second);
        const third = rest[Math.floor(dice() * rest.length)];
        flyers = [...flyers, ...third.flyers?.(x, y, clearance, random) ?? []];
        strikes = Math.max(strikes, third.strikes);
      }
      if (!this.paired) debut = 'Double trouble!';
      this.paired = true;
    }
    const portals = this.portalDue ? this.pair(before, { at, x, y }) : undefined;
    this.portalDue = false;
    const rush = this.mode === 'rush';
    if (!rush && this.portals.due(this.made)) {
      this.portalDue = true;
      this.nextAt += pace.spacingAt(at) * handling.speed;
    } else if (rush ? this.line.length > 0 : score >= this.bosses.next) {
      this.comes(this.line.shift() ?? this.bosses.pick(score), stage);
      // Some empty sky, for the boss to arrive in.
      this.nextAt += pace.spacingAt(at) * handling.speed * 1.5;
    }
    let slide: Obstacle['slide'];
    if (kind.slide && dice() < stage.slides) {
      const way = dice() < 0.5 ? -1 : 1;
      slide = { x: kind.slide.x * way, y: kind.slide.y * way };
    }
    return {
      at,
      path: { x, y },
      bars,
      flyers,
      slide,
      strikes,
      debut,
      goblins: [...new Set(flyers.flatMap(({ from }) => from ?? []))],
      pickups: portals ?? this.fill(before, { at, x, y }, dice, stage),
    };
  }

  /** What there is to take between two obstacles: a power if it is time for one, or else coins and such. */
  private fill(from: { at: number; x: number; y: number }, to: { at: number; x: number; y: number }, dice: Random, stage: Stage, power = this.untilPower <= 0): Pickup[] {
    const { made, tape } = this;
    // The same powers in the same places as on the tape.
    const known = made < this.taped;
    if (known ? !(made in tape.powers) : !power) return pickupsBetween(from, to, dice, this.lucky(stage));
    const { least, most } = TUNING.drops;
    const { luck } = this.gifts;
    const roll = dice();
    this.lastPower = known ? tape.powers[made] : powerFor(roll, stage.dark > 0, this.lastPower);
    tape.powers[made] = this.lastPower;
    this.untilPower = (least + dice() * (most - least)) / (1 + luck * TUNING.gates.luck);
    return [powerBetween(from, to, dice, this.lastPower)];
  }

  /** Two portals, one on each side of the way to the next obstacle, so it is his choice. There is time to fly through one. */
  private pair(from: { at: number; x: number; y: number }, to: { at: number; x: number; y: number }): Pickup[] {
    const { aside } = TUNING.warp;
    const most = bounds.side - aside - 0.1;
    const x = Math.min(most, Math.max(-most, (from.x + to.x) / 2));
    return this.portals.open().map((portal, i) => ({
      kind: 'portal', at: (from.at + to.at) / 2, portal, to: { x: to.x, y: to.y },
      x: x + (i === 0 ? -aside : aside), y: Math.min(11.5, Math.max(4.5, (from.y + to.y) / 2)),
    }));
  }

  /** With luck, fireworks turn up more often. Powers do too: see `fill`. */
  private lucky(stage: Stage): Stage {
    return { ...stage, rescues: stage.rescues * (1 + this.gifts.luck * TUNING.gates.luck) };
  }

  /** Three gifts to choose from. There is nothing to hit, and time to get back to the way through. */
  private gates(at: number): Obstacle {
    this.gatesDue = false;
    this.x = 0;
    this.y = TUNING.gates.height;
    this.nextAt = at + this.pace.spacingAt(at) * this.handling.speed * 2;
    this.lastAt = at;
    return {
      at, path: { x: this.x, y: this.y }, gates: offer(this.gifts, this.random),
      bars: [], flyers: [], strikes: 0, goblins: [], pickups: [],
    };
  }

  /** One attack of a boss, built around the way through like any other obstacle. */
  private attack(boss: Boss, score: number, at: number, clearance: number, before: { at: number; x: number; y: number }): Obstacle {
    const { x, y, random, handling, pace, copied } = this;
    const stage = pace.at(at);
    const { eagles, rage } = stage;
    const turn = this.sets - this.attacks;
    const storm = boss === 'eagle' && this.attacks <= bosses.storm;
    const brews = storm && !this.stormy;
    this.stormy = storm;
    // The rival shows what he copied.
    const copies = boss === 'rival' && copied !== undefined && copied !== this.announced && copyOf(copied) !== undefined && turn % 4 !== 3;
    if (copies) this.announced = copied;
    // A fight that began before this stage may be too short for all of it.
    const calm = Math.max(1, this.sets - rage.furious);
    const furious = rage.furious > 0 && turn >= calm;
    const rages = furious && !this.raged;
    this.raged ||= furious;
    this.attacks -= 1;
    if (this.attacks === 0) this.endFight(score);
    const { bars, flyers, from, gap, freezes, gust } = attackOf(boss, { turn, x, y, before, clearance, random, eagles, rage, furious, storm, copied });
    // A ring beside the way, that sends the next attack back.
    const rings = this.attacks > 0 && turn > 0 && flyers.length > 0 && (boss === 'witch' ? turn % 2 === 1 : random() < bosses.ring);
    const fireworks = turn % (boss === 'queen' ? 3 : 6) === 1;
    // Some empty sky before the gates.
    this.nextAt = at + pace.spacingAt(at) * handling.speed * (gap + (this.gatesDue ? 1.6 : 0));
    this.lastAt = at;
    return {
      at,
      path: { x, y },
      bars,
      flyers,
      strikes: bosses.ahead,
      freezes,
      boss: { kind: boss, turn, left: this.attacks, pays: this.sets / bosses.sets[boss], furious, from, storm, gust, copied: boss === 'rival' ? copied : undefined },
      debut: turn === 0 ? (boss === 'eagle' && eagles === 2 ? 'Two giant eagles!' : BOSS_NAMES[boss].comes)
        : brews ? STORM.comes : rages ? BOSS_NAMES[boss].rages : copies ? `He copied: ${POWER_NAMES[copied]}` : undefined,
      goblins: [],
      // A firework, to ram the eagle or to get through one attack. A long fight has more of them.
      // And there is always a power right before the boss.
      pickups: rings || fireworks
        ? [{ kind: fireworks ? 'firework' : 'ring', at: (before.at + at) / 2, x: (before.x + x) / 2, y: (before.y + y) / 2, to: { x, y } }]
        : this.fill(before, { at, x, y }, random, stage, turn === 0 || this.untilPower <= 0),
    };
  }

  private endFight(score: number): void {
    this.attacks = 0;
    this.boss = null;
    this.stormy = false;
    this.gatesDue = this.mode !== 'rush';
    // The next boss comes at the same point, however the fight ended.
    this.random = seeded(this.seed - this.made * 7919);
    this.bosses.rest(this.scoreAt(this.made, score), this.pace.at(this.nextAt).worth);
  }
}
