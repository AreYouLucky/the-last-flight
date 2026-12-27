import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TUNING } from '../src/config.ts';
import { CANVAS_COLORS, FIRST_KIT, type Kit, handlingOf, readKit, scoresOf } from '../src/flight/equipment.ts';
import { type Sky, Weather } from '../src/flight/weather.ts';
import { autopilot } from '../src/flight/autopilot.ts';
import { Course, distanceToBar, flyerAt } from '../src/flight/course.ts';
import { Pace } from '../src/flight/stages.ts';
import { BOSS_NAMES } from '../src/flight/bosses.ts';
import { Flight } from '../src/flight/flight.ts';
import { POWERS } from '../src/flight/pickups.ts';
import { everyKit, seeded, stepFairly } from './pilot.ts';

test('every obstacle leaves the promised space around its way through', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const course = new Course(handlingOf(FIRST_KIT), seeded(seed));
    const clearanceAt = (at: number) => course.pace.clearanceAt(at);
    for (let i = 0; i < 400; i++) {
      const { at, path, bars, flyers, gates } = course.next();
      if (gates) continue;
      assert.ok(bars.length + flyers.length > 0, `seed ${seed}, obstacle ${i} is empty`);
      for (const bar of bars) {
        const space = distanceToBar(path.x, path.y, bar);
        assert.ok(space >= clearanceAt(at) - 0.001, `seed ${seed}, obstacle ${i}: ${bar.look} leaves ${space}`);
      }
      // Flyers keep moving, so check them all the time he could touch them.
      for (const flyer of flyers) {
        for (let ahead = -1.3; ahead <= 1.3; ahead += 0.1) {
          const now = flyerAt(flyer, ahead);
          const space = Math.hypot(now.x - path.x, now.y - path.y) - flyer.r;
          assert.ok(space >= clearanceAt(at) - 0.001, `seed ${seed}, obstacle ${i}: ${flyer.look} leaves ${space}`);
        }
      }
    }
  }
});

test('flying gets faster and tighter, up to a limit', () => {
  const { speed, clearance } = TUNING.difficulty;
  const pace = new Pace();
  for (let at = 0; at < 20_000; at += 500) {
    assert.ok(pace.speedAt(at + 500) > pace.speedAt(at) && pace.speedAt(at) <= speed.end);
    assert.ok(pace.clearanceAt(at + 500) < pace.clearanceAt(at) && pace.clearanceAt(at) >= clearance.end);
  }
});

test('every flyer and pickup turns up, but no flyers at the start', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 20; seed++) {
    const course = new Course(handlingOf(FIRST_KIT), seeded(seed));
    let before = 0;
    for (let i = 0; i < 230; i++) {
      const { at, bars, flyers, pickups, boss } = course.next();
      if (at < TUNING.joins.crows) assert.equal(flyers.length, 0);
      for (const { look, burning } of bars) {
        if (look === 'bolt' && !boss) assert.ok(at >= TUNING.joins.lightning);
        if (look === 'bolt' || look === 'ray' || look === 'geyser' || burning) seen.add(burning ? 'burning log' : look);
      }
      if (flyers.length > 0) assert.ok(flyers.length >= (boss ? 2 : 3), `only ${flyers.length} flyers`);
      for (const { look } of flyers) seen.add(look);
      for (const pickup of pickups) {
        seen.add(pickup.kind);
        assert.ok(pickup.at > before + 5 && pickup.at < at - 5, 'a pickup sits inside an obstacle');
        assert.ok(Math.abs(pickup.x) < TUNING.bounds.side && pickup.y > TUNING.bounds.low && pickup.y < TUNING.bounds.high);
      }
      before = at;
    }
  }
  assert.deepEqual([...seen].sort(), [
    'arrow', 'bat', 'bird', 'blaze', 'bolt', 'burning log', 'coin', 'eagle', 'feather', 'fireball', 'firework', 'geyser', 'gush',
    'laser', 'net', 'piranha', 'portal', 'ray', 'snake', 'spark', 'whale', 'yetimite',
    'balloon', 'blade', 'bomb', 'hex', 'king', 'ring', 'rival', 'wrench', ...POWERS.filter((power) => power !== 'bomb'),
  ].sort());
});

test('a firework makes him faster and lets him smash through, then wears off', () => {
  const flight = new Flight(FIRST_KIT, seeded(1));
  while (flight.obstacles[0].at - flight.at > 30) flight.step(1 / 60, autopilot(flight));
  const { speed } = flight;
  const bar = flight.obstacles[0];
  flight.fireworks = 1;
  flight.fire();
  flight.fire();
  assert.equal(flight.fireworks, 0);
  // Straight into the middle of it.
  bar.bars = [{ look: 'log', ax: -17, ay: flight.y, bx: 17, by: flight.y, r: 2 }];
  const { bonus } = flight;
  let fastest = 0;
  while (flight.boost > 0) {
    flight.step(1 / 60, autopilot(flight));
    fastest = Math.max(fastest, flight.speed);
  }
  assert.ok(!flight.crashed && fastest > speed * 1.4);
  assert.ok(flight.bonus >= bonus + TUNING.points.smash);
  assert.ok(!flight.obstacles.includes(bar));
  assert.ok(flight.news().some(({ kind }) => kind === 'smash'));
  while (flight.safe > 0) flight.step(1 / 60, autopilot(flight));
  assert.ok(flight.speed < fastest * 0.85);
});

/** A flight with one egg right in front of him, already taken. */
function withEgg(kind: 'push' | 'clone' | 'rebirth'): Flight {
  const flight = new Flight(FIRST_KIT, seeded(1));
  while (flight.at < 40) stepFairly(flight);
  flight.x = 0;
  flight.hearts = TUNING.hearts.first;
  flight.pickups.length = 0;
  flight.news();
  flight.pickups.push({ kind, x: flight.x, y: flight.y, at: flight.at + 1, to: { x: 0, y: 8 } });
  flight.step(1 / 60, { x: 0, y: 0 });
  assert.equal(flight.news()[0].kind, kind);
  return flight;
}

test('push all clears the way ahead, but not for ever', () => {
  const flight = withEgg('push');
  const pushed = flight.obstacles.filter((obstacle) => obstacle.pushed !== undefined);
  assert.ok(pushed.length >= 2 && pushed.length < flight.obstacles.length);
  assert.equal(flight.bonus % TUNING.points.push, 0);
  const last = pushed[pushed.length - 1].at;
  while (flight.at < last + 3) flight.step(1 / 60, { x: 0, y: 0 });
  assert.ok(!flight.crashed);
  flight.pickups.length = 0;
  while (!flight.crashed && flight.at < 5_000) flight.step(1 / 60, { x: 0, y: 0 });
  assert.ok(flight.crashed);
});

test('every danger makes its move at the right moment, once', () => {
  const flight = new Flight(FIRST_KIT, seeded(4));
  const struck = new Set<object>();
  while (flight.at < 6_000) {
    stepFairly(flight);
    for (const { kind, ahead, obstacle } of flight.news()) {
      if (kind !== 'strike' || !obstacle) continue;
      assert.ok(!struck.has(obstacle));
      struck.add(obstacle);
      assert.ok(ahead > obstacle.strikes - 3 && ahead <= obstacle.strikes);
    }
  }
  assert.ok(struck.size > 60);
  assert.ok(flight.obstacles.some((obstacle) => !obstacle.struck));
});

const BOSS_CALLS = new Set(['Two giant eagles!', ...Object.values(BOSS_NAMES).flatMap(({ comes, rages }) => [comes, rages])]);

test('a higher score brings each new danger at once, with a warning', () => {
  const flight = new Flight(FIRST_KIT, seeded(2));
  const called: string[] = [];
  while (flight.at < 5_000) {
    stepFairly(flight);
    for (const { kind, note, ahead } of flight.news()) {
      if (kind !== 'debut' || BOSS_CALLS.has(note ?? '')) continue;
      called.push(note ?? '');
      assert.ok(ahead > 60, `${note} comes without warning`);
    }
  }
  assert.deepEqual(called, ['Crows!', 'Piranhas!', 'Bats!', 'Goblin archers!', 'Fire!', 'Lightning!', 'Double trouble!']);
});

test('piranhas wait under water, and arrows start at a goblin', () => {
  const course = new Course(handlingOf(FIRST_KIT), seeded(5));
  for (let i = 0; i < 300; i++) {
    const { flyers, goblins } = course.next();
    for (const flyer of flyers) {
      if (flyer.look === 'piranha') assert.ok(flyerAt(flyer, TUNING.strike.piranhas + 1).y < 0);
      if (flyer.look !== 'arrow') continue;
      const start = flyerAt(flyer, TUNING.strike.goblins);
      assert.ok(goblins.some(({ x, y }) => Math.hypot(x - start.x, y - start.y) < 1e-6));
      assert.ok(Math.abs(start.x) > TUNING.bounds.side + 1);
    }
  }
});

test('when he crashes he becomes a clone, twice, until they run out', () => {
  const log = (flight: Flight) => ({ look: 'log' as const, ax: -17, ay: flight.y, bx: 17, by: flight.y, r: 2 });
  const hit = (flight: Flight) => {
    flight.pickups.length = 0;
    flight.obstacles.length = 0;
    flight.obstacles.push({ at: flight.at + 2, path: { x: 0, y: 0 }, bars: [log(flight)], flyers: [], pickups: [], strikes: 0, goblins: [] });
    flight.vx = 0;
    while (flight.obstacles[0].at > flight.at - 5 && !flight.crashed) flight.step(1 / 60, { x: 0, y: 0 });
    return flight.news().filter(({ kind }) => kind === 'swap').length;
  };
  const wait = (flight: Flight) => { while (flight.safe > 0) { flight.obstacles.length = 0; flight.step(1 / 60, { x: 0, y: 0 }); } };

  const flight = withEgg('clone');
  const { x } = flight;
  assert.equal(hit(flight), 1);
  assert.ok(Math.abs(Math.abs(flight.x - x) - TUNING.clone.aside) < 0.2);
  assert.equal(flight.sides.length, 1);
  wait(flight);
  assert.equal(hit(flight), 1);
  assert.equal(flight.sides.length + flight.clones, 0);
  assert.ok(flight.hearts === 2 && !flight.crashed, 'clones go before his hearts');
  flight.hearts = 1;
  wait(flight);
  assert.equal(hit(flight), 0);
  assert.ok(flight.crashed);

  // Too late: they have left.
  const late = withEgg('clone');
  late.hearts = 1;
  while (late.clones > 0) { late.obstacles.length = 0; late.step(1 / 60, { x: 0, y: 0 }); }
  assert.equal(hit(late), 0);
  assert.ok(late.crashed);
});

test('a hit costs a heart, a rebirth adds one, and without any he crashes', () => {
  assert.equal(new Flight(FIRST_KIT, seeded(1)).hearts, 2);
  const flight = withEgg('rebirth');
  assert.equal(flight.hearts, 3);
  let hurt = 0;
  while (!flight.crashed && flight.at < 5_000) {
    flight.pickups.length = 0;
    flight.step(1 / 60, { x: 0, y: 0 });
    const { hearts } = flight;
    const hits = flight.news().filter(({ kind }) => kind === 'hurt').length;
    if (hits > 0) assert.ok(hearts === 2 - hurt && flight.safe > 2, 'he is safe for a moment');
    hurt += hits;
  }
  assert.ok(flight.crashed);
  assert.equal(hurt, 2);
  assert.equal(flight.hearts, 0);
});

test('clones collect coins beside him, then leave', () => {
  const flight = withEgg('clone');
  const coinAside = () => {
    const before = flight.coins;
    flight.pickups.length = 0;
    flight.pickups.push({ kind: 'coin', x: flight.x + TUNING.clone.aside, y: flight.y, at: flight.at + 1, to: { x: 0, y: 8 } });
    flight.step(1 / 60, { x: 0, y: 0 });
    return flight.coins - before;
  };
  assert.equal(coinAside(), 1);
  while (flight.clones > 0) stepFairly(flight);
  assert.equal(coinAside(), 0);
});

test('points are the distance plus what he collects, and stay believable', () => {
  let most = 0;
  let coins = 0;
  let doubled = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed));
    let sum = 0;
    while (flight.at < 3_000 && !flight.crashed) {
      flight.fireworks = Math.max(1, flight.fireworks);
      flight.fire();
      flight.step(1 / 60, autopilot(flight));
      for (const { points } of flight.news()) sum += points;
    }
    // In the later stages the distance is worth more than one point a metre, too.
    if (flight.stage === 0) assert.equal(flight.points, flight.metres + sum);
    else {
      assert.ok(flight.points > flight.metres + sum);
      doubled++;
    }
    coins += flight.coins;
    most = Math.max(most, flight.points / flight.metres);
  }
  assert.ok(coins > 100, `only ${coins} coins`);
  assert.ok(doubled > 5, `only ${doubled} flights reached the danger zone`);
  // The database refuses more than 8 points for each metre.
  assert.ok(most < 5, `${most} points for each metre`);
});

test('all kinds of weather turn up, start gently and stay within their limits', () => {
  const handling = handlingOf(FIRST_KIT);
  const seen = new Set<Sky>();
  for (let seed = 1; seed <= 20; seed++) {
    const weather = new Weather(seeded(seed));
    let push = 0;
    for (let at = 0; at < 6_000; at += 1) {
      const now = weather.at(at, handling);
      seen.add(now.sky);
      if (at < 165) assert.equal(now.sky, 'clear');
      assert.ok(Math.abs(now.push) <= 7 && Math.abs(now.lift) <= 4 && now.drag <= 0.25 && now.sight > 0.3 && now.sight <= 1);
      assert.ok(Math.abs(now.push - push) < 0.55, `seed ${seed}: the wind jumps at ${at} m`);
      push = now.push;
    }
  }
  assert.equal(seen.size, 7);
});

test('equipment changes how he flies', () => {
  const after = (kit: Partial<Kit>, x: number, y: number) => {
    const flight = new Flight({ ...FIRST_KIT, ...kit }, seeded(3));
    flight.step(0.5, { x, y });
    return flight;
  };
  assert.ok(after({ wings: 'swallow' }, 1, 0).x > after({}, 1, 0).x);
  assert.ok(after({ engine: 'kettle' }, 0, 1).y > after({}, 0, 1).y || after({}, 0, 1).y === TUNING.bounds.high);
  assert.ok(after({ wings: 'albatross' }, 0, 0).y > after({ wings: 'swallow' }, 0, 0).y);
  assert.ok(scoresOf(FIRST_KIT).every(({ score }) => Math.abs(score - 0.5) < 1e-9));
  assert.ok(everyKit.flatMap(scoresOf).every(({ score }) => score >= 0 && score <= 1));
});

test('a damaged save still gives a working kit', () => {
  for (const saved of [null, 'x', 7, [], { wings: 'rocket', canvas: 99, trim: -1 }, { canvas: '2' }]) {
    assert.deepEqual(readKit(saved), FIRST_KIT);
  }
  const mine = { ...FIRST_KIT, wings: 'swallow', canvas: CANVAS_COLORS.length - 1 };
  assert.deepEqual(readKit(JSON.parse(JSON.stringify(mine))), mine);
});

test('flying without steering ends in a crash', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed));
    while (!flight.crashed && flight.at < 5_000) flight.step(1 / 60, { x: 0, y: 0 });
    assert.ok(flight.crashed, `seed ${seed}: never hit anything`);
  }
});

test('a long stutter does not skip him through an obstacle', () => {
  let crashes = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const [smooth, stutter] = [new Flight(FIRST_KIT, seeded(seed)), new Flight(FIRST_KIT, seeded(seed))];
    smooth.hearts = 1;
    stutter.hearts = 1;
    for (let i = 0; i < 480; i++) smooth.step(1 / 60, { x: 0, y: 0 });
    stutter.step(8, { x: 0, y: 0 });
    assert.equal(stutter.crashed, smooth.crashed, `seed ${seed}`);
    assert.ok(Math.abs(stutter.at - smooth.at) < 0.01, `seed ${seed}`);
    crashes += Number(stutter.crashed);
  }
  assert.ok(crashes > 10, `only ${crashes} crashes`);
});
