import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Bar, Flyer, Obstacle } from '../src/flight/course.ts';
import { type Cause, REPORTS, causeOf, epitaph } from '../src/flight/deaths.ts';
import { FIRST_KIT } from '../src/flight/equipment.ts';
import { Flight } from '../src/flight/flight.ts';

const empty: Obstacle = { at: 0, path: { x: 0, y: 8 }, bars: [], flyers: [], pickups: [], goblins: [], strikes: 0 };
const bar = (look: Bar['look'], burning = false): Bar => ({ look, burning, ax: -9, ay: 12, bx: 9, by: 12, r: 6 });
const flyer = (look: Flyer['look']): Flyer => ({ look, x: 0, y: 12, r: 6, weaveX: 0, weaveY: 0, often: 0 });

/** Flies into one obstacle on his last heart. */
function crashInto(obstacle: Partial<Obstacle>): Flight {
  const flight = new Flight(FIRST_KIT, () => 0.5);
  flight.hearts = 1;
  flight.obstacles.length = 0;
  flight.obstacles.push({ ...empty, at: 25, ...obstacle });
  for (let i = 0; i < 600 && !flight.crashed; i++) flight.step(1 / 60, { x: 0, y: 0 });
  return flight;
}

test('a crash remembers what he flew into', () => {
  assert.equal(crashInto({ bars: [bar('rock')] }).cause, 'rock');
  assert.equal(crashInto({ bars: [bar('log', true)] }).cause, 'fire');
  assert.equal(crashInto({ flyers: [flyer('piranha')] }).cause, 'piranha');
  assert.equal(crashInto({ flyers: [flyer('fireball')] }).cause, 'dragon');
});

test('a flight without a crash has no cause of death', () => {
  assert.equal(new Flight(FIRST_KIT).cause, null);
});

test('lightning is only blamed on Zeus when he threw it', () => {
  assert.equal(causeOf(bar('bolt'), empty), 'lightning');
  assert.equal(causeOf(bar('bolt'), { ...empty, boss: { kind: 'zeus', turn: 0, left: 1, pays: 1, furious: false, from: [] } }), 'zeus');
});

test('every cause has a few short jokes, and never tells the same one twice in a row', () => {
  for (const cause of Object.keys(REPORTS) as Cause[]) {
    const { jokes } = REPORTS[cause];
    assert.ok(jokes.length >= 3, cause);
    for (const joke of jokes) assert.ok(joke.length <= 46, `${joke} is too long for the picture`);
    let last = '';
    for (const chance of [0, 0, 0.99, 0.99, 0.5, 0.5]) {
      const { title, joke } = epitaph(cause, () => chance);
      assert.ok(title.length <= 42, title);
      assert.notEqual(joke, last);
      last = joke;
    }
  }
});
