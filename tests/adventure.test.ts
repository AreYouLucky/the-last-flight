import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TUNING } from '../src/config.ts';
import { autopilot } from '../src/flight/autopilot.ts';
import { BOSS_NAMES } from '../src/flight/bosses.ts';
import { FIRST_KIT, handlingOf } from '../src/flight/equipment.ts';
import { Flight, type Happening } from '../src/flight/flight.ts';
import { FIRST_LOOKS, PARTS, WARES, Wardrobe } from '../src/flight/looks.ts';
import { MISSIONS, Missions, missionText } from '../src/flight/missions.ts';
import { PLACES, placeAt, shareOf } from '../src/flight/places.ts';
import { Weather } from '../src/flight/weather.ts';
import { seeded, stepFairly } from './pilot.ts';

test('the first boss comes at 1,000 points, and is beaten after its last attack', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed));
    const { first } = TUNING.bosses;
    let came = 0;
    let won = 0;
    let warped = false;
    while (won === 0) {
      stepFairly(flight);
      for (const { kind, note, points } of flight.news()) {
        warped ||= kind === 'warp';
        if (flight.boss && note === BOSS_NAMES[flight.boss.kind].comes) {
          came = flight.points;
          assert.equal(flight.boss.left, TUNING.bosses.sets[flight.boss.kind]);
        }
        if (kind !== 'won') continue;
        won++;
        assert.equal(points, TUNING.points.boss[flight.beaten!] * flight.worth);
        assert.equal(flight.boss, null);
      }
    }
    // Another world pays well, and no boss comes there.
    assert.ok(came >= first && came < first + (warped ? 2_400 : 1_200), `seed ${seed}: at ${came}`);
  }
});

test('ramming the eagle with a firework brings the storm, and once more ends the fight', () => {
  let rammed = 0;
  let brewed = 0;
  for (let seed = 1; seed <= 30 && (rammed < 5 || brewed < 5); seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed));
    flight.summon('eagle');
    while (flight.at < 3_000) {
      stepFairly(flight);
      const next = flight.obstacles.find(({ at }) => at > flight.at);
      const bird = next?.flyers.find(({ look }) => look === 'eagle');
      if (!flight.boss || !next?.boss?.left || !bird || next.at - flight.at > 3) continue;
      const { storm } = flight.boss;
      flight.news();
      flight.safe = 1;
      [flight.x, flight.y] = [Math.max(-9.9, Math.min(9.9, bird.x)), Math.max(1.7, Math.min(14.9, bird.y))];
      const news: Happening[] = [];
      while (flight.safe > 0) { flight.step(1 / 60, { x: 0, y: 0 }); news.push(...flight.news()); }
      if (!news.some(({ kind }) => kind === 'smash')) continue;
      if (!storm) {
        assert.equal(news.filter(({ kind }) => kind === 'storm').length, 1);
        assert.ok(flight.boss?.storm && flight.boss.left <= TUNING.bosses.storm && flight.boss.left > 0);
        const { left } = flight.boss;
        assert.equal(flight.obstacles.filter(({ boss, at, pushed }) => boss && at > flight.at && pushed === undefined).every(({ boss }) => boss!.storm && boss!.left < left), true);
        brewed++;
        continue;
      }
      assert.equal(news.filter(({ kind }) => kind === 'won').length, 1);
      assert.equal(flight.boss, null);
      assert.ok(flight.obstacles.every((obstacle) => !obstacle.boss || obstacle.passed));
      rammed++;
    }
  }
  assert.ok(rammed >= 4 && brewed >= 4, `only ${rammed} and ${brewed}`);
});

test('the places follow each other, and the cave keeps the weather out', () => {
  const { metres, blend } = TUNING.places;
  PLACES.forEach((place, i) => {
    assert.equal(placeAt(i * metres + 1).place, place);
    assert.equal(placeAt((i + PLACES.length) * metres + 1).place, place);
  });
  for (let at = 0; at < 9_000; at += 7) {
    assert.ok(Math.abs(PLACES.reduce((sum, place) => sum + shareOf(place, at), 0) - 1) < 1e-9);
  }
  const cave = PLACES.indexOf('cave') * metres;
  for (let seed = 1; seed <= 10; seed++) {
    const weather = new Weather(seeded(seed));
    for (let at = cave + blend; at < cave + metres; at += 10) {
      const { sky, push, lift, drag, rain } = weather.at(at, handlingOf(FIRST_KIT));
      assert.equal(sky, 'clear');
      assert.equal(Math.abs(push) + Math.abs(lift) + drag + rain, 0);
    }
  }
});

test('he joins the birds at 5 km, once in each flight', () => {
  const flight = new Flight(FIRST_KIT, seeded(3));
  const places: string[] = [];
  let home = 0;
  while (flight.at < 6_000) {
    stepFairly(flight);
    for (const { kind, note } of flight.news()) {
      if (kind === 'place') places.push(note ?? '');
      if (kind !== 'home') continue;
      home++;
      assert.equal(flight.metres, TUNING.home);
    }
  }
  assert.equal(home, 1);
  assert.deepEqual(places.slice(0, 4), ['The forest!', 'The cave!', 'The snowy mountain!', 'The canyon!']);
});

test('missions fill up, pay out and get harder, and never repeat at one time', () => {
  const missions = new Missions();
  const texts = new Set<string>();
  let paid = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed));
    missions.start();
    while (flight.at < 4_000 && !flight.crashed) {
      // A bold player: takes eggs, lights every firework and flies straight on with it.
      flight.fire();
      flight.step(1 / 60, flight.safe > 0 ? { x: 0, y: 0 } : autopilot(flight));
      for (const { mission, reward } of missions.follow(flight, flight.news())) {
        assert.equal(mission.have, mission.need);
        assert.ok(reward >= 25 && reward <= 100);
        texts.add(missionText(mission));
        paid += reward;
      }
      assert.equal(new Set(missions.active.map(({ goal }) => goal)).size, MISSIONS);
      assert.ok(missions.active.every(({ have, need }) => have < need));
    }
  }
  assert.ok(missions.total >= 12 && texts.size >= 10 && paid > 500, `${missions.total} done, ${texts.size} kinds, ${paid} coins`);
  // Saving and loading changes nothing.
  assert.deepEqual(new Missions(JSON.parse(JSON.stringify(missions.state))).state, missions.state);
});

test('a flight distance only counts within one flight', () => {
  const missions = new Missions({ active: [{ goal: 'far', have: 250 }], done: {} });
  missions.start();
  assert.equal(missions.active[0].have, 0);
  const flight = new Flight(FIRST_KIT, seeded(1));
  while (flight.at < 200) stepFairly(flight);
  missions.follow(flight, []);
  assert.equal(missions.active[0].have, flight.metres);
});

test('damaged saves still give three missions and a working wardrobe', () => {
  for (const saved of [null, 'x', 7, [], { active: 'no', done: 3 }, { active: [null, { goal: 'dance' }, { goal: 'coins', have: 1e9 }, { goal: 'coins' }], done: { smash: -4, far: 'x' } }]) {
    const missions = new Missions(saved);
    assert.equal(missions.active.length, MISSIONS);
    assert.ok(missions.active.every(({ have, need }) => have >= 0 && have < need));
  }
  for (const saved of [null, 'x', [], { coins: -5, owned: 'all', looks: 2 }, { coins: 'NaN', owned: ['hat:moon'], looks: { hat: 'crown' } }]) {
    const wardrobe = new Wardrobe(saved);
    assert.equal(wardrobe.coins, 0);
    assert.deepEqual(wardrobe.looks, FIRST_LOOKS);
  }
});

test('coins buy looks once, and only if there are enough', () => {
  const wardrobe = new Wardrobe();
  assert.ok(PARTS.every((part) => WARES[part][0].price === 0 && wardrobe.has(part, WARES[part][0].id)));
  wardrobe.coins = 400;
  assert.equal(wardrobe.buy('hat', 'crown'), false);
  wardrobe.wear('hat', 'crown');
  assert.equal(wardrobe.looks.hat, 'none');
  assert.equal(wardrobe.buy('hat', 'straw'), true);
  assert.equal(wardrobe.coins, 100);
  assert.equal(wardrobe.looks.hat, 'straw');
  assert.equal(wardrobe.buy('hat', 'straw'), false);
  assert.equal(wardrobe.coins, 100);
  assert.deepEqual(new Wardrobe(JSON.parse(JSON.stringify(wardrobe.state))).state, wardrobe.state);
});

test('looks cost more and more, and the dearest take long to save for', () => {
  for (const part of PARTS) {
    const prices = WARES[part].filter(({ gift }) => !gift).map(({ price }) => price);
    assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
    assert.ok(prices[1] >= 300 && prices.at(-1)! >= 10_000);
    assert.equal(new Set(WARES[part].map(({ id }) => id)).size, WARES[part].length);
    if (part !== 'hat') assert.ok(WARES[part].every(({ colors, pattern }) => colors.length >= (pattern ? 3 : 2)));
  }
});
