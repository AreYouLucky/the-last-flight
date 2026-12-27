import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STAGES, TUNING } from '../src/config.ts';
import { Course, type Obstacle, roomToSpare, slideAt } from '../src/flight/course.ts';
import { FIRST_KIT, handlingOf } from '../src/flight/equipment.ts';
import { Flight } from '../src/flight/flight.ts';
import { seeded, stepFairly } from './pilot.ts';

const [, DANGER, MOVING, NIGHT, NIGHTMARE] = STAGES.keys();

/** The obstacles of one stage, far enough into it to show what it can do. */
function obstaclesOf(stage: number, seed: number, count = 150): Obstacle[] {
  const course = new Course(handlingOf(FIRST_KIT), seeded(seed));
  // The dangers of the start join first, one by one.
  while (course.upcoming < 3000) course.next(2500);
  return Array.from({ length: count }, () => course.next(STAGES[stage].from));
}

test('the stages start at their scores, in order and with a warning', () => {
  assert.equal(STAGES[DANGER].from, 3000);
  for (let seed = 1; seed <= 10; seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed));
    const called: string[] = [];
    let speed = flight.speed;
    while (flight.at < 9_000) {
      stepFairly(flight);
      assert.ok(!flight.crashed, `seed ${seed}: crashed at ${flight.metres} m`);
      if (flight.at > 500 && flight.boost === 0 && flight.gush === 0) assert.ok(flight.speed - speed < 0.55, 'he speeds up smoothly');
      ({ speed } = flight);
      for (const { kind, note, ahead } of flight.news()) {
        if (kind !== 'stage') continue;
        called.push(note ?? '');
        assert.ok(ahead > 100, `${note} comes without warning`);
        const { from } = STAGES[called.length];
        // A long boss fight can pay a lot at once, just before.
        assert.ok(flight.points >= from && flight.points < from + 6000, `${note} at ${flight.points}`);
      }
    }
    assert.deepEqual(called, STAGES.slice(1).map(({ name }) => name));
  }
});

test('every stage is faster and tighter than the one before it, with fewer rescues', () => {
  STAGES.slice(1).forEach((stage, i) => {
    const before = STAGES[i];
    assert.ok(stage.from > before.from && stage.worth >= before.worth && stage.speed >= before.speed);
    assert.ok(stage.clearance <= before.clearance && stage.seconds <= before.seconds && stage.rescues <= before.rescues);
  });
  const rescuesIn = (stage: number) => {
    let found = 0;
    for (let seed = 1; seed <= 20; seed++) {
      for (const { pickups, boss } of obstaclesOf(stage, seed)) found += boss ? 0 : pickups.filter(({ kind }) => kind === 'firework').length;
    }
    return found;
  };
  const [first, danger, nightmare] = [0, DANGER, NIGHTMARE].map(rescuesIn);
  assert.ok(danger < first * 0.7 && nightmare < danger, `${first}, ${danger}, ${nightmare}`);
});

test('sliding rocks and trunks rest before he gets there, and the way through stays free', () => {
  let slid = 0;
  for (let seed = 1; seed <= 20; seed++) {
    for (const obstacle of obstaclesOf(DANGER, seed)) assert.equal(obstacle.slide, undefined);
    for (const obstacle of obstaclesOf(MOVING, seed)) {
      if (!obstacle.slide) continue;
      slid++;
      const far = Array.from({ length: 60 }, (_, i) => slideAt(obstacle, i + 4)).map(({ x, y }) => Math.hypot(x, y));
      assert.ok(Math.max(...far) > 2, 'it can be seen moving');
      for (let ahead = -3; ahead <= 4; ahead += 0.25) {
        assert.equal(Math.abs(slideAt(obstacle, ahead).x) + Math.abs(slideAt(obstacle, ahead).y), 0);
        const { x, y } = obstacle.path;
        assert.ok(roomToSpare(x, y, ahead, { ...obstacle, flyers: [] }) > 0.9);
      }
    }
  }
  assert.ok(slid > 300, `only ${slid} slide`);
});

test('at night it gets dark slowly, and a lamp helps', () => {
  const sightOf = (head: 'goggles' | 'lamp') => {
    const flight = new Flight({ ...FIRST_KIT, head }, seeded(3));
    flight.bonus = STAGES[NIGHT].from - 1000;
    let sight = 1;
    let night = 0;
    while (flight.at < 3000 || flight.warp) {
      stepFairly(flight);
      // It isn't night in every world.
      if (flight.warp) continue;
      assert.ok(flight.conditions.night - night < 0.02);
      ({ night } = flight.conditions);
      if (flight.stage < NIGHT) assert.equal(night, 0);
      if (night === 1) sight = Math.max(flight.conditions.sight, sight === 1 ? 0 : sight);
    }
    assert.equal(night, 1);
    return sight;
  };
  assert.ok(sightOf('goggles') < 0.65);
  assert.ok(sightOf('lamp') > sightOf('goggles') + 0.1);
});

test('two eagles share the attack in the nightmare, and leave a way through', () => {
  let doubles = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const course = new Course(handlingOf(FIRST_KIT), seeded(seed));
    while (course.upcoming < 3000) course.next(2500);
    // The score has to rise, or no other boss would come.
    const attacks = Array.from({ length: 300 }, (_, i) => course.next(STAGES[NIGHTMARE].from + i * 100));
    for (const { boss, flyers, path, at } of attacks) {
      if (boss?.kind !== 'eagle') continue;
      assert.equal(boss.from.length, 2);
      const birds = flyers.filter(({ look }) => look === 'eagle');
      if (birds.length === 0) continue;
      assert.equal(birds.length, 2);
      // eagle.ts finds them at the front of the list.
      assert.ok(flyers.slice(0, 2).every(({ look }) => look === 'eagle'));
      for (const { x, y, r } of birds) assert.ok(Math.hypot(x - path.x, y - path.y) - r - TUNING.hitRadius > 0.9, `at ${at}`);
      assert.ok(Math.hypot(birds[0].x - birds[1].x, birds[0].y - birds[1].y) > 2, 'they do not fly through each other');
      doubles++;
    }
  }
  assert.ok(doubles > 20, `only ${doubles} double swoops`);
});

test('everything is worth more in the later stages', () => {
  const flight = new Flight(FIRST_KIT, seeded(5));
  flight.bonus = STAGES[NIGHT].from;
  while (flight.stage < NIGHT) stepFairly(flight);
  flight.news();
  const { points, metres } = flight;
  let bonus = 0;
  for (let i = 0; i < 600; i++) {
    stepFairly(flight);
    for (const news of flight.news()) {
      bonus += news.points;
      if (news.kind === 'coin') assert.ok(news.points === 20 || news.points === 40);
    }
  }
  const expected = (flight.metres - metres) * 2 + bonus;
  assert.ok(Math.abs(flight.points - points - expected) <= 2, `${flight.points - points} instead of ${expected}`);
});
