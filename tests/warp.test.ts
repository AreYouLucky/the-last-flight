import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STAGES, TUNING } from '../src/config.ts';
import { autopilot } from '../src/flight/autopilot.ts';
import { type Obstacle, roomToSpare, turnAt } from '../src/flight/course.ts';
import { dailyFlight } from '../src/flight/daily.ts';
import { FIRST_KIT } from '../src/flight/equipment.ts';
import { Flight, type Happening } from '../src/flight/flight.ts';
import { isPower } from '../src/flight/pickups.ts';
import { Portals, REALMS, type Realm, type Twist, isRisky } from '../src/flight/portals.ts';
import { doorColor } from '../src/world/portal.ts';
import { behind } from '../src/flight/realms.ts';
import { everyKit, seeded } from './pilot.ts';
import { DOORS, steer, through } from './doors.ts';

const { warp } = TUNING;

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
    assert.ok(new Set(seen).size >= 3, seen.join(' '));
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
  for (const { realm, twist } of DOORS) {
    for (let seed = 1; seed <= 8; seed++) {
      const flight = new Flight(FIRST_KIT, seeded(seed));
      if (seed > 6) flight.bonus = STAGES[4].from;
      while (flight.at < 300 + seed * 130) { flight.hearts = 3; flight.step(1 / 60, autopilot(flight)); }
      flight.news();
      while (flight.warp) { flight.hearts = 3; flight.step(1 / 60, autopilot(flight)); }
      flight.news();
      const { obstacles, pickups, boss, handling } = flight;
      through(flight, realm, seed, twist);
      assert.ok(flight.safe > 0.9);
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
      assert.ok(seconds >= (twist === 'red' ? 8 : 10) && seconds <= 20.5, `${realm} ${twist}: ${seconds} s`);
      assert.equal(flight.handling, handling, 'he flies as before');
      assert.ok(Math.abs(flight.at - start.at) < 2, 'where he left');
      assert.ok(Math.hypot(flight.x - start.x, flight.y - start.y) < 3.2, `${realm} ${seed}: ${flight.x}, ${flight.y}`);
      assert.ok(flight.metres > start.metres + 200, 'the metres count');
      assert.ok(flight.points >= start.points + TUNING.points.warp);
      assert.ok(flight.safe > 0.9);
      assert.ok(flight.obstacles.every(({ at, pushed, gates }) => gates || pushed !== undefined || at < flight.at - 1 || at > flight.at + warp.clear - 2), 'nothing near the exit');
      assert.equal(flight.obstacles, obstacles);
      assert.equal(flight.pickups, pickups);
      const ahead = waiting.obstacles.filter(({ at }) => at > flight.at);
      assert.ok(ahead.length > 0 && ahead.every((obstacle) => flight.obstacles.includes(obstacle)));
      assert.equal(flight.boss, boss?.left === 0 && flight.boss === null ? null : boss);
      assert.equal(news.filter(({ kind }) => kind === 'back').length, 1);
      assert.ok(!news.some(({ kind }) => ['weather', 'stage', 'place'].includes(kind)), 'nothing from the real world');
      assert.equal(news.filter(({ kind }) => kind === 'debut').length, twist === 'red' ? 1 : 0);
      assert.equal(news.filter(({ kind }) => kind === 'part').length, twist === 'red' ? 1 : 0, 'an ambush always leaves a wing part');
    }
  }
});

test('every kit can take the real portals, and is never hurt on the way there or after it', () => {
  let worlds = 0;
  for (const [k, kit] of everyKit.entries()) {
    for (const from of [[0, STAGES[2].from, STAGES[4].from][k % 3]]) {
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
  assert.ok(worlds > 81 * 1.5, `only ${worlds}`);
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
        assert.ok(obstacle.bars.length + obstacle.flyers.length > 0, 'something in the way');
        const spare = Math.min(...[-3, -1.5, 0, 1.5, 3].map((ahead) => roomToSpare(obstacle.path.x, obstacle.path.y, ahead, obstacle)));
        assert.ok(spare > 0.35, `${realm} ${[...obstacle.bars, ...obstacle.flyers][0].look}: ${spare}`);
        for (const { look } of [...obstacle.bars, ...obstacle.flyers]) looks.set(realm, (looks.get(realm) ?? new Set()).add(look));
      }
    }
  }
  assert.deepEqual([...looks].map(([realm, seen]) => [realm, [...seen].sort()]), [
    ['underworld', ['fang', 'ghost', 'lava', 'skull']], ['olympus', ['angel', 'bolt', 'column', 'light']],
    ['space', ['asteroid', 'beam', 'meteor', 'saucer']], ['machine', ['cog', 'piston', 'wheel', 'wrench']],
    ['kitchen', ['knife', 'pan', 'spoon', 'steam']], ['palengke', ['bangus', 'stall', 'tsinelas', 'umbrella']],
    ['edsa', ['bus', 'concrete', 'cone', 'jeepney']], ['fiesta', ['bamboo', 'kwitis', 'lechon', 'string']],
    ['nest', ['crayon', 'doodle', 'pencil', 'plane']],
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
      for (let i = flight.pickups.length - 1; i >= 0 && !enters; i--) if (flight.pickups[i].kind === 'portal' && flight.pickups[i].at - flight.at < 8) flight.pickups.splice(i, 1);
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

test('two portals open at once, one safe and one risky, and the way leads between them', () => {
  const twists: Record<string, number> = {};
  for (let seed = 1; seed <= 60; seed++) {
    const portals = new Portals(seed);
    for (let i = 0; i < 20; i++) {
      const pair = portals.open();
      assert.equal(pair.filter(isRisky).length, 1);
      assert.notEqual(pair[0].realm, pair[1].realm);
      for (const { twist = 'plain' } of pair) twists[twist] = (twists[twist] ?? 0) + 1;
    }
  }
  assert.ok(twists.glitch > 10 && twists.glitch < 100, 'very rare');
  for (const twist of ['red', 'upside', 'time']) assert.ok(twists[twist] > 240, twist);
  assert.ok(twists.gold > 300 && twists.plain > 600);
  const flight = new Flight(FIRST_KIT, seeded(4));
  while (!flight.pickups.some(({ kind }) => kind === 'portal')) { flight.hearts = 3; flight.step(1 / 60, autopilot(flight)); }
  const [left, right] = flight.pickups.filter(({ kind }) => kind === 'portal');
  assert.equal(left.at, right.at);
  assert.ok(right.x - left.x > 8 && left.x > -11 && right.x < 11);
});

test('nothing says where a portal leads: not the announcement, and not its colour', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed));
    const note = through(flight).find(({ kind }) => kind === 'portal')!.note;
    assert.equal(note, 'Left or right?');
  }
  const colors = new Map<string, Set<number>>();
  for (let seed = 1; seed <= 40; seed++) {
    const portals = new Portals(seed);
    for (let i = 0; i < 20; i++) {
      const pair = portals.open();
      const shown = pair.map((_, place) => doorColor(pair[0], place));
      assert.notEqual(shown[0], shown[1]);
      for (const [place, portal] of pair.entries()) for (const what of [portal.realm, portal.twist ?? 'plain']) colors.set(what, (colors.get(what) ?? new Set()).add(shown[place]));
    }
  }
  for (const [what, seen] of colors) assert.ok(seen.size >= 6, `${what}: ${seen.size} colours`);
});

test('three portals without a hit make everything count three times, until he is hit', () => {
  const flight = new Flight(FIRST_KIT, seeded(8));
  while (flight.at < 300) { flight.hearts = 3; flight.step(1 / 60, autopilot(flight)); }
  const news: Happening[] = [];
  for (let i = 0; i < 3; i++) {
    assert.equal(flight.worth, 1);
    news.push(...through(flight, 'olympus', i));
    // Nothing is in his way.
    while (flight.warp) { flight.safe = 1; flight.step(1 / 60, autopilot(flight)); news.push(...flight.news()); }
  }
  assert.equal(news.filter(({ kind }) => kind === 'chain').length, 1);
  assert.equal(flight.worth, warp.chain.worth);
  flight.hearts = 3;
  flight.safe = 0;
  flight.shell = false;
  flight.sides = [];
  flight.obstacles.unshift({ at: flight.at, path: { x: 0, y: 8 }, bars: [{ look: 'rock', ax: flight.x, ay: -2, bx: flight.x, by: 20, r: 1 }], flyers: [], strikes: 0, goblins: [], pickups: [] });
  flight.step(1 / 60, { x: 0, y: 0 });
  assert.equal(flight.hearts, 2);
  assert.equal(flight.worth, 1);
});

test('gold is all coins, and upside down he falls up', () => {
  const at = (realm: Realm, twist: Twist) => {
    const flight = new Flight(FIRST_KIT, seeded(5));
    while (flight.at < 300) { flight.hearts = 3; flight.step(1 / 60, autopilot(flight)); }
    through(flight, realm, 3, twist);
    return flight;
  };
  const gold = at('olympus', 'gold');
  assert.ok(gold.warp!.coming.concat(gold.obstacles).every(({ bars, flyers }) => bars.length + flyers.length === 0));
  const { coins } = gold;
  while (gold.warp) gold.step(1 / 60, autopilot(gold));
  assert.ok(gold.coins > coins + 20, `${gold.coins - coins} coins`);

  const upsideDown = at('machine', 'upside');
  assert.ok(!upsideDown.flipped, 'left stays left');
  assert.equal(upsideDown.worth, 1);

  const upside = at('fiesta', 'upside');
  const { y } = upside;
  upside.vy = 0;
  for (let i = 0; i < 30; i++) upside.step(1 / 60, { x: 0, y: 0 });
  assert.ok(upside.y > y + 0.8);
});

test('the time portal shows what he just flew past, and himself', () => {
  const flight = new Flight(FIRST_KIT, seeded(6));
  while (flight.at < 420) { flight.hearts = 3; flight.step(1 / 60, autopilot(flight)); }
  const known = flight['past'].obstacles.map(({ bars }) => bars);
  through(flight, 'past', 1, 'time');
  const all = [...flight.obstacles, ...flight.warp!.coming];
  assert.ok(all.filter(({ bars }) => bars.length > 0 && known.includes(bars)).length >= 3);
  assert.ok(all.filter(({ flyers }) => flyers[0]?.look === 'echo').length >= 3);
});

test('horns push him in the traffic, and space lets him drift', () => {
  const flight = new Flight(FIRST_KIT, seeded(7));
  while (flight.at < 300) { flight.hearts = 3; flight.step(1 / 60, autopilot(flight)); }
  const pushes = new Set<number>();
  through(flight, 'edsa', 2);
  let horns = 0;
  while (flight.warp) {
    flight.hearts = 3;
    flight.step(1 / 60, autopilot(flight));
    pushes.add(Math.sign(Math.round(flight.conditions.push)));
    horns += flight.news().filter(({ kind }) => kind === 'horn').length;
  }
  assert.ok(horns > 0 && pushes.size > 1);
  through(flight, 'space', 2);
  assert.ok(flight.handling.sink < 0.2);
});

test('the portal gun takes him past what is ahead, but never past a portal or a gate', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed));
    while (flight.at < 200 + seed * 25) { flight.hearts = 3; flight.step(1 / 60, autopilot(flight)); }
    if (flight.boss) continue;
    const doors = flight.pickups.filter(({ kind }) => kind === 'portal');
    flight.grant('gun');
    flight.useItem();
    const { at } = flight;
    let hopped = 0;
    for (let i = 0; i < 60; i++) {
      flight.hearts = 3;
      const before = flight.at;
      flight.step(1 / 60, autopilot(flight));
      hopped = Math.max(hopped, flight.at - before);
      if (flight.news().some(({ kind }) => kind === 'hop')) break;
    }
    if (flight.warp) continue;
    for (const door of doors) assert.ok(door.at > flight.at || door.at < at + 20, 'the portal is still ahead');
    if (doors.length === 0) assert.ok(hopped > 15, `${hopped} m`);
    while (flight.safe > 0) { flight.step(1 / 60, autopilot(flight)); assert.ok(!flight.crashed); }
  }
  const fight = new Flight(FIRST_KIT, seeded(2));
  while (fight.at < 200) { fight.hearts = 3; fight.step(1 / 60, autopilot(fight)); }
  fight.summon('witch');
  while (!fight.boss) { fight.hearts = 3; fight.step(1 / 60, autopilot(fight)); }
  const { left } = fight.boss;
  fight.grant('gun');
  fight.useItem();
  while (!fight.news().some(({ kind }) => kind === 'wound')) { fight.hearts = 3; fight.step(1 / 60, autopilot(fight)); assert.ok(fight.boss); }
  assert.ok(fight.boss.left < left);
});

test('a page of his story hides in the dream nest', () => {
  const flight = new Flight(FIRST_KIT, seeded(9));
  while (flight.at < 300) { flight.hearts = 3; flight.step(1 / 60, autopilot(flight)); }
  through(flight, 'nest', 4);
  const pages = [flight, ...flight.warp!.coming].flatMap(({ pickups }) => pickups).filter(({ kind }) => kind === 'page');
  assert.equal(new Set(pages).size, 1);
  assert.ok(Math.abs(pages[0].x) <= TUNING.bounds.side);
});

test('where a portal leads only depends on its number', () => {
  const row = (seed: number) => { const portals = new Portals(seed); return Array.from({ length: 8 }, () => portals.open()); };
  assert.deepEqual(row(5), row(5));
  assert.notDeepEqual(row(5), row(6));
});
