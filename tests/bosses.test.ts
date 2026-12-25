import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STAGES, TUNING } from '../src/config.ts';
import { autopilot } from '../src/flight/autopilot.ts';
import { BOSS_NAMES, type Boss, Bosses } from '../src/flight/bosses.ts';
import { Course, type Obstacle, flyerAt, roomToSpare } from '../src/flight/course.ts';
import { FIRST_KIT, handlingOf } from '../src/flight/equipment.ts';
import { Flight } from '../src/flight/flight.ts';
import { seeded, stepFairly } from './pilot.ts';

const { bosses, hitRadius } = TUNING;
const KINDS = Object.keys(bosses.sets) as Boss[];

/** Every attack of a boss, from many courses in every stage. */
function attacksOf(kind: Boss): Obstacle[] {
  const attacks: Obstacle[] = [];
  for (let seed = 1; seed <= 30; seed++) {
    const course = new Course(handlingOf(FIRST_KIT), seeded(seed));
    while (course.upcoming < 3000) course.next(2500);
    let score: number = Math.max(bosses.first, STAGES[seed % STAGES.length].from);
    for (let i = 0; i < 150; i++) {
      const obstacle = course.next(score);
      score += 60;
      if (obstacle.boss?.kind === kind) attacks.push(obstacle);
    }
  }
  assert.ok(attacks.length > 40, `only ${attacks.length} attacks of the ${kind}`);
  return attacks;
}

test('the bosses come from 1,000 points on, in a random order', () => {
  const orders = new Set<string>();
  for (let seed = 1; seed <= 30; seed++) {
    const plan = new Bosses(seeded(seed));
    assert.equal(plan.next, 1000);
    const order = [plan.pick()];
    let score: number = bosses.first;
    for (let i = 0; i < 23; i++) {
      plan.rest(score, 1);
      assert.ok(plan.next >= score + bosses.rest.least);
      score = plan.next;
      order.push(plan.pick());
    }
    for (let i = 1; i < order.length; i++) assert.notEqual(order[i], order[i - 1]);
    assert.deepEqual([...new Set(order.slice(0, KINDS.length))].sort(), [...KINDS].sort(), 'each comes once before any comes again');
    orders.add(order.join());
  }
  assert.equal(orders.size, 30);
});

test('every attack leaves a way through, all the way from the boss', () => {
  for (const kind of KINDS) {
    for (const obstacle of attacksOf(kind)) {
      const { path, flyers, at } = obstacle;
      for (let ahead = 1.5; ahead >= -1.5; ahead -= 0.5) {
        for (const flyer of flyers) {
          const spot = flyerAt(flyer, ahead);
          const room = Math.hypot(spot.x - path.x, spot.y - path.y) - flyer.r - hitRadius;
          assert.ok(room > 0.4, `${kind} at ${at}: ${room}`);
        }
      }
      assert.ok(roomToSpare(path.x, path.y, 0, obstacle) > 0.4);
    }
  }
});

/** Whole fights in one stage, from the first attack to the last. */
function fightsIn(stage: number): Obstacle[][] {
  const fights: Obstacle[][] = [];
  for (let seed = 1; seed <= 80; seed++) {
    const course = new Course(handlingOf(FIRST_KIT), seeded(seed));
    while (course.upcoming < 3000) course.next(900);
    let score: number = Math.max(bosses.first, STAGES[stage].from);
    for (let i = 0; i < 160; i++) {
      const obstacle = course.next(score);
      // The bosses come often, but the score stays in this stage.
      score = Math.min(score + 60, (STAGES[stage + 1]?.from ?? Infinity) - 1);
      if (obstacle.boss?.turn === 0) fights.push([]);
      if (obstacle.boss) fights.at(-1)?.push(obstacle);
    }
  }
  return fights.filter((fight) => fight.at(-1)?.boss?.left === 0);
}

test('the dragon breathes eight fires at once, five times, and more at higher points', () => {
  const firesIn = (stage: number) => {
    const fights = fightsIn(stage).filter(([first]) => first.boss?.kind === 'dragon');
    assert.ok(fights.length > 5, `only ${fights.length}`);
    for (const fight of fights) assert.equal(fight.length, 5 + STAGES[stage].rage.extra);
    return fights.flat().map(({ flyers }) => flyers.length);
  };
  assert.ok(firesIn(0).every((fires) => fires === 8));
  for (const stage of [1, 2, 3, 4]) assert.ok(firesIn(stage).every((fires) => fires >= 8));
  const average = (fires: number[]) => fires.reduce((a, b) => a + b) / fires.length;
  assert.ok(average(firesIn(4)) > average(firesIn(1)) + 1, `${average(firesIn(1))}, ${average(firesIn(4))}`);
});

test('at higher points the bosses stay longer, attack faster, aim at him, pay more and get furious', () => {
  const speeds = STAGES.map(({ speed }) => speed);
  let before = { sets: 0, rest: Infinity, aimed: -1 };
  STAGES.forEach(({ rage }, stage) => {
    const fights = fightsIn(stage);
    assert.ok(fights.length > 20, `only ${fights.length} in stage ${stage}`);
    let rest = 0;
    let aimed = 0;
    let attacks = 0;
    for (const fight of fights) {
      const { kind, pays } = fight[0].boss!;
      assert.equal(fight.length, bosses.sets[kind] + rage.extra);
      assert.equal(pays, fight.length / bosses.sets[kind]);
      const angry = fight.filter(({ boss }) => boss?.furious);
      assert.equal(angry.length, rage.furious);
      assert.deepEqual(fight.slice(fight.length - rage.furious), angry, 'only the last attacks');
      assert.deepEqual(fight.slice(1).flatMap(({ debut }) => debut ?? []), rage.furious > 0 ? [BOSS_NAMES[kind].rages] : []);
      fight.slice(1).forEach(({ at, flyers }, i) => {
        const { path } = fight[i];
        // In seconds: he flies faster in every stage.
        rest += (at - fight[i].at) / speeds[stage];
        attacks += 1;
        if (kind !== 'eagle' && flyers.some(({ x, y, r }) => Math.hypot(x - path.x, y - path.y) < r + hitRadius)) aimed += 1;
      });
    }
    const now = { sets: fights.flat().length / fights.length, rest: rest / attacks, aimed: aimed / attacks };
    assert.ok(now.sets > before.sets, 'longer');
    if (stage === 0) before = now;
    assert.ok(stage === 0 || (now.rest < before.rest && now.aimed > before.aimed * 1.1), `stage ${stage}: ${JSON.stringify([before, now])}`);
    before = { ...before, sets: now.sets };
  });
});

test('the others throw snakes, shots, yetimites, lightning and nets, from where they are', () => {
  for (const [kind, look] of [['medusa', 'snake'], ['aliens', 'laser'], ['yeti', 'yetimite'], ['zeus', 'spark'], ['nomads', 'net']] as const) {
    for (const { flyers, bars, boss } of attacksOf(kind)) {
      assert.ok(bars.length > 0 || flyers.length >= 3, `${kind}: ${flyers.length}`);
      assert.ok(bars.every((bar) => bar.look === (kind === 'zeus' ? 'bolt' : 'ray')));
      for (const flyer of flyers) {
        assert.equal(flyer.look, look);
        const start = flyerAt({ ...flyer, weaveX: 0, weaveY: 0 }, bosses.ahead);
        assert.ok(boss?.from.some(({ x, y }) => Math.hypot(x - start.x, y - start.y) < 1e-6));
      }
    }
  }
});

test('Poseidon makes the water burst, and whales leap out of it', () => {
  let whales = 0;
  let bursts = 0;
  for (const { flyers, bars, boss } of attacksOf('poseidon')) {
    assert.ok(boss?.furious ? flyers.length > 0 && bars.length > 0 : flyers.length > 0 !== bars.length > 0);
    assert.ok(bars.every(({ look }) => look === 'geyser'));
    for (const flyer of flyers) {
      assert.equal(flyer.look, 'whale');
      assert.ok(flyerAt(flyer, bosses.leap).y < -3, 'it starts under water');
    }
    whales += flyers.length;
    bursts += bars.length;
  }
  assert.ok(whales > 50 && bursts > 50);
});

test('Medusa freezes him for 0.2 seconds with every look, but not while a firework burns', () => {
  let looks = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed));
    let time = 0;
    let started = -1;
    while (flight.at < 6_000) {
      time += 1 / 60;
      const { x, y } = flight;
      const was = flight.frozen;
      stepFairly(flight);
      if (was > 1 / 60 && flight.frozen > 0) assert.ok(Math.hypot(flight.x - x, flight.y - y) < 0.02, 'he hangs still');
      for (const { kind } of flight.news()) {
        if (kind !== 'freeze') continue;
        assert.equal(flight.boss?.kind, 'medusa');
        assert.equal(flight.safe, 0);
        started = time;
        looks++;
      }
      if (was > 0 && flight.frozen === 0) assert.ok(Math.abs(time - started - bosses.freeze) < 0.04);
    }
    assert.ok(!flight.crashed);
  }
  assert.ok(looks > 15, `only ${looks}`);
});

test('every fight ends, pays, and is over before the next begins', () => {
  const beaten = new Set<Boss>();
  for (let seed = 1; seed <= 24; seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed));
    let fighting: Boss | null = null;
    while (flight.at < 9_000) {
      flight.hearts = 1;
      flight.step(1 / 60, autopilot(flight));
      assert.ok(!flight.crashed, `seed ${seed}: crashed at ${flight.metres} m, ${flight.boss?.kind}`);
      const news = flight.news();
      const won = news.filter(({ kind }) => kind === 'won');
      if (won.length > 0) {
        assert.equal(won.length, 1);
        assert.equal(flight.beaten, fighting);
        assert.ok((won[0].points ?? 0) >= TUNING.points.boss[fighting!]);
        beaten.add(fighting!);
        fighting = null;
      }
      if (flight.boss) {
        assert.ok(fighting === null || fighting === flight.boss.kind);
        fighting = flight.boss.kind;
      } else assert.equal(fighting, null);
    }
  }
  assert.equal(beaten.size, KINDS.length);
});
