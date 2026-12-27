import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TUNING } from '../src/config.ts';
import { autopilot } from '../src/flight/autopilot.ts';
import { EQUIPMENT, FIRST_KIT, type Kit } from '../src/flight/equipment.ts';
import { Flight, type Happening } from '../src/flight/flight.ts';
import { LESSON } from '../src/flight/lesson.ts';
import { seeded } from '../src/flight/random.ts';
import { Recorder, raceFrom } from '../src/race.ts';

const start = (seed = 1, kit: Kit = FIRST_KIT) => new Flight(kit, seeded(seed), { lesson: true });
const still = { x: 0, y: 0 };

/** Heads for the next coin, or else for the next gap. */
function collect(flight: Flight) {
  const next = flight.pickups.find(({ at }) => at > flight.at);
  if (!next || flight.obstacles.some(({ at }) => at > flight.at && at < next.at)) return autopilot(flight);
  const lean = (value: number) => Math.min(1, Math.max(-1, value));
  return { x: lean(next.x - flight.x), y: lean(next.y - flight.y + 0.2) };
}

/** Flies until the lesson is over, or for a minute. */
function learn(flight: Flight, steer: (flight: Flight) => { x: number; y: number }, each: (news: Happening[], seconds: number) => void = () => {}): number {
  let seconds = 0;
  for (; flight.teaching !== 'real' && seconds < 60; seconds += 1 / 60) {
    flight.step(1 / 60, steer(flight));
    each(flight.news(), seconds);
  }
  return seconds;
}

test('the lesson takes about 20 seconds: steer, climb, coins and a firework, one after another', () => {
  const flight = start();
  const steps: string[] = [];
  let bumps = 0;
  const seconds = learn(flight, collect, (news) => {
    for (const { kind, note } of news) {
      if (kind === 'lesson') steps.push(note!);
      if (kind === 'bump') bumps += 1;
    }
    // He needs a moment to read it.
    if (flight.teaching === 'firework' && flight.at > LESSON.blocked - 30) flight.fire();
  });
  assert.deepEqual(steps, ['steer', 'climb', 'coins', 'firework', 'real']);
  assert.equal(bumps, 0);
  assert.ok(flight.coins >= 8, `${flight.coins} coins`);
  assert.ok(seconds > 14 && seconds < 24, `${seconds} s`);
});

test('nobody can fail the lesson, whatever they do', () => {
  const ways = [() => still, () => ({ x: 1, y: 1 }), () => ({ x: -1, y: -1 }), () => ({ x: 0, y: -1 })];
  for (const [i, steer] of ways.entries()) {
    const flight = start(i);
    const { hearts } = flight;
    const seconds = learn(flight, steer);
    assert.equal(flight.crashed, false);
    assert.equal(flight.hearts, hearts);
    assert.equal(flight.teaching, 'real');
    assert.ok(seconds < 30, `${seconds} s`);
  }
});

test('the firework gets him through the wall, right away or at the last moment, with any gear', () => {
  for (const wings of EQUIPMENT.wings) for (const engine of EQUIPMENT.engine) for (const wait of [0, 20, 60, 72]) {
    const flight = start(3, { ...FIRST_KIT, wings: wings.id, engine: engine.id });
    // Wasted before he needs it.
    flight.fire();
    const news: Happening['kind'][] = [];
    learn(flight, autopilot, (happened) => {
      news.push(...happened.map(({ kind }) => kind));
      if (flight.teaching === 'firework' && flight.at > LESSON.steps[3].from + wait) flight.fire();
    });
    assert.ok(news.includes('smash') && !news.includes('bump'), `${wings.id}, ${engine.id}, after ${wait} m`);
  }
});

test('the real flight starts from nothing, and is as gentle as any other', () => {
  const flight = start(7);
  learn(flight, autopilot, () => {
    assert.ok(flight.points === 0 || flight.teaching === 'real');
    if (flight.teaching === 'firework') flight.fire();
  });
  assert.ok(flight.metres <= 1 && flight.points <= 1 && flight.time < 0.1 && flight.fireworks >= TUNING.firework.first);
  assert.equal(flight.stage, 0);
  assert.equal(flight.conditions.sky, 'clear');
  const ahead = flight.obstacles.filter(({ at }) => at > flight.at);
  assert.equal(ahead[0].at, LESSON.metres + TUNING.course.firstObstacle);
  const { obstacles } = new Flight(FIRST_KIT, seeded(7));
  assert.ok(Math.abs(ahead[1].at - ahead[0].at - (obstacles[1].at - obstacles[0].at)) < 0.01, 'just as fast');
  // From here on it is a normal flight: he can be hurt, and the metres count.
  const { hearts } = flight;
  for (let i = 0; i < 60 * 60 && flight.hearts === hearts && !flight.crashed; i++) flight.step(1 / 60, still);
  assert.ok(flight.hearts < hearts);
  assert.ok(flight.metres > 50);
});

test('after the lesson a careful player gets as far as in any other flight', () => {
  for (let seed = 0; seed < 12; seed++) {
    const flight = start(seed);
    while (!flight.crashed && flight.metres < 400) {
      if (flight.teaching === 'firework') flight.fire();
      flight.step(1 / 60, autopilot(flight));
    }
    assert.equal(flight.crashed, false, `seed ${seed}, at ${flight.metres} m`);
  }
});

test('other flights are the same as ever, and nobody races against a lesson', () => {
  const plain = new Flight(FIRST_KIT, undefined, { seed: 5 });
  assert.equal(plain.lesson, false);
  assert.equal(plain.learning, false);
  assert.equal(plain.obstacles[0].at, TUNING.course.firstObstacle);
  const flight = start(2);
  const recorder = new Recorder();
  while (!flight.crashed && flight.metres < 300) {
    flight.step(1 / 60, autopilot(flight));
    recorder.note(flight);
  }
  assert.equal(raceFrom(flight, recorder, FIRST_KIT, 'A'), null);
});
