import assert from 'node:assert/strict';
import { STAGES } from '../src/config.ts';
import { autopilot } from '../src/flight/autopilot.ts';
import { type Direction, Flight, type Happening } from '../src/flight/flight.ts';
import { REALMS, type Realm, TWISTS, type Twist } from '../src/flight/portals.ts';
import { everyKit, seeded, stepFairly } from './pilot.ts';

/** Steers through the next portal once nothing is in between, and flies on like always until then. */
export function steer(flight: Flight): Direction {
  const portal = flight.pickups.find(({ kind, at }) => kind === 'portal' && at > flight.at);
  const between = flight.obstacles.some(({ at }) => at > flight.at - 2.5 && at < (portal?.at ?? 0));
  if (!portal || between) return autopilot(flight);
  return autopilot(Object.assign(Object.create(flight) as Flight, { obstacles: [{ at: portal.at, path: { x: portal.x, y: portal.y } }] }));
}

/** Puts a portal right in front of him, or flies on until he is through one. */
export function through(flight: Flight, realm?: Realm, seed = 1, twist?: Twist): Happening[] {
  const news: Happening[] = [];
  if (realm) flight.pickups.push({ kind: 'portal', at: flight.at + 1, x: flight.x, y: flight.y, to: { x: 0, y: 8 }, portal: { realm, seed, twist } });
  while (!flight.warp) {
    flight.hearts = 3;
    flight.step(1 / 60, steer(flight));
    news.push(...flight.news());
    assert.ok(flight.at < 14_000, 'no portal');
  }
  return news;
}

/** Every kind of portal: each world as it is, and each twist somewhere. */
export const DOORS: { realm: Realm; twist?: Twist }[] = [
  ...REALMS.map((realm) => ({ realm })),
  ...TWISTS.map((twist, i) => ({ realm: (twist === 'glitch' ? 'glitch' : twist === 'time' ? 'past' : REALMS[(i * 4) % REALMS.length]) as Realm, twist })),
];

/** A third of all kits for each world and stage, another third each time. Slow, so each half has its own file. */
export function throughEveryWorld(half: 0 | 1): void {
  everyKit.forEach((kit, k) => {
    DOORS.forEach(({ realm, twist }, r) => {
      if (r % 2 !== half) return;
      for (const [s, { from }] of STAGES.entries()) {
        if ((k + r + s) % 3 > 0) continue;
        const flight = new Flight(kit, seeded(from + r + 5));
        flight.bonus = from;
        while (flight.at < 700) { flight.hearts = 3; flight.step(1 / 60, autopilot(flight)); }
        flight.hearts = 3;
        through(flight, realm, from + r * 7 + k, twist);
        flight.safe = 0;
        while (flight.warp) {
          stepFairly(flight);
          assert.ok(!flight.crashed, `${realm} ${twist}, stage at ${from}, ${Object.values(kit).join(' ')}, ${k}: ${flight.cause}`);
        }
      }
    });
  });
}
