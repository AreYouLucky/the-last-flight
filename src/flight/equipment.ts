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

export type Slot = 'wings' | 'engine' | 'tail' | 'head';

export interface Item {
  id: string;
  name: string;
  about: string;
  /** Each number multiplies that part of his handling. Leave out what doesn't change. */
  effects: Partial<Handling>;
}

/** Every item is free and open from the start. Each has a good and a bad side. */
export const EQUIPMENT: Record<Slot, readonly Item[]> = {
  wings: [
    { id: 'canvas', name: 'Canvas wings', about: 'Steady and forgiving. The first pair he built.', effects: {} },
    {
      id: 'swallow', name: 'Swallow wings', about: 'Fast, sharp turns. Sinks quickly.',
      effects: { sideSpeed: 1.15, response: 1.3, sink: 1.9, speed: 1.08 },
    },
    {
      id: 'albatross', name: 'Albatross wings', about: 'Slow and floaty. Wind pushes them harder.',
      effects: { speed: 0.88, sink: 0.3, response: 0.82, wind: 1.3 },
    },
  ],
  engine: [
    { id: 'clockwork', name: 'Clockwork', about: 'Wound by hand. Never surprises him.', effects: {} },
    {
      id: 'kettle', name: 'Kettle engine', about: 'Steam gives a strong climb. Heavy to turn.',
      effects: { climbSpeed: 1.25, speed: 1.05, response: 0.88 },
    },
    {
      id: 'propeller', name: 'Propeller', about: 'Slides sideways fast. Climbs slower.',
      effects: { sideSpeed: 1.16, climbSpeed: 0.88 },
    },
  ],
  tail: [
    { id: 'feathers', name: 'His own tail', about: 'Just feathers.', effects: {} },
    {
      id: 'rudder', name: 'Rudder', about: 'Stops drifting sooner. A little slower sideways.',
      effects: { settle: 1.6, sideSpeed: 0.94 },
    },
    {
      id: 'kite', name: 'Kite tail', about: 'Steady in wind. A little slower to climb.',
      effects: { wind: 0.4, climbSpeed: 0.93 },
    },
  ],
  head: [
    { id: 'goggles', name: 'Brass goggles', about: 'They look the part.', effects: {} },
    {
      id: 'lamp', name: 'Miner’s lamp', about: 'Sees further in bad weather. Slower to answer.',
      effects: { murk: 0.4, response: 0.94 },
    },
    {
      id: 'rainhat', name: 'Rain hat', about: 'Rain and snow barely slow him. Catches the wind.',
      effects: { wet: 0.25, wind: 1.15 },
    },
  ],
};

export const SLOTS = Object.keys(EQUIPMENT) as Slot[];

export const CANVAS_COLORS = [0xefc77f, 0xf2ead8, 0xe07a5f, 0x81a88d, 0x6d9dc5, 0xb591c4] as const;
export const TRIM_COLORS = [0x3f8f92, 0xd63d2e, 0xe3a62f, 0x3d405b, 0x7a4c2e, 0xf4f1de] as const;

/** What he wears: one item in each slot, and the colours of his wings. */
export type Kit = Record<Slot, string> & { canvas: number; trim: number };

export const FIRST_KIT: Kit = {
  wings: 'canvas', engine: 'clockwork', tail: 'feathers', head: 'goggles', canvas: 0, trim: 0,
};

export const itemIn = (slot: Slot, id: string): Item =>
  EQUIPMENT[slot].find((item) => item.id === id) ?? EQUIPMENT[slot][0];

/** Makes a safe kit out of anything, such as an old or damaged save. */
export function readKit(saved: unknown): Kit {
  const from = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<Record<keyof Kit, unknown>>;
  const color = (value: unknown, count: number) =>
    Number.isInteger(value) && (value as number) >= 0 && (value as number) < count ? (value as number) : 0;
  const kit = { canvas: color(from.canvas, CANVAS_COLORS.length), trim: color(from.trim, TRIM_COLORS.length) } as Kit;
  for (const slot of SLOTS) kit[slot] = itemIn(slot, String(from[slot])).id;
  return kit;
}

const PLAIN: Handling = { ...TUNING.steering, speed: 1, wind: 1, wet: 1, murk: 1 };

export function handlingOf(kit: Kit): Handling {
  const handling = { ...PLAIN };
  for (const slot of SLOTS) {
    for (const [key, times] of Object.entries(itemIn(slot, kit[slot]).effects)) handling[key as keyof Handling] *= times;
  }
  return handling;
}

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
