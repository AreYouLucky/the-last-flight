import { TUNING } from '../config.ts';

/** How he flies. The numbers in `TUNING.steering`, changed by what he wears. */
export interface Handling {
  sideSpeed: number;
  climbSpeed: number;
  response: number;
  settle: number;
  sink: number;
  /** Times the normal flying speed. */
  speed: number;
  /** How much the wind pushes him: 1 is normal, 0 is not at all. */
  wind: number;
  /** How much rain and snow weigh him down. */
  wet: number;
  /** How much bad weather shortens his view. */
  murk: number;
}

export type Slot = 'wings' | 'engine' | 'tail' | 'head' | 'armor' | 'part';

export interface Item {
  id: string;
  name: string;
  about: string;
  /** Each number multiplies that part of his handling. Leave out what doesn't change. */
  effects: Partial<Handling>;
  /** What each level adds to a part of his handling that the item doesn't change by itself. */
  grows?: Partial<Handling>;
  /** What each level does, in a few words. */
  upgrade: string;
  /** Only for armor: what it costs, how many hearts it adds, and how much more its levels cost. */
  price?: number;
  hearts?: number;
  dearer?: number;
  /** Can't be bought: only found in an ambush behind a portal. */
  found?: true;
}

/** Everything but armor is free and open from the start. Each has a good and a bad side. */
export const EQUIPMENT: Record<Slot, readonly Item[]> = {
  wings: [
    {
      id: 'canvas', name: 'Canvas wings', about: 'Steady and forgiving. The first pair he built.',
      effects: {}, grows: { response: 0.035, sideSpeed: 0.015 }, upgrade: 'Quicker turns',
    },
    {
      id: 'swallow', name: 'Swallow wings', about: 'Fast, sharp turns. Sinks quickly.', upgrade: 'Sharper turns, sinks less',
      effects: { sideSpeed: 1.15, response: 1.3, sink: 1.9, speed: 1.08 },
    },
    {
      id: 'albatross', name: 'Albatross wings', about: 'Slow and floaty. Wind pushes them harder.', upgrade: 'Faster, steadier in wind',
      effects: { speed: 0.88, sink: 0.3, response: 0.82, wind: 1.3 },
    },
  ],
  engine: [
    {
      id: 'clockwork', name: 'Clockwork', about: 'Wound by hand. Never surprises him.',
      effects: {}, grows: { climbSpeed: 0.025, sideSpeed: 0.015 }, upgrade: 'A little more power',
    },
    {
      id: 'kettle', name: 'Kettle engine', about: 'Steam gives a strong climb. Heavy to turn.', upgrade: 'Stronger climb, less heavy',
      effects: { climbSpeed: 1.25, speed: 1.05, response: 0.88 },
    },
    {
      id: 'propeller', name: 'Propeller', about: 'Slides sideways fast. Climbs slower.', upgrade: 'Faster sideways, climbs better',
      effects: { sideSpeed: 1.16, climbSpeed: 0.88 },
    },
  ],
  tail: [
    {
      id: 'feathers', name: 'His own tail', about: 'Just feathers.',
      effects: {}, grows: { settle: 0.05, sink: -0.06 }, upgrade: 'Steadier, glides longer',
    },
    {
      id: 'rudder', name: 'Rudder', about: 'Stops drifting sooner. A little slower sideways.', upgrade: 'Stops sooner, slides faster',
      effects: { settle: 1.6, sideSpeed: 0.94 },
    },
    {
      id: 'kite', name: 'Kite tail', about: 'Steady in wind. A little slower to climb.', upgrade: 'Steadier in wind, climbs better',
      effects: { wind: 0.4, climbSpeed: 0.93 },
    },
  ],
  head: [
    {
      id: 'goggles', name: 'Brass goggles', about: 'They look the part.',
      effects: {}, grows: { murk: -0.07, wet: -0.07 }, upgrade: 'Sees better in bad weather',
    },
    {
      id: 'lamp', name: 'Miner’s lamp', about: 'Sees further in bad weather. Slower to answer.', upgrade: 'Brighter, quicker to answer',
      effects: { murk: 0.4, response: 0.94 },
    },
    {
      id: 'rainhat', name: 'Rain hat', about: 'Rain and snow barely slow him. Catches the wind.', upgrade: 'Drier, catches less wind',
      effects: { wet: 0.25, wind: 1.15 },
    },
  ],
  armor: [
    { id: 'none', name: 'No armor', about: 'Light as a feather.', effects: {}, upgrade: '' },
    {
      id: 'padded', name: 'Padded vest', about: '1 more heart. A little slower to turn.', upgrade: 'Lighter. Level 5: 1 more heart',
      effects: { response: 0.95 }, price: 600, hearts: 1, dearer: 1,
    },
    {
      id: 'iron', name: 'Iron plate', about: '2 more hearts. Heavy: sinks and turns slowly.', upgrade: 'Lighter. Level 5: 1 more heart',
      effects: { response: 0.88, climbSpeed: 0.94, sink: 1.5 }, price: 2_500, hearts: 2, dearer: 1.6,
    },
    {
      id: 'scale', name: 'Dragon scales', about: '3 more hearts. Not as heavy as iron.', upgrade: 'Lighter. Level 5: 1 more heart',
      effects: { response: 0.92, sink: 1.25 }, price: 9_000, hearts: 3, dearer: 2.5,
    },
  ],
  part: [
    { id: 'plain', name: 'No rare part', about: 'Beat an ambush behind a portal to find one.', effects: {}, upgrade: '' },
    { id: 'phoenix', name: 'Phoenix feather', about: 'Climbs faster. Still warm.', effects: { climbSpeed: 1.06 }, upgrade: '', found: true },
    { id: 'rivet', name: 'Storm rivets', about: 'Wind pushes him less.', effects: { wind: 0.8 }, upgrade: '', found: true },
    { id: 'silk', name: 'Moon silk', about: 'Glides longer.', effects: { sink: 0.8 }, upgrade: '', found: true },
    { id: 'spring', name: 'Swift spring', about: 'Answers quicker.', effects: { response: 1.08 }, upgrade: '', found: true },
    { id: 'crystal', name: 'Sun crystal', about: 'Slides sideways faster.', effects: { sideSpeed: 1.05 }, upgrade: '', found: true },
  ],
};

export const SLOTS = Object.keys(EQUIPMENT) as Slot[];
/** What the leaderboard knows about. Armor stays between him and the feathers. */
export const BOARD_SLOTS = ['wings', 'engine', 'tail', 'head'] as const satisfies Slot[];

export const CANVAS_COLORS = [0xefc77f, 0xf2ead8, 0xe07a5f, 0x81a88d, 0x6d9dc5, 0xb591c4] as const;
export const TRIM_COLORS = [0x3f8f92, 0xd63d2e, 0xe3a62f, 0x3d405b, 0x7a4c2e, 0xf4f1de] as const;

/** What he wears: one item in each slot, the colours of his wings, and the level of everything he paid for. */
export type Kit = Record<Slot, string> & { canvas: number; trim: number; levels: Readonly<Record<string, number>> };

export const FIRST_KIT: Kit = {
  wings: 'canvas', engine: 'clockwork', tail: 'feathers', head: 'goggles', armor: 'none', part: 'plain', canvas: 0, trim: 0, levels: {},
};

export const itemIn = (slot: Slot, id: string): Item =>
  EQUIPMENT[slot].find((item) => item.id === id) ?? EQUIPMENT[slot][0];

/** The level of an item: 1 for a new one, and 0 for what isn't his yet. */
export const levelOf = ({ levels }: Pick<Kit, 'levels'>, item: Item): number => levels[item.id] ?? (item.price || item.found ? 0 : 1);

/** A rare part he doesn't have yet, or null if he has them all. `dice` is a number from 0 to 1. */
export function nextPart(kit: Kit, dice: number): Item | null {
  const missing = EQUIPMENT.part.filter((item) => levelOf(kit, item) === 0);
  return missing[Math.floor(dice * missing.length)] ?? null;
}

/** What the next level costs, or the item itself if it isn't his yet. Null if it can't get any better. */
export function costOf(kit: Kit, item: Item): number | null {
  const { costs, most } = TUNING.upgrades;
  const level = levelOf(kit, item);
  if (level === 0) return item.price ?? null;
  return level >= most || item.upgrade === '' ? null : Math.round(costs[level - 1] * (item.dearer ?? 1));
}

/** His kit with the item bought, or one level better. */
export const improve = (kit: Kit, item: Item): Kit => ({ ...kit, levels: { ...kit.levels, [item.id]: levelOf(kit, item) + 1 } });

/** How many hearts his armor adds. */
export function heartsOf(kit: Kit): number {
  const armor = itemIn('armor', kit.armor);
  return (armor.hearts ?? 0) + Number(armor.hearts !== undefined && levelOf(kit, armor) >= TUNING.upgrades.most);
}

/** Makes a safe kit out of anything, such as an old or damaged save. */
export function readKit(saved: unknown): Kit {
  const from = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<Record<keyof Kit, unknown>>;
  const color = (value: unknown, count: number) =>
    Number.isInteger(value) && (value as number) >= 0 && (value as number) < count ? (value as number) : 0;
  const kit = { canvas: color(from.canvas, CANVAS_COLORS.length), trim: color(from.trim, TRIM_COLORS.length) } as Kit;
  const levels = (typeof from.levels === 'object' && from.levels !== null ? from.levels : {}) as Record<string, unknown>;
  const mine: Record<string, number> = {};
  for (const item of SLOTS.flatMap((slot) => EQUIPMENT[slot])) {
    const level = levels[item.id];
    if (Number.isInteger(level) && (level as number) >= 1 && (item.upgrade !== '' || item.found)) mine[item.id] = item.found ? 1 : Math.min(TUNING.upgrades.most, level as number);
  }
  kit.levels = mine;
  for (const slot of SLOTS) {
    const item = itemIn(slot, String(from[slot]));
    // Armor and rare parts have to be his.
    kit[slot] = levelOf(kit, item) > 0 ? item.id : EQUIPMENT[slot][0].id;
  }
  return kit;
}

const PLAIN: Handling = { ...TUNING.steering, speed: 1, wind: 1, wet: 1, murk: 1 };

/** Less of these is better. */
const LESS: (keyof Handling)[] = ['sink', 'wind', 'wet', 'murk'];

export function handlingOf(kit: Kit): Handling {
  const { better, milder } = TUNING.upgrades;
  const handling = { ...PLAIN };
  for (const slot of SLOTS) {
    const item = itemIn(slot, kit[slot]);
    const more = Math.max(0, levelOf(kit, item) - 1);
    for (const [key, times] of Object.entries(item.effects) as [keyof Handling, number][]) {
      const good = times > 1 !== LESS.includes(key);
      handling[key] *= Math.max(0.1, 1 + (times - 1) * (good ? 1 + better * more : 1 - milder * more));
    }
    for (const [key, step] of Object.entries(item.grows ?? {}) as [keyof Handling, number][]) handling[key] *= 1 + step * more;
  }
  return handling;
}

/**
 * What the course is built for: his equipment as good as new. So every level makes the same course easier, instead of
 * putting the gaps further apart. Only his speed counts as it is, because it decides how soon the next obstacle comes.
 */
export const plainHandling = (kit: Kit): Handling => ({ ...handlingOf({ ...kit, part: 'plain', levels: {} }), speed: handlingOf(kit).speed });

/** Handling as five scores from 0 to 1, where 0.5 is the first kit. */
export function scoresOf(kit: Kit): { name: string; score: number }[] {
  const now = handlingOf(kit);
  /** `spread` is the change that would fill the bar. */
  const score = (ratio: number, spread: number) => Math.min(1, Math.max(0.08, 0.5 + (ratio - 1) / (2 * spread)));
  const { sideSpeed, climbSpeed, response, settle, sink } = PLAIN;
  return [
    { name: 'Speed', score: score(now.speed, 0.16) },
    { name: 'Turning', score: score((now.sideSpeed / sideSpeed) * 0.5 + (now.response / response) * 0.35 + (now.settle / settle) * 0.15, 0.3) },
    { name: 'Climbing', score: score(now.climbSpeed / climbSpeed, 0.3) },
    { name: 'Gliding', score: score(2 - now.sink / sink, 1) },
    { name: 'Weather', score: score(3 - (now.wind + now.wet + now.murk) / 1.5, 1) },
  ];
}
