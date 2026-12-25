import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STAGES, TUNING } from '../src/config.ts';
import { autopilot } from '../src/flight/autopilot.ts';
import { type Obstacle, roomToSpare, turnAt } from '../src/flight/course.ts';
import { dailyFlight } from '../src/flight/daily.ts';
import { FIRST_KIT } from '../src/flight/equipment.ts';
import { type Direction, Flight, type Happening } from '../src/flight/flight.ts';
import { isPower } from '../src/flight/pickups.ts';
import { Portals, REALMS, type Realm } from '../src/flight/portals.ts';
import { behind } from '../src/flight/realms.ts';
import { everyKit, seeded, stepFairly } from './pilot.ts';

const { warp } = TUNING;

/** Steers through the next portal once nothing is in between, and flies on like always until then. */
function steer(flight: Flight): Direction {
  const portal = flight.pickups.find(({ kind, at }) => kind === 'portal' && at > flight.at);
  const between = flight.obstacles.some(({ at }) => at > flight.at - 2.5 && at < (portal?.at ?? 0));
  if (!portal || between) return autopilot(flight);
  return autopilot(Object.assign(Object.create(flight) as Flight, { obstacles: [{ at: portal.at, path: { x: portal.x, y: portal.y } }] }));
}

/** Puts a portal right in front of him, or flies on until he is through one. */
function through(flight: Flight, realm?: Realm, seed = 1): Happening[] {
  const news: Happening[] = [];
  if (realm) flight.pickups.push({ kind: 'portal', at: flight.at + 1, x: flight.x, y: flight.y, to: { x: 0, y: 8 }, portal: { realm, seed } });
  while (!flight.warp) {
    flight.hearts = 3;
    flight.step(1 / 60, steer(flight));
    news.push(...flight.news());
    assert.ok(flight.at < 14_000, 'no portal');
  }
  return news;
}

test('portals open early, are announced, and lead somewhere else every time', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed));
    const seen: Realm[] = [];
    for (let i = 0; i < 4; i++) {
      const news = through(flight);
      assert.ok(news.some(({ kind }) => kind === 'portal'));
      if (i === 0) assert.ok(flight.at > 300 && flight.at < 800, `the first at ${flight.at}`);
      seen.push(flight.warp!.realm);
      while (flight.warp) { flight.hearts = 3; flight.step(1 / 60, autopilot(flight)); }
    }
    assert.equal(new Set(seen).size, REALMS.length, 'all four before one comes again');
  }
});

test('the portal is beside the way: who flies on doesn’t go through it', () => {
  let passed = 0;
  let entered = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed));
    while (flight.at < 3000) {
      flight.hearts = 3;
      flight.step(1 / 60, autopilot(flight));
      for (const { kind } of flight.news()) {
        if (kind === 'portal') passed++;
        if (kind === 'warp') entered++;
      }
    }
  }
  assert.ok(passed > 40);
  assert.ok(entered < passed * 0.25, `${entered} of ${passed}`);
});

test('a warp is short, and brings him back to the same place', () => {
  for (const realm of REALMS) {
    for (let seed = 1; seed <= 12; seed++) {
      const flight = new Flight(FIRST_KIT, seeded(seed));
      if (seed > 6) flight.bonus = STAGES[4].from;
      while (flight.at < 300 + seed * 130) { flight.hearts = 3; flight.step(1 / 60, autopilot(flight)); }
      flight.news();
      const { obstacles, pickups, boss } = flight;
      through(flight, realm, seed);
      const waiting = { obstacles: [...flight.warp!.waiting.obstacles] };
      assert.ok(waiting.obstacles.length > 0);
      assert.equal(flight.boss, null, 'bosses wait too');
      const start = { at: flight.at, metres: flight.metres, time: flight.time, x: flight.x, y: flight.y, points: flight.points };
      const news: Happening[] = [];
      let metres = 0;
      while (flight.warp) {
        flight.hearts = 3;
        flight.step(1 / 60, autopilot(flight));
        news.push(...flight.news());
        assert.ok(flight.metres >= metres);
        metres = flight.metres;
      }
      const seconds = flight.time - start.time;
      assert.ok(seconds > warp.seconds * 0.8 && seconds < warp.seconds * 1.6, `${realm}: ${seconds} s`);
      assert.ok(Math.abs(flight.at - start.at) < 2, 'where he left');
      assert.ok(Math.hypot(flight.x - start.x, flight.y - start.y) < 3, `${realm} ${seed}: ${flight.x}, ${flight.y}`);
      assert.ok(flight.metres > start.metres + 300, 'the metres count');
      assert.ok(flight.points >= start.points + TUNING.points.warp);
      assert.ok(flight.safe > 1);
      assert.equal(flight.obstacles, obstacles);
      assert.equal(flight.pickups, pickups);
      const ahead = waiting.obstacles.filter(({ at }) => at > flight.at);
      assert.ok(ahead.length > 0 && ahead.every((obstacle) => flight.obstacles.includes(obstacle)));
      assert.equal(flight.boss, boss);
      assert.equal(news.filter(({ kind }) => kind === 'back').length, 1);
      assert.ok(!news.some(({ kind }) => ['weather', 'stage', 'place', 'debut'].includes(kind)), 'nothing from the real world');
    }
  }
});

test('every kit gets through every world unhurt, in every stage', () => {
  for (const kit of everyKit) {
    REALMS.forEach((realm, r) => {
      for (const { from } of STAGES) {
        const flight = new Flight(kit, seeded(from + r + 5));
        flight.bonus = from;
        while (flight.at < 700) { flight.hearts = 3; flight.step(1 / 60, autopilot(flight)); }
        flight.hearts = 3;
        through(flight, realm, from + r * 7 + everyKit.indexOf(kit));
        flight.safe = 0;
        while (flight.warp) {
          stepFairly(flight);
          assert.ok(!flight.crashed, `${realm}, stage at ${from}, ${Object.values(kit).join(' ')}: ${flight.cause}`);
        }
      }
    });
  }
});

test('every kit can take the real portals, and is never hurt on the way there or after it', () => {
  let worlds = 0;
  for (const kit of everyKit) {
    for (const from of [0, STAGES[2].from, STAGES[4].from]) {
      const flight = new Flight(kit, seeded(everyKit.indexOf(kit) * 11 + from));
      flight.bonus = from;
      while (flight.at < 3000) {
        const egg = flight.pickups.findIndex(({ kind }) => isPower(kind));
        if (egg >= 0) flight.pickups.splice(egg, 1);
        flight.hearts = 1;
        flight.step(1 / 60, steer(flight));
        assert.ok(!flight.crashed, `${Object.values(kit).join(' ')} from ${from}: ${flight.cause} at ${flight.at}, ${flight.warp?.realm}`);
        if (flight.news().some(({ kind }) => kind === 'warp')) worlds++;
      }
    }
  }
  assert.ok(worlds > 81 * 3 * 1.5, `only ${worlds}`);
});

test('each world has its own four dangers, with room for him in all of them', () => {
  const looks = new Map<Realm, Set<string>>();
  for (const realm of REALMS) {
    for (let seed = 1; seed <= 150; seed++) {
      const flight = new Flight(FIRST_KIT, seeded(seed));
      const { pace } = flight['course'];
      const at = 400 + seed * 20;
      const obstacles = behind({ realm, seed }, { at, x: 3, y: 9 }, flight.handling, pace);
      const last = obstacles.pop()!;
      assert.ok(last.portal);
      assert.deepEqual(last.path, { x: 3, y: 9 });
      for (const obstacle of obstacles) {
        assert.equal(obstacle.realm, realm);
        assert.ok(obstacle.bars.length + obstacle.flyers.length > 1, 'something in the way');
        const spare = Math.min(...[-3, -1.5, 0, 1.5, 3].map((ahead) => roomToSpare(obstacle.path.x, obstacle.path.y, ahead, obstacle)));
        assert.ok(spare > 0.35, `${realm} ${[...obstacle.bars, ...obstacle.flyers][0].look}: ${spare}`);
        for (const { look } of [...obstacle.bars, ...obstacle.flyers]) looks.set(realm, (looks.get(realm) ?? new Set()).add(look));
      }
    }
  }
  assert.deepEqual([...looks].map(([realm, seen]) => [realm, [...seen].sort()]), [
    ['underworld', ['fang', 'ghost', 'lava', 'skull']], ['olympus', ['angel', 'bolt', 'column', 'light']],
    ['space', ['asteroid', 'beam', 'meteor', 'saucer']], ['machine', ['cog', 'piston', 'wheel', 'wrench']],
  ]);
});

test('the great wheel turns, and stops before he gets there', () => {
  const flight = new Flight(FIRST_KIT, seeded(1));
  const wheels: Obstacle[] = [];
  for (let seed = 1; seed <= 10; seed++) wheels.push(...behind({ realm: 'machine', seed }, { at: 500, x: 0, y: 8 }, flight.handling, flight['course'].pace).filter(({ wheel }) => wheel));
  assert.ok(wheels.length >= 10);
  for (const obstacle of wheels) {
    assert.equal(Math.abs(turnAt(obstacle, 2)), 0);
    assert.ok(Math.abs(turnAt(obstacle, 80)) > 1);
    const { x, y } = obstacle.wheel!;
    assert.ok(roomToSpare(x, y, 50, obstacle) < 0, 'the hub is always in the middle');
  }
});

test('fireworks and the sword work there too, but nothing breaks the way back', () => {
  const flight = new Flight(FIRST_KIT, seeded(3));
  while (flight.at < 300) flight.step(1 / 60, autopilot(flight));
  through(flight, 'olympus');
  const back = flight.warp!.until;
  for (let i = 0; flight.warp; i++) {
    flight.hearts = 3;
    if (i % 90 === 0) { flight.carries.sword = 1; flight.use('sword'); flight.fireworks = 1; flight.fire(); }
    flight.step(1 / 60, autopilot(flight));
    assert.ok(flight.at < back + 2);
  }
  assert.ok(!flight.crashed);
});

test('the daily flight has the same portals for everyone, and is the same after them', () => {
  const fly = (enters: boolean) => {
    const flight = dailyFlight('2026-12-27');
    const seen = new Set<Obstacle>();
    const portals: string[] = [];
    const worlds: string[] = [];
    while (flight.at < 900) {
      flight.hearts = 3;
      for (const pickup of flight.pickups) {
        if (pickup.portal && !pickup.seen) portals.push(JSON.stringify([pickup.at, pickup.portal]));
      }
      for (let i = flight.pickups.length - 1; i >= 0; i--) if (isPower(flight.pickups[i].kind) || flight.pickups[i].kind === 'gush') flight.pickups.splice(i, 1);
      const portal = flight.pickups.find(({ kind }) => kind === 'portal');
      if (portal && enters && portal.at - flight.at < 1 && portal.at > flight.at) [flight.x, flight.y] = [portal.x, portal.y];
      if (portal && !enters && portal.at - flight.at < 8) flight.pickups.splice(flight.pickups.indexOf(portal), 1);
      flight.step(1 / 60, autopilot(flight));
      if (flight.warp) worlds.push(flight.warp.realm);
      else for (const obstacle of flight.obstacles) seen.add(obstacle);
      flight.news();
    }
    return { worlds: [...new Set(worlds)], portals: [...new Set(portals)], obstacles: [...seen].map(({ at, path, bars }) => [at, path, bars]) };
  };
  const [stays, goes] = [fly(false), fly(true)];
  assert.ok(goes.worlds.length > 0 && stays.worlds.length === 0);
  assert.deepEqual(goes.portals, stays.portals);
  const both = Math.min(goes.obstacles.length, stays.obstacles.length);
  assert.ok(both > 12);
  assert.deepEqual(goes.obstacles.slice(0, both), stays.obstacles.slice(0, both));
});

test('where a portal leads only depends on its number', () => {
  const row = (seed: number) => { const portals = new Portals(seed); return Array.from({ length: 8 }, () => portals.open()); };
  assert.deepEqual(row(5), row(5));
  assert.notDeepEqual(row(5), row(6));
});
