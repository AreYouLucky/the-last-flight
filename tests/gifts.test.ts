import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TUNING } from '../src/config.ts';
import { autopilot } from '../src/flight/autopilot.ts';
import { Course, type Obstacle } from '../src/flight/course.ts';
import { dailyFlight, hoursLeft, kitOf, today } from '../src/flight/daily.ts';
import { FIRST_KIT, handlingOf } from '../src/flight/equipment.ts';
import { Flight, type Happening } from '../src/flight/flight.ts';
import { GIFTS, type Gift, noGifts, offer } from '../src/flight/gifts.ts';
import { seeded } from './pilot.ts';

const { combo, bosses } = TUNING;
const STILL = { x: 0, y: 0 };

/** A flight with nothing in it but the obstacles of the test. */
function emptySky(): Flight {
  const flight = new Flight(FIRST_KIT, seeded(1));
  Object.defineProperty(flight, 'lookAhead', { value: () => {} });
  flight.obstacles.length = 0;
  flight.pickups.length = 0;
  while (flight.at < 100) flight.step(1 / 60, autopilot(flight));
  flight.news();
  // Without weather, which would push him aside.
  Object.defineProperty(flight['weather'], 'at', { value: () => ({ ...flight.conditions, sky: 'clear', push: 0, lift: 0, drag: 0, sink: 0 }) });
  return flight;
}

/** Passes a post that is `spare` metres away from him. */
function pass(flight: Flight, spare: number): Happening[] {
  const r = 0.5;
  const x = flight.x + TUNING.hitRadius + r + spare;
  flight.obstacles.push({
    at: flight.at + 0.5, path: { x: flight.x, y: flight.y }, flyers: [], pickups: [], strikes: 0, goblins: [],
    bars: [{ look: 'rock', ax: x, ay: -50, bx: x, by: 50, r }],
  });
  const news: Happening[] = [];
  const until = flight.at + 4;
  while (flight.at < until) {
    flight.vx = 0;
    flight.step(1 / 60, STILL);
    news.push(...flight.news());
  }
  flight.obstacles.length = 0;
  return news;
}

test('close calls in a row are worth more and more, up to a limit', () => {
  const flight = emptySky();
  const points = Array.from({ length: 7 }, () => pass(flight, 0.4).find(({ kind }) => kind === 'close')!);
  assert.deepEqual(points.map(({ times }) => times), [1, 2, 3, 4, 5, 5, 5]);
  assert.deepEqual(points.map((news) => news.points), [1, 2, 3, 4, 5, 5, 5].map((times) => times * TUNING.points.close));
});

test('playing it safe, or a hit, ends the row of close calls', () => {
  const flight = emptySky();
  for (let i = 0; i < 3; i++) pass(flight, 0.4);
  for (let i = 1; i < combo.misses; i++) assert.deepEqual(pass(flight, 3), []);
  assert.equal(flight.combo, 3, 'not at once');
  pass(flight, 0.4);
  assert.equal(flight.combo, 4);
  for (let i = 0; i < combo.misses; i++) pass(flight, 3);
  assert.equal(flight.combo, 0);

  for (let i = 0; i < 3; i++) pass(flight, 0.4);
  assert.ok(pass(flight, -0.3).some(({ kind }) => kind === 'hurt'));
  assert.equal(flight.combo, 0);
});

/** Flies on until `done`. Nothing can hurt him. */
function flyUntil(flight: Flight, done: () => boolean, news: Happening[] = []): Happening[] {
  for (let i = 0; i < 60 * 300 && !done(); i++) {
    flight.hearts = 3;
    flight.step(1 / 60, autopilot(flight));
    news.push(...flight.news());
  }
  assert.ok(done(), 'it never happened');
  return news;
}
const atBoss = (seed: number) => {
  const flight = new Flight(FIRST_KIT, seeded(seed));
  flight.bonus = bosses.first;
  flyUntil(flight, () => flight.boss !== null);
  return flight;
};

test('a firework or a sword takes two attacks away from any boss', () => {
  for (let seed = 1; seed <= 24; seed++) {
    for (const weapon of ['firework', 'sword'] as const) {
      const flight = atBoss(seed);
      const { left, kind } = flight.boss!;
      // Only her own shots hurt her.
      if (kind === 'witch') continue;
      if (weapon === 'firework') {
        flight.fireworks = 1;
        flight.fire();
      } else {
        flight.carries.sword = 1;
        flight.use('sword');
      }
      const label = `${weapon} at the ${kind}`;
      const seen = new Set<Obstacle>();
      const news: Happening[] = flight.news();
      // It hits as soon as the boss is open: after its first attack.
      let before = left;
      flyUntil(flight, () => {
        for (const obstacle of flight.obstacles) if (obstacle.boss) seen.add(obstacle);
        if (news.some(({ kind: what }) => what === 'wound')) return true;
        before = flight.boss!.left;
        return false;
      }, news);
      assert.ok(flight.open && !flight.warned, `${label} hits an open boss`);
      assert.equal(flight.boss!.left, before - bosses.wound, label);
      assert.ok(before >= left - 1, `${label} hits after ${left - before} attacks`);
      flyUntil(flight, () => {
        for (const obstacle of flight.obstacles) if (obstacle.boss) seen.add(obstacle);
        return flight.boss === null;
      }, news);
      const coming = [...seen].filter(({ boss, pushed, sliced }) => boss!.left >= 0 && (pushed === undefined || sliced));
      assert.ok(coming.length <= left - bosses.wound + 1, `${label}: ${coming.length} attacks after ${left}`);
      assert.equal(news.filter((news) => news.kind === 'won').length, 1, label);
    }
  }
});

test('enough hits beat a boss, and then the next one still comes', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const flight = atBoss(seed);
    const news: Happening[] = [];
    flyUntil(flight, () => {
      flight.fireworks = 1;
      flight.boost = 0;
      flight.fire();
      return flight.boss === null;
    }, news);
    news.push(...flight.news());
    assert.equal(flight.boss, null, 'beaten');
    assert.equal(news.filter(({ kind }) => kind === 'won').length, 1);
    flyUntil(flight, () => flight.boss !== null, news);
    assert.equal(news.filter(({ kind }) => kind === 'gift').length, 1, 'one gate between two bosses');
  }
});

test('three different gifts to choose from after every boss, and nothing in the way', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const course = new Course(handlingOf(FIRST_KIT), seeded(seed));
    while (course.upcoming < 1000) course.next(900);
    let ended = false;
    let gates = 0;
    for (let i = 0; i < 400; i++) {
      const obstacle = course.next(bosses.first + i * 60);
      assert.equal(obstacle.gates !== undefined, ended, 'right after the last attack');
      if (obstacle.gates) {
        gates += 1;
        assert.equal(new Set(obstacle.gates).size, 3);
        assert.equal(obstacle.bars.length + obstacle.flyers.length + obstacle.pickups.length, 0);
      }
      ended = obstacle.boss?.left === 0;
    }
    assert.ok(gates >= 5);
  }
});

test('he gets what is in the gate he flies through, and time slows down to choose', () => {
  const taken = new Set<Gift>();
  for (const place of [0, 1, 2]) {
    for (const gift of GIFTS) {
      const flight = emptySky();
      const gates = [gift, gift, gift].map((same, i) => (i === place ? same : 'luck' as Gift));
      flight.obstacles.push({ at: flight.at + 150, path: { x: 0, y: 8 }, gates, bars: [], flyers: [], strikes: 0, goblins: [], pickups: [] });
      const before = { hearts: flight.hearts, fireworks: flight.fireworks, sword: flight.carries.sword, shield: flight.carries.shield };
      const normal = flight.speed;
      let slowest = Infinity;
      const news: Happening[] = [];
      while (flight.obstacles[0]?.taken === undefined) {
        const to = (place - 1) * TUNING.gates.aside;
        flight.step(1 / 60, { x: Math.sign(Math.round(to - flight.x)), y: autopilot(flight).y });
        slowest = Math.min(slowest, flight.speed);
        news.push(...flight.news());
      }
      assert.deepEqual(news.map(({ kind }) => kind).filter((kind) => kind !== 'weather'), ['choose', 'gift']);
      assert.ok(slowest < normal * 0.6);
      assert.equal(flight.gifts[gift], 1);
      const more = { hearts: gift === 'heart' ? 1 : 0, fireworks: gift === 'firework' ? 2 : 0, sword: gift === 'sword' ? 2 : 0, shield: gift === 'shield' ? 2 : 0 };
      assert.deepEqual({ hearts: flight.hearts, fireworks: flight.fireworks, sword: flight.carries.sword, shield: flight.carries.shield }, {
        hearts: before.hearts + more.hearts, fireworks: before.fireworks + more.fireworks, sword: before.sword + more.sword, shield: before.shield + more.shield,
      });
      taken.add(gift);
    }
  }
  assert.equal(taken.size, GIFTS.length);
});

test('coins, the magnet and getting smaller do what they say', () => {
  const flight = emptySky();
  const coin = (x: number) => ({ kind: 'coin' as const, x, y: flight.y, at: flight.at + 30, to: { x: 0, y: 8 } });
  flight.gifts.coins = 2;
  flight.pickups.push(coin(flight.x));
  for (let i = 0; i < 120; i++) flight.step(1 / 60, autopilot(flight));
  assert.equal(flight.coins, 3);
  flight.gifts.magnet = 1;
  flight.pickups.push(coin(flight.x + 4.5));
  for (let i = 0; i < 120; i++) flight.step(1 / 60, STILL);
  assert.equal(flight.coins, 6);
  flight.gifts.small = 2;
  assert.ok(Math.abs(flight.size - TUNING.gates.small ** 2) < 1e-9);
});

test('a gift he has enough of is not offered any more', () => {
  const gifts = { ...noGifts(), heart: TUNING.gates.most.heart, luck: TUNING.gates.most.luck };
  for (let seed = 1; seed <= 50; seed++) assert.ok(!offer(gifts, seeded(seed)).some((gift) => gift === 'heart' || gift === 'luck'));
});

/** What tells one obstacle from another, without where exactly it is. */
const looksOf = ({ gates, boss, bars, flyers }: Obstacle) => (gates ? 'gates' : boss ? `${boss.kind}` : [...new Set([...bars, ...flyers].map(({ look }) => look))].join('+'));

/** Everything that comes in a daily flight of `metres`. */
function dailyCourse(day: string, metres: number, play: (flight: Flight) => void): Obstacle[] {
  const flight = dailyFlight(day);
  const seen = new Set<Obstacle>();
  while (flight.at < metres) {
    flight.hearts = 3;
    play(flight);
    flight.step(1 / 60, autopilot(flight));
    flight.news();
    // What waits behind the portals is not part of the course.
    for (const obstacle of flight.obstacles) if (!obstacle.realm) seen.add(obstacle);
  }
  return [...seen];
}

test('the daily flight is the same for everyone, however they play', () => {
  for (const day of ['2026-12-25', '2026-12-26', '2027-01-01']) {
    const plain = dailyCourse(day, 3500, (flight) => { flight.pickups.length = 0; });
    const rich = dailyCourse(day, 3500, (flight) => { flight.bonus += 50; });
    const before = (list: Obstacle[]) => list.slice(0, list.findIndex(({ gates }) => gates) + 1);
    // Up to the first gates everything is the same, to the centimetre.
    assert.ok(before(plain).length > 15);
    assert.deepEqual(before(rich).map(({ at, bars, path }) => [at, bars, path]), before(plain).map(({ at, bars, path }) => [at, bars, path]));

    // Who hits the boss flies less far to the next danger, but it is the same danger.
    const fighter = dailyCourse(day, 3500, (flight) => {
      if (!flight.boss || flight.boost > 0) return;
      flight.fireworks = 1;
      flight.fire();
    });
    const after = (list: Obstacle[]) => list.slice(list.findIndex(({ gates }) => gates)).filter(({ boss }) => !boss).map(looksOf);
    const [a, b] = [after(plain), after(fighter)];
    // Where a new stage begins may differ a little after that.
    const same = Math.min(a.length, b.length, 25);
    assert.ok(same > 14, `only ${same} to compare`);
    assert.deepEqual(b.slice(0, same), a.slice(0, same), day);
  }
  const looks = (day: string) => dailyCourse(day, 1200, () => {}).map(looksOf).join();
  assert.notEqual(looks('2026-12-25'), looks('2026-12-26'));
});

test('a new day begins at midnight in the Philippines', () => {
  const midnight = Date.UTC(2026, 11, 25, 16);
  assert.equal(today(midnight - 1), '2026-12-25');
  assert.equal(today(midnight), '2026-12-26');
  assert.equal(hoursLeft(midnight), 24);
  assert.equal(hoursLeft(midnight - 1), 1);
  assert.equal(new Set(Array.from({ length: 30 }, (_, i) => JSON.stringify(kitOf(today(midnight + i * 86_400_000))))).size > 15, true);
});

test('every daily flight can be flown without being hit', () => {
  for (let i = 0; i < 20; i++) {
    const day = today(Date.UTC(2026, 11, 25) + i * 86_400_000);
    const flight = dailyFlight(day);
    while (flight.at < 5000) {
      flight.pickups.length = 0;
      flight.hearts = 1;
      flight.step(1 / 60, autopilot(flight));
      assert.ok(!flight.crashed, `${day}: crashed at ${flight.metres} m`);
    }
  }
});
