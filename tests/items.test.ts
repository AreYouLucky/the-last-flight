import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TUNING } from '../src/config.ts';
import { autopilot } from '../src/flight/autopilot.ts';
import { type Flyer, type Obstacle, flyerAt } from '../src/flight/course.ts';
import { FIRST_KIT } from '../src/flight/equipment.ts';
import { Flight } from '../src/flight/flight.ts';
import { ITEMS, crack, isPower } from '../src/flight/pickups.ts';
import { seeded } from './pilot.ts';

const STILL = { x: 0, y: 0 };

function openAir(seed = 1): Flight {
  const flight = new Flight(FIRST_KIT, seeded(seed));
  Object.defineProperty(flight, 'lookAhead', { value: () => {} });
  flight.obstacles.length = 0;
  flight.pickups.length = 0;
  while (flight.at < 120) flight.step(1 / 60, autopilot(flight));
  flight.news();
  return flight;
}
const bird = (x: number, y: number): Flyer => ({ look: 'bird', r: 0.6, x, y, weaveX: 0, weaveY: 0, often: 0 });
const block = (flight: Flight, ahead: number, flyers: Flyer[], bars: Obstacle['bars'] = []): Obstacle => {
  const obstacle: Obstacle = { at: flight.at + ahead, path: { x: 6, y: 12 }, bars, flyers, goblins: [], strikes: 0, pickups: [] };
  flight.obstacles.push(obstacle);
  return obstacle;
};
const log = (y: number) => ({ look: 'log' as const, ax: -17, ay: y, bx: 17, by: y, r: 0.6 });
const fly = (flight: Flight, seconds: number, steer = STILL) => {
  for (let i = 0; i < seconds * 60; i++) flight.step(1 / 60, steer);
  return flight.news();
};
const kinds = (news: { kind: string }[]) => news.map(({ kind }) => kind);

test('a power comes every 15 to 20 seconds, one before each boss, and never the same twice in a row', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed));
    const found = new Map<object, { kind: string; at: number; seconds: number }>();
    const fights: number[] = [];
    /** Seconds in the real world. */
    let seconds = 0;
    while (flight.at < 5_000) {
      flight.hearts = 3;
      const boss = flight.obstacles.find((obstacle) => obstacle.boss?.turn === 0);
      if (boss && !fights.includes(boss.at)) fights.push(boss.at);
      for (const pickup of flight.pickups) {
        if (isPower(pickup.kind) && !found.has(pickup) && !flight.warp && pickup.at > flight.at + 100) found.set(pickup, { kind: pickup.kind, at: pickup.at, seconds });
        // He takes none: they would change how long it takes.
        if (isPower(pickup.kind) && pickup.at < flight.at + 5) pickup.y = -50;
      }
      flight.boost = 0;
      if (!flight.warp) seconds += 1 / 60;
      flight.step(1 / 60, autopilot(flight));
    }
    const all = [...found.values()].sort((a, b) => a.at - b.at);
    assert.ok(fights.length > 1);
    for (const at of fights) assert.ok(all.some((power) => power.at < at && power.at > at - 90), `before the boss at ${at}`);
    all.slice(1).forEach(({ kind, seconds }, i) => {
      assert.notEqual(kind, all[i].kind);
      assert.ok(seconds - all[i].seconds < TUNING.drops.most + 13, `${seconds - all[i].seconds} s`);
    });
  }
});

test('he holds three things at most, and uses the newest first', () => {
  const flight = openAir();
  for (const item of ITEMS) flight.grant(item);
  assert.deepEqual(flight.items, [...ITEMS].reverse().slice(0, TUNING.items.most));
  const [first] = flight.items;
  flight.useItem();
  assert.ok(!flight.items.includes(first));
});

test('the egg bomb clears what is below him, and nothing above', () => {
  const flight = openAir();
  const { y } = flight;
  const obstacle = block(flight, 60, [bird(5, y - 4), bird(-5, y + 4)], [log(y - 3), log(y + 5)]);
  flight.grant('bomb');
  flight.useItem();
  const news = fly(flight, 0.6);
  assert.deepEqual([obstacle.flyers.length, obstacle.bars.length], [1, 1]);
  assert.ok(obstacle.bars[0].ay > y && obstacle.flyers[0].y > y);
  assert.equal(news.find(({ kind }) => kind === 'blast')!.points, 2 * TUNING.points.blast);
});

test('chili burns enemies and wood in front of him, and ends', () => {
  const flight = openAir();
  const obstacle = block(flight, 70, [bird(flight.x, flight.y), bird(9, 14)], [log(flight.y - 1), { ...log(flight.y + 1), look: 'rock' }]);
  flight.grant('chili');
  fly(flight, 1.1);
  assert.equal(obstacle.flyers.length, 1);
  assert.deepEqual(obstacle.bars.map(({ look }) => look), ['rock']);
});

test('the boomerang hits on the way out, and more on the way back', () => {
  const flight = openAir();
  const near = block(flight, 40, [bird(flight.x + 2, flight.y)]);
  const wide = block(flight, 60, [bird(flight.x + 6, flight.y)]);
  flight.grant('boomerang');
  flight.useItem();
  fly(flight, 0.45);
  assert.deepEqual([near.flyers.length, wide.flyers.length], [0, 1]);
  fly(flight, 0.7);
  assert.equal(wide.flyers.length, 0);
  fly(flight, 0.4);
  assert.equal(flight.boomerang, null);
});

test('tilaok stuns everything alive, and it can not hurt him any more', () => {
  const flight = openAir();
  flight.hearts = 1;
  const obstacle = block(flight, 30, [bird(flight.x, flight.y), bird(flight.x, flight.y - 1.5)]);
  flight.grant('tilaok');
  flight.useItem();
  fly(flight, 2);
  assert.ok(!flight.crashed && obstacle.stunned! > 1);
});

test('enemies go after the wooden chick', () => {
  const flight = openAir();
  const obstacle = block(flight, 55, [bird(6, 12), bird(5, 11)]);
  flight.grant('decoy');
  flight.useItem();
  fly(flight, 0.1);
  for (const flyer of obstacle.flyers) {
    const { x, y } = flyerAt(flyer, 0);
    assert.ok(Math.hypot(x - 6, y - 12) > 10, 'far from the way through');
  }
  fly(flight, TUNING.decoy.seconds);
  assert.equal(flight.decoy, null);
});

test('an eggshell takes one hit, and its pieces hit enemies nearby', () => {
  const flight = openAir();
  flight.hearts = 1;
  flight.grant('eggshell');
  block(flight, 8, [], [log(flight.y)]);
  const enemy = block(flight, 40, [bird(9, 3)]);
  const news = fly(flight, 0.5);
  assert.ok(kinds(news).includes('cracked') && !flight.crashed && !flight.shell && flight.hearts === 1);
  assert.equal(enemy.flyers.length, 0);
  fly(flight, 1.6);
  block(flight, 4, [], [log(flight.y)]);
  fly(flight, 0.5);
  assert.ok(flight.crashed, 'only one hit');
});

test('he hatches again once in a flight', () => {
  const flight = openAir();
  flight.hearts = 1;
  flight.grant('hatch');
  const wall = () => block(flight, 5, [], [log(flight.y)]);
  wall();
  assert.ok(kinds(fly(flight, 0.5)).includes('hatched') && !flight.crashed && flight.hearts === 1);
  fly(flight, TUNING.hatch.safe);
  // Another one is only worth a heart now.
  flight.grant('hatch');
  assert.ok(!flight.hatch);
  assert.equal(flight.hearts, 2);
  flight.hearts = 1;
  wall();
  fly(flight, 0.5);
  assert.ok(flight.crashed);
});

test('spring boots bounce off heads, for more each time', () => {
  const flight = openAir();
  flight.hearts = 1;
  flight.grant('boots');
  const points: number[] = [];
  for (let i = 0; i < 3; i++) {
    flight.y = 8;
    flight.vy = 0;
    block(flight, 3, [bird(flight.x, flight.y - 0.8)]);
    points.push(...fly(flight, 0.6).filter(({ kind }) => kind === 'bounce').map((news) => news.points));
  }
  assert.deepEqual(points, [1, 2, 3].map((times) => times * TUNING.boots.points));
  assert.ok(!flight.crashed);
});

test('the rocket has to be let go in time', () => {
  const [brave, greedy] = [openAir(), openAir()];
  for (const flight of [brave, greedy]) {
    flight.grant('rocket');
    flight.useItem();
  }
  fly(brave, TUNING.rocket.seconds - 0.3);
  assert.ok(brave.speed > 45);
  const { hearts } = brave;
  brave.useItem();
  const [released] = brave.news().filter(({ kind }) => kind === 'release');
  assert.ok(released.points > TUNING.rocket.points * 0.85 && brave.hearts === hearts);
  const news = fly(greedy, TUNING.rocket.seconds + 0.2);
  assert.ok(kinds(news).includes('explode') && greedy.hearts === hearts - 1);
});

test('the golden egg pays only if nothing hits him', () => {
  const [careful, clumsy] = [openAir(), openAir()];
  for (const flight of [careful, clumsy]) flight.grant('egg');
  block(clumsy, 6, [], [log(clumsy.y)]);
  const [kept, lost] = [careful, clumsy].map((flight) => {
    const news = [];
    for (let i = 0; i < TUNING.egg.seconds * 60 + 5; i++) {
      flight.step(1 / 60, i < 200 && flight === clumsy ? STILL : autopilot(flight));
      news.push(...flight.news());
    }
    return news;
  });
  assert.equal(kept.find(({ kind }) => kind === 'laid')?.points, TUNING.egg.points);
  assert.ok(kinds(lost).includes('spilt') && !kinds(lost).includes('laid'));
});

test('in fiesta mode enemies turn into coins', () => {
  const flight = openAir();
  const obstacle = block(flight, 60, [bird(2, 8), bird(-3, 9)]);
  flight.grant('fiesta');
  fly(flight, 0.1);
  assert.equal(obstacle.flyers.length, 0);
  assert.equal(flight.pickups.filter(({ kind }) => kind === 'coin').length, 2);
});

test('the hook swings him to the next way through, faster and unhurt', () => {
  const flight = openAir();
  const obstacle = block(flight, 60, []);
  const { speed } = flight;
  flight.grant('hook');
  flight.useItem();
  fly(flight, 0.5);
  assert.ok(flight.speed > speed * 1.3 && flight.safe > 0);
  assert.ok(Math.hypot(flight.x - obstacle.path.x, flight.y - obstacle.path.y) < 5);
});

test('a balut is good about two times in three, and the bad ones do not last', () => {
  const inside = Array.from({ length: 1000 }, (_, i) => crack(i / 1000));
  const bad = inside.filter((kind) => kind === 'dizzy' || kind === 'heavy').length;
  assert.equal(bad, Math.round(1000 * (1 - TUNING.balut.good)));
  const flight = openAir();
  flight.grant('balut', 0.75);
  assert.ok(flight.flipped);
  fly(flight, TUNING.dizzy.seconds + 0.1);
  assert.ok(!flight.flipped);
  const { sink } = flight.conditions;
  flight.grant('balut', 0.95);
  fly(flight, 0.1);
  assert.equal(flight.conditions.sink, sink + TUNING.heavy.sink);
});

test('every power warns him one second before it ends', () => {
  for (const kind of ['chili', 'fiesta', 'magnet'] as const) {
    const flight = openAir();
    flight.grant(kind);
    flight.news();
    let warned = 0;
    while (flight.powers[kind] > 0) {
      flight.step(1 / 60, autopilot(flight));
      if (kinds(flight.news()).includes('ending')) warned = flight.powers[kind];
    }
    assert.ok(Math.abs(warned - TUNING.ending) < 0.05, `${kind}: ${warned}`);
  }
});

test('a boss warns half a second before each attack, and can be hit in between', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const flight = new Flight(FIRST_KIT, seeded(seed));
    flight.bonus = TUNING.bosses.first;
    let struck = 0;
    let warnedFor = 0;
    let open = 0;
    let fights: number = 0;
    const seen = new Set<Obstacle>();
    for (let i = 0; i < 60 * 90 && fights === 0; i++) {
      flight.hearts = 3;
      flight.step(1 / 60, autopilot(flight));
      flight.boost = 0;
      for (const kind of Object.keys(flight.powers) as (keyof Flight['powers'])[]) flight.powers[kind] = 0;
      for (const obstacle of flight.obstacles) {
        if (!obstacle.boss || !obstacle.struck || seen.has(obstacle)) continue;
        seen.add(obstacle);
        struck++;
        assert.ok(warnedFor > 0.3 && warnedFor < 0.8, `warned for ${warnedFor} s`);
        warnedFor = 0;
      }
      if (flight.warned) warnedFor += 1 / 60;
      if (flight.open) open += 1 / 60;
      if (kinds(flight.news()).includes('won')) fights++;
    }
    assert.ok(struck >= 4 && open > struck * 0.3, `${open} s open in ${struck} attacks`);
  }
});
