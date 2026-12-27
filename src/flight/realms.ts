import { STAGES, TUNING } from '../config.ts';
import { type Point, type Random, columns, spread } from './around.ts';
import { BOSS_NAMES, type Boss, attackOf } from './bosses.ts';
import { type Bar, type Flyer, type Obstacle, PATH, TOWER_SIDE, arch, logs, pillars, travel } from './course.ts';
import type { Handling } from './equipment.ts';
import { type Pickup, coinTrail, pickupsBetween, powerBetween, powerFor } from './pickups.ts';
import { type Portal, REALMS } from './portals.ts';
import { seeded } from './random.ts';
import type { Pace } from './stages.ts';

const { bosses, bounds, strike, warp } = TUNING;

/** What a danger is made of, built around the way through at (x, y). */
type Built = Partial<Pick<Obstacle, 'bars' | 'flyers' | 'goblins' | 'wheel' | 'slide' | 'horn'>>;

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
const jaws = (look: 'fang' | 'piston' | 'crayon', r: number, apart: number) => (x: number, y: number, clearance: number, random: Random): Bar[] => {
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

const as = (look: Bar['look'], bars: Bar[]): Bar[] => bars.map((bar) => ({ ...bar, look, burning: false }));
const marble = (bars: Bar[]) => as('column', bars);

/** Big things that hang or float in the air, and sway a little. */
const floating = (look: Flyer['look'], r: number, count: number, sway: Point, often: number) => (x: number, y: number, clearance: number, random: Random): Flyer[] => (
  spread(count, r * 2 + 0.9, x, y, clearance + r + Math.hypot(sway.x, sway.y) * 0.8, random).map((spot) => (
    { look, r, ...spot, weaveX: side(random) * sway.x, weaveY: sway.y, often }
  ))
);

/** Four dangers for each world. */
const DANGERS: Record<(typeof REALMS)[number], Danger[]> = {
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
  kitchen: [
    // Wooden spoons as long as a trunk.
    { strikes: 0, slide: { x: 0, y: 2 }, build: (...where) => ({ bars: as('spoon', logs(...where)) }) },
    { strikes: bosses.ahead, build: (x, _, clearance, random) => ({ bars: columns('steam', x, clearance, random) }) },
    // The cook is chopping. Every knife comes straight down.
    { strikes: strike.crows, build: (x, y, clearance, random) => ({
      flyers: spread(6, 2.5, x, y, clearance + 1.3, random).map((spot) => (
        { look: 'knife', r: 0.65, ...spot, ...still, starts: 90, from: { x: spot.x, y: spot.y + 26 } }
      )),
    }) },
    { strikes: 0, build: (...where) => ({ flyers: floating('pan', 1.5, 4, { x: 1.2, y: 0.5 }, 0.045)(...where) }) },
  ],
  palengke: [
    { strikes: 0, slide: { x: 3, y: 0 }, build: (...where) => ({ bars: as('stall', arch(...where)) }) },
    // Fish on their hooks, swinging.
    { strikes: 0, build: (...where) => ({ flyers: floating('bangus', 0.75, 7, { x: 0.9, y: 0 }, 0.06)(...where) }) },
    { strikes: 0, build: (...where) => ({ flyers: floating('umbrella', 1.35, 5, { x: 0.4, y: 0.8 }, 0.04)(...where) }) },
    // The vendor is not amused.
    { strikes: strike.goblins, build: thrown('tsinelas', 0.5, 7, 3) },
  ],
  edsa: [
    { strikes: 0, slide: { x: 3, y: 0 }, build: (...where) => ({ bars: as('concrete', (where[3]() < 0.5 ? arch : pillars)(...where)) }) },
    { strikes: strike.crows, build: (x, y, clearance, random) => ({
      horn: side(random),
      flyers: spread(6, 3.2, x, y, clearance + 1.55, random).map((spot) => ({ look: 'jeepney', r: 1.15, ...spot, ...still, dash: side(random) * (0.06 + random() * 0.08) })),
    }) },
    { strikes: strike.crows, build: (...where) => ({ horn: side(where[3]), flyers: floating('bus', 1.75, 3, { x: 0.9, y: 0 }, 0.03)(...where) }) },
    { strikes: strike.goblins, build: thrown('cone', 0.5, 6, 3) },
  ],
  fiesta: [
    { strikes: 0, slide: { x: 0, y: 2 }, build: (...where) => ({ bars: as('string', logs(...where)).map((bar) => ({ ...bar, r: 0.5 })) }) },
    // Rockets from the street below.
    { strikes: strike.crows, build: (x, y, clearance, random) => ({
      flyers: spread(6, 2.4, x, y, clearance + 1.25, random).map((spot) => (
        { look: 'kwitis', r: 0.6, ...spot, ...still, starts: 60, from: { x: spot.x + (random() * 2 - 1) * 5, y: -6 } }
      )),
    }) },
    { strikes: 0, build: (...where) => ({ flyers: floating('lechon', 1.3, 5, { x: 0.8, y: 0.8 }, 0.035)(...where) }) },
    { strikes: 0, slide: { x: 3, y: 0 }, build: (...where) => ({ bars: as('bamboo', pillars(...where)) }) },
  ],
  nest: [
    { strikes: 0, slide: { x: 0, y: 1.8 }, build: (...where) => ({ bars: jaws('crayon', 0.9, 3.5)(...where) }) },
    { strikes: strike.crows, build: (x, y, clearance, random) => {
      const weaveX = side(random) * (1.8 + random());
      return { flyers: spread(6, 2.2, x, y, clearance + 1.1, random).map((spot) => ({ look: 'plane', r: 0.55, ...spot, weaveX, weaveY: 0.6, often: 0.05 })) };
    } },
    { strikes: strike.crows, build: (...where) => ({ flyers: floating('doodle', 0.95, 5, { x: 1.3, y: 0.7 }, 0.05)(...where) }) },
    { strikes: strike.goblins, build: thrown('pencil', 0.45, 7, 2) },
  ],
};

/** The dangers of a world, one after another in a random order. None comes again before the others did. */
function* shuffled(realm: (typeof REALMS)[number], random: Random): Generator<Danger, never> {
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

/** What he flew past in the last seconds, and where he was at each distance. For the time portal. */
export interface Past {
  obstacles: readonly Obstacle[];
  track: readonly (Point & { at: number })[];
}

/** Bosses that also feel at home elsewhere, for an ambush. */
const AMBUSHERS = ['eagle', 'dragon', 'yeti', 'zeus', 'airship'] as const satisfies Boss[];

const empty = { bars: [], flyers: [], goblins: [], strikes: 0, pickups: [] } satisfies Partial<Obstacle>;

/** The last seconds once more, with some more room, and with himself in the way. */
function again({ obstacles, track }: Past, { at, x, y }: Point & { at: number }, gap: number, speed: number, random: Random): Obstacle[] {
  const known = obstacles.filter(({ gates, portal, bars, flyers }) => !gates && !portal && bars.length + flyers.length > 0).slice(-14);
  if (known.length === 0) return [];
  const made: Obstacle[] = [];
  const stretch = 1.5;
  // About as long as the other worlds. If he remembers less, it comes again.
  const count = Math.min(14, Math.max(5, Math.round((TUNING.warp.seconds * 0.8 * speed) / (gap * stretch))));
  let before = { at, x, y };
  for (let k = 0; k < count; k++) {
    const i = Math.max(0, known.length - count) + k;
    const old = known[i % known.length];
    const joined = i > 0 && i % known.length > 0;
    const here = { at: before.at + (k === 0 ? gap * 2 : joined ? Math.max(gap, old.at - known[i % known.length - 1].at) * stretch : gap * 2), ...old.path };
    if (joined && k > 0) {
      // Halfway there he meets himself, right where he was.
      const middle = (known[i % known.length - 1].at + old.at) / 2;
      const was = track.findLast((spot) => spot.at <= middle);
      const then = track.findLast((spot) => spot.at <= middle - 25);
      if (was && then) {
        const way = { x: (before.x + here.x) / 2, y: (before.y + here.y) / 2 };
        const room = 2.3;
        const away = Math.hypot(way.x - was.x, way.y - was.y);
        if (away < room) {
          const turn = away < 0.1 ? 0 : Math.atan2(way.y - was.y, way.x - was.x);
          // Around him, on the first side that has the space.
          for (const more of [0, 0.7, -0.7, 1.4, -1.4, Math.PI]) {
            [way.x, way.y] = [was.x + Math.cos(turn + more) * room, was.y + Math.sin(turn + more) * room];
            if (Math.abs(way.x) <= PATH.side && way.y >= PATH.low && way.y <= PATH.high) break;
          }
        }
        const spot = { at: (before.at + here.at) / 2, ...way };
        made.push({
          ...empty, at: spot.at, path: way, realm: 'past', pickups: random() < 0.5 ? coinTrail(before, spot) : [],
          flyers: [{ look: 'echo', r: 0.6, x: was.x, y: was.y, ...still, starts: 70, from: { x: then.x, y: then.y } }],
        });
        before = spot;
      }
    }
    made.push({
      ...empty, at: here.at, path: old.path, bars: old.bars, flyers: old.flyers.map((flyer) => ({ ...flyer })), goblins: old.goblins, slide: old.slide, strikes: old.strikes,
    });
    before = here;
  }
  return made;
}

/**
 * Everything he meets behind a portal at (x, y), from the distance `at` on. It is as hard as the
 * flight was when he left. The last one is the way back, in the same place as the portal.
 */
export function behind({ realm, seed, twist }: Portal, { at, x, y }: Point & { at: number }, handling: Handling, pace: Pace, past?: Past): Obstacle[] {
  const random = seeded(seed);
  const stage = pace.at(at);
  // There is a little more room in the safe worlds.
  const clearance = pace.clearanceAt(at) * (twist ? 1 : 1.08);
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

  if (twist === 'time' && past) {
    const obstacles = again(past, { at, x, y }, gap, speed, random);
    // Without a past it is just a wild mix of worlds.
    const last = obstacles.at(-1);
    if (last) return [...obstacles, { ...empty, at: last.at + gap * 2.2, path: { x, y }, realm, portal: true }];
  }

  const obstacles: Obstacle[] = [];
  const homes = realm === 'glitch' || realm === 'past' ? REALMS : [realm];
  const dangers = homes.map((home) => shuffled(home, random));
  const boss = AMBUSHERS[Math.floor(random() * AMBUSHERS.length)];
  const count = twist === 'red' ? warp.ambush : Math.round((twist === 'gold' ? warp.rush : warp.seconds) / (spacing / speed));
  let before = { at, x, y };
  for (let i = 0; i < count; i++) {
    const here = {
      // Time to look around first.
      at: before.at + gap * (i === 0 ? 2 : 1),
      x: pick(before.x, handling.sideSpeed - (realm === 'edsa' ? warp.horn * handling.wind : 0), -PATH.side, PATH.side),
      y: pick(before.y, handling.climbSpeed - (twist === 'upside' ? warp.fallsUp * 0.5 : 0), PATH.low, PATH.high),
    };
    if (twist === 'gold') {
      // Nothing but coins, in rows that swing out to both sides.
      const bulge = { x: side(random) * 3.5, y: (random() * 2 - 1) * 2 };
      obstacles.push({ ...empty, realm, at: here.at, path: { x: here.x, y: here.y }, pickups: [
        ...coinTrail(before, here), ...coinTrail(before, here, bulge), ...coinTrail(before, here, { x: -bulge.x, y: -bulge.y }),
      ].sort((a, b) => a.at - b.at) });
      before = here;
      continue;
    }
    if (twist === 'red') {
      const { bars, flyers, from, gap: rest, freezes } = attackOf(boss, {
        turn: i, x: here.x, y: here.y, before, clearance, random, eagles: 1, rage: STAGES[0].rage, furious: false, storm: false, copied: undefined,
      });
      const where = { at: (before.at + here.at) / 2, x: (before.x + here.x) / 2, y: (before.y + here.y) / 2, to: { x: here.x, y: here.y } };
      obstacles.push({
        ...empty, realm, at: here.at, path: { x: here.x, y: here.y }, bars, flyers, freezes, strikes: bosses.ahead,
        boss: { kind: boss, turn: i, left: count - 1 - i, pays: 0.6, furious: false, from }, debut: i === 0 ? BOSS_NAMES[boss].comes : undefined,
        pickups: i === 1 ? [{ kind: 'firework', ...where }] : coinTrail(before, here),
      });
      before = { ...here, at: here.at + gap * (rest - 1) };
      continue;
    }
    const home = Math.floor(random() * homes.length);
    const danger: Danger = dangers[home].next().value;
    const { bars = [], flyers = [], goblins = [], ...rest } = danger.build(here.x, here.y, clearance, random);
    const slide = danger.slide && random() < stage.slides ? { x: danger.slide.x * side(random), y: danger.slide.y * side(random) } : rest.slide;
    // Plenty of coins, for those who dare, and one power halfway.
    const pickups: Pickup[] = i === Math.floor(count / 2) ? [powerBetween(before, here, random, powerFor(random(), false))]
      : random() < warp.coins || twist === 'glitch' ? coinTrail(before, here) : pickupsBetween(before, here, random, stage);
    // A page of his story hides in a corner, far from the way.
    if (realm === 'nest' && i === Math.floor(count / 2) + 1) {
      pickups.push({ kind: 'page', at: (before.at + here.at) / 2, x: here.x + before.x > 0 ? -7.5 : 7.5, y: here.y + before.y > 16 ? 3.2 : 13, to: { x: here.x, y: here.y } });
    }
    obstacles.push({ ...rest, slide, bars, flyers, goblins, realm: homes[home], at: here.at, path: { x: here.x, y: here.y }, strikes: danger.strikes, pickups });
    before = here;
  }
  obstacles.push({ ...empty, at: before.at + gap * 2.2, path: { x, y }, realm, portal: true });
  return obstacles;
}
