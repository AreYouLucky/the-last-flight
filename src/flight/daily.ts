import { EQUIPMENT, FIRST_KIT, type Kit } from './equipment.ts';
import { Flight } from './flight.ts';
import { seeded } from './random.ts';

/** Days change at midnight in the Philippines, for everyone at once. The database counts them the same way. */
const AHEAD_OF_UTC = 8 * 3600_000;
const DAY = 24 * 3600_000;

/** The day it is now, such as 2026-12-25. */
export const today = (now = Date.now()): string => new Date(now + AHEAD_OF_UTC).toISOString().slice(0, 10);

/** Whole hours until the next daily flight, at least 1. */
export const hoursLeft = (now = Date.now()): number => Math.ceil((DAY - ((now + AHEAD_OF_UTC) % DAY)) / 3600_000);

/** A number of its own for each day. */
export function seedOf(day: string): number {
  let seed = 2166136261;
  for (const letter of day) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
  return seed >>> 0;
}

/** What everyone wears that day. */
export function kitOf(day: string): Kit {
  const random = seeded(seedOf(day));
  const pick = <T extends { id: string }>(items: readonly T[]) => items[Math.floor(random() * items.length)].id;
  return { ...FIRST_KIT, wings: pick(EQUIPMENT.wings), engine: pick(EQUIPMENT.engine), tail: pick(EQUIPMENT.tail), head: pick(EQUIPMENT.head) };
}

/** The same flight for everyone, all day. */
export const dailyFlight = (day: string): Flight => new Flight(kitOf(day), undefined, { seed: seedOf(day), mode: 'daily' });
