import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STAGES, TUNING } from '../src/config.ts';
import { autopilot } from '../src/flight/autopilot.ts';
import { BOSSES, BOSS_NAMES, type Boss, Bosses, STORM, copyOf } from '../src/flight/bosses.ts';
import { Course, type Obstacle, flyerAt, roomToSpare } from '../src/flight/course.ts';
import { FIRST_KIT, handlingOf } from '../src/flight/equipment.ts';
import { Flight, type Happening } from '../src/flight/flight.ts';
import type { Power } from '../src/flight/pickups.ts';
import { seeded, stepFairly } from './pilot.ts';

const { bosses, hitRadius } = TUNING;
const KINDS = Object.keys(bosses.sets) as Boss[];
/** Something for the rival to copy: one of each trick, and nothing. */
const ITEMS_TO_COPY = [undefined, 'bomb', 'chili', 'sword', 'tilaok', 'clone', 'rocket', 'shield'] as const;

/** Every attack of a boss, from many courses in every stage. */
function attacksOf(kind: Boss): Obstacle[] {
  const attacks: Obstacle[] = [];
  const mostly = KINDS.filter((other) => other !== 'eagle' && other !== kind);
  for (let seed = 1; seed <= 50; seed++) {
    const course = new Course(handlingOf(FIRST_KIT), seeded(seed));
    while (course.upcoming < 3000) course.next(2500);
    let score: number = Math.max(bosses.first, STAGES[seed % STAGES.length].from);
    course.copied = ITEMS_TO_COPY[seed % ITEMS_TO_COPY.length];
    if (mostly.length > 0) course.summon(kind, course.upcoming);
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
    for (let i = 0; i < 35; i++) {
      plan.rest(score, 1);
      assert.ok(plan.next >= score + bosses.rest.least);
      score = plan.next;
      order.push(plan.pick());
    }
    for (let i = 1; i < order.length; i++) assert.notEqual(order[i], order[i - 1]);
    const others = KINDS.filter((kind) => kind !== 'rival').sort();
    assert.deepEqual([...new Set(order.slice(0, others.length))].sort(), others, 'each comes once before any comes again');
    assert.ok(!order.includes('rival'), 'he waits for 8,000 points');
    assert.equal(plan.pick(bosses.rival), 'rival');
    assert.ok(Array.from({ length: 26 }, () => plan.pick(bosses.rival)).includes('rival'), 'and then he comes back');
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
          if (flyer.starts && Math.abs(ahead) > flyer.starts) continue;
          assert.ok(room > 0.4, `${kind} at ${at}: ${room}, a ${flyer.look}`);
        }
      }
      assert.ok(roomToSpare(path.x, path.y, 0, obstacle) > 0.4);
    }
  }
});

/** These come close themselves, and always aim. */
const BIG: Boss[] = ['eagle', 'airship', 'king', 'rival'];

/** Whole fights in one stage, from the first attack to the last. */
function fightsIn(stage: number, only?: Boss): Obstacle[][] {
  const fights: Obstacle[][] = [];
  for (let seed = 1; seed <= 80; seed++) {
    const course = new Course(handlingOf(FIRST_KIT), seeded(seed));
    while (course.upcoming < 3000) course.next(900);
    if (only) {
      course.next(Math.max(bosses.first, STAGES[stage].from));
      course.summon(only, course.upcoming);
    }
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
    const fights = fightsIn(stage, 'dragon').filter(([first]) => first.boss?.kind === 'dragon');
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
      const called = fight.slice(1).flatMap(({ debut }) => debut ?? []);
      if (kind === 'eagle') assert.ok(called.includes(STORM.comes), 'the storm comes before it is over');
      else assert.deepEqual(called, rage.furious > 0 ? [BOSS_NAMES[kind].rages] : []);
      fight.slice(1).forEach(({ at, flyers }, i) => {
        const { path } = fight[i];
        // In seconds: he flies faster in every stage.
        rest += (at - fight[i].at) / speeds[stage];
        attacks += 1;
        if (!BIG.includes(kind) && flyers.some(({ x, y, r }) => Math.hypot(x - path.x, y - path.y) < r + hitRadius)) aimed += 1;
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
  for (let seed = 1; seed <= 26; seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed));
    let fighting: Boss | null = null;
    while (flight.at < 60) flight.step(1 / 60, autopilot(flight));
    flight.news();
    flight.summon(KINDS[seed % KINDS.length]);
    while (flight.at < 6_000) {
      flight.hearts = 1;
      flight.step(1 / 60, autopilot(flight));
      assert.ok(!flight.crashed, `seed ${seed}: crashed at ${flight.metres} m, ${flight.boss?.kind}`);
      const news = flight.news();
      const won = news.filter(({ kind }) => kind === 'won');
      if (won.length > 0) {
        assert.equal(won.length, 1);
        assert.equal(flight.beaten, fighting);
        // An ambush behind a red portal is shorter, and leaves a rare part.
        assert.ok((won[0].points ?? 0) >= TUNING.points.boss[fighting!] * (flight.warp ? 0.6 : 1));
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

/** At the start of a fight with this boss, at so many points. */
function facing(kind: Boss, seed = 1, points = 0): Flight {
  const flight = new Flight(FIRST_KIT, seeded(seed));
  while (flight.at < 60) flight.step(1 / 60, autopilot(flight));
  flight.bonus = points;
  flight.summon(kind);
  flyOn(flight, () => flight.boss !== null);
  assert.equal(flight.boss?.kind, kind);
  return flight;
}

/** Flies on until `done`. Nothing hurts him, and he takes nothing but what is `wanted`. */
function flyOn(flight: Flight, done: () => boolean, wanted: string[] = []): Happening[] {
  const news: Happening[] = [];
  for (let i = 0; i < 60 * 200 && !done(); i++) {
    flight.hearts = 3;
    for (const pickup of flight.pickups) {
      if (!wanted.includes(pickup.kind)) pickup.y = -50;
      else if (Math.abs(pickup.at - flight.at) < 3) [pickup.x, pickup.y] = [flight.x, flight.y];
    }
    flight.step(1 / 60, autopilot(flight));
    news.push(...flight.news());
  }
  assert.ok(done(), 'it never happened');
  return news;
}
const counts = (news: Happening[], kind: Happening['kind']) => news.filter((happening) => happening.kind === kind).length;

test('the eagle comes back as a storm eagle, whose gusts push him around', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const flight = facing('eagle', seed);
    let [left, right] = [0, 0];
    const news = flyOn(flight, () => {
      if (flight.boss?.storm) [left, right] = [Math.min(left, flight.conditions.push), Math.max(right, flight.conditions.push)];
      return flight.boss === null;
    });
    assert.equal(counts(news, 'storm'), 1);
    assert.ok(counts(news, 'gust') >= 3, `${counts(news, 'gust')} gusts`);
    assert.ok(left < -2 && right > 2, `from ${left} to ${right}`);
  }
});

test('the king leaps out of his shadow in the river, and the airship drops bombs and comes close', () => {
  for (const { flyers } of attacksOf('king')) {
    const kings = flyers.filter(({ look }) => look === 'king');
    assert.ok(kings.length >= 1 && kings.length <= 2);
    for (const king of kings) assert.ok(flyerAt(king, bosses.leap).y < 0, 'he starts under water');
    assert.ok(flyers.every(({ look }) => look === 'king' || look === 'piranha'));
  }
  for (const { flyers, boss } of attacksOf('airship')) {
    assert.equal(flyers.filter(({ look }) => look === 'balloon').length, boss!.turn % 3 === 2 ? 1 : 0);
    assert.ok(flyers.filter(({ look }) => look === 'bomb').length >= 2);
  }
});

test('ramming the balloon with a firework ends the fight', () => {
  let popped = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const flight = facing('airship', seed);
    flyOn(flight, () => {
      const next = flight.obstacles.find(({ at }) => at > flight.at);
      return next!.flyers[0]?.look === 'balloon' && next!.at - flight.at < 3 && next!.boss!.left > 0;
    });
    const { x, y } = flight.obstacles.find(({ at }) => at > flight.at)!.flyers[0];
    flight.safe = 1;
    [flight.x, flight.y] = [Math.max(-9.9, Math.min(9.9, x)), Math.max(1.7, Math.min(14.9, y))];
    const news: Happening[] = [];
    while (flight.safe > 0) { flight.step(1 / 60, { x: 0, y: 0 }); news.push(...flight.news()); }
    if (counts(news, 'smash') === 0) continue;
    assert.equal(counts(news, 'won'), 1);
    popped++;
  }
  assert.ok(popped >= 6, `only ${popped}`);
});

test('the queen makes it dark, and a firework makes it light', () => {
  const flight = facing('queen');
  flyOn(flight, () => flight.conditions.sight < 0.75);
  const { sight } = flight.conditions;
  flight.fireworks = 1;
  flight.fire();
  flyOn(flight, () => flight.conditions.sight > sight + 0.15);
  flyOn(flight, () => flight.boss === null);
});

test('only her own shots hurt the witch: a ring sends them back', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const other = facing('witch', seed);
    const { left } = other.boss!;
    other.fireworks = 3;
    other.fire();
    assert.equal(counts(flyOn(other, () => (other.boss?.left ?? 0) < left - 1), 'wound'), 0, 'a firework does nothing');
    const flight = facing('witch', seed);
    const before = flight.boss!.left;
    const news = flyOn(flight, () => flight.fling !== null, ['ring']);
    assert.equal(counts(news, 'ring'), 1);
    assert.equal(counts(news, 'sent'), 1);
    assert.equal(flight.boss?.kind, 'witch');
    const hit = flyOn(flight, () => flight.fling === null);
    assert.equal(counts(hit, 'wound'), 1);
    assert.ok((flight.boss?.left ?? 0) <= before - bosses.wound, `seed ${seed}: ${flight.boss?.left} after ${before}`);
  }
});

test('the rival copies his last power, and a stolen shield blocks one hit', () => {
  const looks: Partial<Record<Power, string>> = { bomb: 'bomb', chili: 'fireball', sword: 'blade', tilaok: 'spark' };
  for (const [power, look] of Object.entries(looks) as [Power, string][]) {
    const flight = facing('rival', 3);
    flight.grant(power);
    const seen = new Set<string>();
    flyOn(flight, () => {
      for (const { boss, flyers } of flight.obstacles) if (boss?.copied === power && boss.turn % 4 !== 3) for (const flyer of flyers) seen.add(flyer.look);
      return flight.boss === null;
    });
    assert.deepEqual([...seen], [look]);
  }
  const flight = facing('rival', 4);
  flight.grant('shield');
  flyOn(flight, () => flight.boss!.shell);
  flight.fireworks = 1;
  flight.fire();
  const news = flyOn(flight, () => !flight.boss?.shell);
  assert.equal(counts(news, 'wound'), 0);
  assert.equal(copyOf('shield'), 'shell');
});

test('a boss rush has every boss once, the rival last, and is over after him', () => {
  const orders = new Set<string>();
  for (let seed = 1; seed <= 4; seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed), { mode: 'rush' });
    assert.equal(flight.hearts, TUNING.rush.hearts);
    const order: Boss[] = [];
    while (!flight.finished) {
      flight.hearts = 3;
      flight.step(1 / 60, autopilot(flight));
      assert.ok(!flight.warp && !flight.obstacles.some(({ gates }) => gates));
      if (flight.boss && order.at(-1) !== flight.boss.kind) order.push(flight.boss.kind);
      assert.ok(flight.at < 40_000, `it never ends: ${order}`);
    }
    assert.equal(flight.wins, BOSSES.length);
    assert.deepEqual([...order].sort(), [...BOSSES].sort());
    assert.equal(order.at(-1), 'rival');
    const { time } = flight;
    flight.step(1, { x: 0, y: 0 });
    assert.equal(flight.time, time, 'the clock stops');
    orders.add(order.join());
  }
  assert.ok(orders.size >= 3);
});

test('with its tape the same course can be flown again, whatever he takes on the way', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const first = new Flight(FIRST_KIT, seeded(seed));
    const seen = new Map<number, Obstacle>();
    const look = (flight: Flight, into: Map<number, Obstacle>) => {
      if (!flight.warp) for (const obstacle of flight.obstacles) if (!into.has(Math.round(obstacle.at))) into.set(Math.round(obstacle.at), structuredClone(obstacle));
    };
    while (first.at < 4_000) { first.hearts = 3; first.step(1 / 60, autopilot(first)); look(first, seen); }
    const tape = JSON.parse(JSON.stringify(first.tape));
    const again = new Flight(FIRST_KIT, undefined, { seed: first.seed, tape });
    const found = new Map<number, Obstacle>();
    // This time he takes nothing, so he has another score.
    while (again.at < 3_900) {
      again.hearts = 3;
      again.pickups.length = 0;
      again.step(1 / 60, autopilot(again));
      look(again, found);
    }
    const kindsOf = (obstacles: Map<number, Obstacle>) => [...obstacles.values()].map(({ boss, bars, flyers }) => boss?.kind ?? [...new Set([...bars, ...flyers].map((part) => part.look))].join('+'));
    const [one, two] = [kindsOf(seen), kindsOf(found)].map((kinds) => kinds.slice(0, 25));
    assert.deepEqual(two, one, `seed ${seed}`);
    assert.deepEqual(again.tape.scores.slice(0, 60), first.tape.scores.slice(0, 60));
    const powers = (flight: Flight) => Object.entries(flight.tape.powers).slice(0, 6);
    assert.deepEqual(powers(again), powers(first));
  }
});

test('in a boss rush the first attacks of every boss are fired', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed), { mode: 'rush' });
    const fired = new Map<Boss, Set<number>>();
    flyOn(flight, () => {
      for (const { at, boss, pushed, passed } of flight.obstacles) {
        // This is where the shots leave the boss.
        if (!boss || boss.turn > 2 || at - flight.at > bosses.ahead - 2 || at - flight.at < bosses.ahead - 6) continue;
        assert.ok(pushed === undefined && !passed, `seed ${seed}: attack ${boss.turn + 1} of the ${boss.kind} never came`);
        fired.set(boss.kind, (fired.get(boss.kind) ?? new Set()).add(boss.turn));
      }
      return flight.finished;
    });
    assert.equal(flight.wins, BOSSES.length);
    assert.deepEqual([...fired.values()].map(({ size }) => size), BOSSES.map(() => 3));
  }
});

test('nothing clears away what a boss has not thrown yet', () => {
  for (const clears of ['sword', 'bomb', 'tilaok', 'boomerang'] as const) {
    const flight = facing('dragon');
    const [first] = flight.obstacles.filter(({ boss }) => boss?.turn === 0);
    const { length } = first.flyers;
    assert.ok(first.at - flight.at > bosses.ahead + 30);
    if (clears === 'sword') {
      flight.carries.sword = 1;
      flight.use('sword');
    } else {
      flight.items.push(clears);
      flight.useItem();
    }
    flyOn(flight, () => first.at - flight.at < bosses.ahead - 2);
    assert.ok(first.pushed === undefined && first.stunned === undefined && first.flyers.length === length, clears);
  }
});
