import { TUNING } from '../config.ts';
import { type Point, type Random, columns, spread } from './around.ts';
import { type Bar, type Flyer, type Obstacle, PATH, TOWER_SIDE, arch, pillars, travel } from './course.ts';
import type { Handling } from './equipment.ts';
import { coinTrail, pickupsBetween } from './pickups.ts';
import type { Portal, Realm } from './portals.ts';
import { seeded } from './random.ts';
import type { Pace } from './stages.ts';

const { bosses, bounds, strike, warp } = TUNING;

/** What a danger is made of, built around the way through at (x, y). */
type Built = Partial<Pick<Obstacle, 'bars' | 'flyers' | 'goblins' | 'wheel' | 'slide'>>;

interface Danger {
  /** How many metres before he gets there it makes its move. */
  strikes: number;
  build: (x: number, y: number, clearance: number, random: Random) => Built;
  /** Which way its bars can slide in the later stages, and how far. */
  slide?: Point;
}

const still = { weaveX: 0, weaveY: 0, often: 0 };
const side = (random: Random) => (random() < 0.5 ? -1 : 1);

/** Rows of blunt columns from above and below, with a gap at the way through: teeth, or pistons. */
const jaws = (look: 'fang' | 'piston', r: number, apart: number) => (x: number, y: number, clearance: number, random: Random): Bar[] => {
  const bars: Bar[] = [];
  const start = x - apart * Math.ceil((x + bounds.side + 1) / apart);
  for (let at = start; at < bounds.side + 2; at += apart) {
    const near = Math.abs(at - x) < clearance + r;
    // Away from the way through the gaps are narrower, and somewhere else.
    const middle = near ? y : PATH.low + random() * (PATH.high - PATH.low);
    const half = (near ? clearance : clearance * 0.55) + r;
    if (middle + half < bounds.high + 3) bars.push({ look, ax: at, ay: 24, bx: at, by: middle + half, r });
    if (middle - half > -1) bars.push({ look, ax: at, ay: -3, bx: at, by: middle - half, r });
  }
  return bars;
};

/** Things that monsters on both sides throw or shoot at him. */
const thrown = (look: Flyer['look'], r: number, count: number, arc = 0) => (x: number, y: number, clearance: number, random: Random): Built => {
  const goblins = [-1, 1].map((way) => ({ x: way * TOWER_SIDE, y: 6 + random() * 5 }));
  const flyers = spread(count, 2.1, x, y, clearance + r + 0.75, random).map((spot, i): Flyer => (
    { look, r, ...spot, ...still, arc: arc * random(), starts: strike.goblins, from: goblins[i % 2] }
  ));
  return { flyers, goblins };
};

/** How big the great wheel is, and how thick its spokes, hub and rim are. */
export const WHEEL = { size: 12.5, spokes: 4, spoke: 0.5, hub: 1.9, rim: 0.75 };

/** A cogwheel as high as the machine. He flies between two of its spokes while it turns. */
function wheel(x: number, y: number, clearance: number, random: Random): Built {
  const { size, spokes, spoke, hub, rim } = WHEEL;
  // Far enough from the hub for the spokes to leave room on both sides.
  const away = Math.max((clearance + spoke) / Math.sin(Math.PI / spokes), clearance + hub);
  // The hub is on the side with the most space.
  const up = (y > 8 ? -1 : 1) * (0.2 + random() * 0.5);
  const angle = x > 0 ? Math.PI - up : up;
  const [cx, cy] = [x + Math.cos(angle) * away, y + Math.sin(angle) * away];
  const turned = angle + Math.PI + Math.PI / spokes;
  const spot = (part: number, far: number) => ({ x: cx + Math.cos(turned + part) * far, y: cy + Math.sin(turned + part) * far });
  const bar = (from: Point, to: Point, r: number): Bar => ({ look: 'wheel', ax: from.x, ay: from.y, bx: to.x, by: to.y, r });
  const sides = 20;
  return {
    wheel: { x: cx, y: cy, turned, rate: side(random) * (0.022 + random() * 0.012) },
    bars: [
      bar({ x: cx - 0.01, y: cy }, { x: cx + 0.01, y: cy }, hub),
      ...Array.from({ length: spokes }, (_, i) => bar({ x: cx, y: cy }, spot((i / spokes) * Math.PI * 2, size), spoke)),
      ...Array.from({ length: sides }, (_, i) => bar(spot((i / sides) * Math.PI * 2, size), spot(((i + 1) / sides) * Math.PI * 2, size), rim)),
    ],
  };
}

const marble = (bars: Bar[]): Bar[] => bars.map((bar) => ({ ...bar, look: 'column' }));

/** Four dangers for each world. */
const DANGERS: Record<Realm, Danger[]> = {
  underworld: [
    { strikes: 0, slide: { x: 0, y: 1.8 }, build: (...where) => ({ bars: jaws('fang', 1, 4)(...where) }) },
    { strikes: bosses.ahead, build: (x, _, clearance, random) => ({ bars: columns('lava', x, clearance, random) }) },
    // Ghosts drift from side to side, each its own way.
    { strikes: strike.crows, build: (x, y, clearance, random) => ({
      flyers: spread(6, 2.4, x, y, clearance + 1.25, random).map((spot) => (
        { look: 'ghost', r: 0.65, ...spot, weaveX: side(random) * (1.4 + random()), weaveY: 0.8, often: 0.06 }
      )),
    }) },
    { strikes: strike.goblins, build: thrown('skull', 0.5, 6, 2) },
  ],
  olympus: [
    // A temple gate, or columns to weave between.
    { strikes: 0, slide: { x: 3, y: 0 }, build: (...where) => ({ bars: marble((where[3]() < 0.5 ? arch : pillars)(...where)) }) },
    { strikes: strike.crows, build: (x, y, clearance, random) => {
      const weaveX = side(random) * (1.6 + random());
      return { flyers: spread(5, 2.8, x, y, clearance + 1.2, random).map((spot) => (
        { look: 'angel', r: 0.7, ...spot, weaveX, weaveY: 0.9, often: 0.05 }
      )) };
    } },
    { strikes: strike.goblins, build: thrown('light', 0.4, 7) },
    { strikes: strike.lightning, build: (x, _, clearance, random) => ({ bars: columns('bolt', x, clearance, random) }) },
  ],
  space: [
    { strikes: 0, build: (x, y, clearance, random) => ({
      flyers: spread(6, 3.8, x, y, clearance + 2, random).map((spot) => (
        { look: 'asteroid', r: 1.1 + random() * 0.7, ...spot, weaveX: side(random) * 0.8, weaveY: 0.5, often: 0.03 }
      )),
    }) },
    // They all fall the same way.
    { strikes: strike.crows, build: (x, y, clearance, random) => {
      const way = side(random) * (14 + random() * 8);
      return { flyers: spread(6, 2.7, x, y, clearance + 1.5, random).map((spot) => (
        { look: 'meteor', r: 0.8, ...spot, ...still, starts: 90, from: { x: spot.x + way, y: spot.y + 20 } }
      )) };
    } },
    { strikes: strike.crows, build: (x, y, clearance, random) => ({
      flyers: spread(4, 3.6, x, y, clearance + 1.5, random).map((spot) => (
        { look: 'saucer', r: 0.95, ...spot, weaveX: side(random) * (2 + random() * 1.5), weaveY: 0.7, often: 0.055 }
      )),
    }) },
    { strikes: strike.goblins, build: thrown('beam', 0.4, 7) },
  ],
  machine: [
    { strikes: 0, build: wheel },
    { strikes: 0, slide: { x: 0, y: 2 }, build: (...where) => ({ bars: jaws('piston', 1.25, 4.4)(...where), slide: { x: 0, y: 1.6 * side(where[3]) } }) },
    // They ride up and down on their chains.
    { strikes: 0, build: (x, y, clearance, random) => ({
      flyers: spread(5, 3.6, x, y, clearance + 1.75, random).map((spot) => (
        { look: 'cog', r: 1.4, ...spot, weaveX: 0, weaveY: side(random) * 1.4, often: 0.04 }
      )),
    }) },
    { strikes: strike.goblins, build: thrown('wrench', 0.5, 6, 3) },
  ],
};

/** The dangers of a world, one after another in a random order. None comes again before the others did. */
function* shuffled(realm: Realm, random: Random): Generator<Danger, never> {
  let last: Danger | undefined;
  for (;;) {
    const bag = [...DANGERS[realm]];
    while (bag.length > 0) {
      const from = bag.filter((danger) => danger !== last);
      last = from[Math.floor(random() * from.length)];
      bag.splice(bag.indexOf(last), 1);
      yield last;
    }
  }
}

/**
 * Everything he meets behind a portal at (x, y), from the distance `at` on. It is as hard as the
 * flight was when he left. The last one is the way back, in the same place as the portal.
 */
export function behind({ realm, seed }: Portal, { at, x, y }: Point & { at: number }, handling: Handling, pace: Pace): Obstacle[] {
  const random = seeded(seed);
  const stage = pace.at(at);
  const clearance = pace.clearanceAt(at);
  const spacing = pace.spacingAt(at);
  const speed = pace.speedAt(at);
  // Faster equipment gets more room, so he always has the same time to steer.
  const gap = spacing * handling.speed;
  const seconds = Math.max(0, spacing - 4) / speed;
  const pick = (from: number, topSpeed: number, low: number, high: number) => {
    const reach = travel(topSpeed, handling.response, seconds) * stage.reach;
    const [min, max] = [Math.max(low, from - reach), Math.min(high, from + reach)];
    return min + random() * (max - min);
  };

  const obstacles: Obstacle[] = [];
  const dangers = shuffled(realm, random);
  const count = Math.round(warp.seconds / (spacing / speed));
  let before = { at, x, y };
  for (let i = 0; i < count; i++) {
    const here = {
      // Time to look around first.
      at: before.at + gap * (i === 0 ? 2 : 1),
      x: pick(before.x, handling.sideSpeed, -PATH.side, PATH.side),
      y: pick(before.y, handling.climbSpeed, PATH.low, PATH.high),
    };
    const danger: Danger = dangers.next().value;
    const { bars = [], flyers = [], goblins = [], ...rest } = danger.build(here.x, here.y, clearance, random);
    const slide = danger.slide && random() < stage.slides ? { x: danger.slide.x * side(random), y: danger.slide.y * side(random) } : rest.slide;
    obstacles.push({
      ...rest, slide, bars, flyers, goblins, realm, at: here.at, path: { x: here.x, y: here.y }, strikes: danger.strikes,
      // Plenty of coins, for those who dare.
      pickups: random() < warp.coins ? coinTrail(before, here) : pickupsBetween(before, here, random, stage),
    });
    before = here;
  }
  obstacles.push({ at: before.at + gap * 2.2, path: { x, y }, realm, portal: true, bars: [], flyers: [], goblins: [], strikes: 0, pickups: [] });
  return obstacles;
}
