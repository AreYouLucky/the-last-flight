import assert from 'node:assert/strict';
import { autopilot } from '../src/flight/autopilot.ts';
import { EQUIPMENT, FIRST_KIT, type Kit } from '../src/flight/equipment.ts';
import { Flight } from '../src/flight/flight.ts';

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

/** One step without eggs: a rebirth or a push would hide an unfair obstacle. */
export function stepFairly(flight: Flight): void {
  const egg = flight.pickups.findIndex(({ kind }) => kind === 'push' || kind === 'clone' || kind === 'rebirth');
  if (egg >= 0) flight.pickups.splice(egg, 1);
  flight.step(1 / 60, autopilot(flight));
}

/** Flies 6 km with everything that goes with one pair of wings. Slow, so each pair has its own file to run side by side. */
export function flyEveryKitWith(wings: string): void {
  const kits = everyKit.filter((kit) => kit.wings === wings);
  assert.equal(kits.length, 27);
  for (const kit of kits) {
    for (let seed = 1; seed <= 6; seed++) {
      const flight = new Flight(kit, seeded(seed * 31));
      while (flight.at < 6_000) {
        stepFairly(flight);
        assert.ok(!flight.crashed, `${Object.values(kit).join(' ')}, seed ${seed}: crashed at ${flight.metres} m in ${flight.conditions.sky}`);
      }
    }
  }
}
