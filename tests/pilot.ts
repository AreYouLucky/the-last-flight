import assert from 'node:assert/strict';
import { autopilot } from '../src/flight/autopilot.ts';
import { STAGES } from '../src/config.ts';
import { EQUIPMENT, FIRST_KIT, type Kit } from '../src/flight/equipment.ts';
import { Flight } from '../src/flight/flight.ts';
import { isPower } from '../src/flight/pickups.ts';

/** A small seeded random generator (mulberry32), so a failure can be repeated. */
export function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every way to combine the equipment. */
export const everyKit: Kit[] = EQUIPMENT.wings.flatMap((wings) => EQUIPMENT.engine.flatMap((engine) =>
  EQUIPMENT.tail.flatMap((tail) => EQUIPMENT.head.map((head) => (
    { ...FIRST_KIT, wings: wings.id, engine: engine.id, tail: tail.id, head: head.id })))));

/** One step without eggs and with one heart: anything else would hide an unfair obstacle. */
export function stepFairly(flight: Flight): void {
  const egg = flight.pickups.findIndex(({ kind }) => isPower(kind));
  if (egg >= 0) flight.pickups.splice(egg, 1);
  flight.hearts = 1;
  flight.step(1 / 60, autopilot(flight));
}

/** Flies 6 km with everything that goes with one pair of wings. Slow, so each pair has its own file to run side by side. */
export function flyEveryKitWith(wings: string): void {
  const kits = everyKit.filter((kit) => kit.wings === wings);
  assert.equal(kits.length, 27);
  for (const kit of kits) {
    for (let seed = 1; seed <= 9; seed++) {
      const flight = new Flight(kit, seeded(seed * 31));
      // The last three start with enough points to see the hardest stages for longer.
      if (seed > 6) flight.bonus = STAGES[seed - 5].from - 500;
      while (flight.at < 6_000) {
        stepFairly(flight);
        assert.ok(!flight.crashed, `${Object.values(kit).join(' ')}, seed ${seed}: crashed at ${flight.metres} m, stage ${flight.stage}, in ${flight.conditions.sky}`);
      }
    }
  }
}
