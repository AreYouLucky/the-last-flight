import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIRST_KIT } from '../src/flight/equipment.ts';
import { Flight } from '../src/flight/flight.ts';
import { seeded, stepFairly } from './pilot.ts';

test('a pilot using only the direction buttons can fly 8 km', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed));
    while (flight.at < 8_000) {
      stepFairly(flight);
      assert.ok(!flight.crashed, `seed ${seed}: crashed at ${flight.metres} m, x ${flight.x.toFixed(1)}, y ${flight.y.toFixed(1)}`);
    }
  }
});
