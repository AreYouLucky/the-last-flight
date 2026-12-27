import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STAGES, TUNING } from '../src/config.ts';
import { autopilot } from '../src/flight/autopilot.ts';
import { Course, type Obstacle, touches } from '../src/flight/course.ts';
import { FIRST_KIT, handlingOf } from '../src/flight/equipment.ts';
import { Flight, type Happening } from '../src/flight/flight.ts';
import { POWERS, TIMED, type Timed, isPower } from '../src/flight/pickups.ts';
import { GUIDED } from '../src/guide-screen.ts';
import { everyKit, seeded } from './pilot.ts';

const STILL = { x: 0, y: 0 };

/** A flight through open air. Add what the test is about. */
function openAir(seed = 1): Flight {
  const flight = new Flight(FIRST_KIT, seeded(seed));
  Object.defineProperty(flight, 'lookAhead', { value: () => {} });
  flight.obstacles.length = 0;
  flight.pickups.length = 0;
  while (flight.at < 120) flight.step(1 / 60, autopilot(flight));
  flight.news();
  return flight;
}

const take = (flight: Flight, kind: Timed) => {
  flight.pickups.push({ kind, x: flight.x, y: flight.y, at: flight.at + 1, to: { x: 0, y: 8 } });
  flight.step(1 / 60, STILL);
  assert.deepEqual(flight.news().map((news) => news.kind), [kind]);
};

test('every power lasts as long as it should, then stops', () => {
  for (const kind of TIMED) {
    const flight = openAir();
    take(flight, kind);
    let seconds = 0;
    while (flight.powers[kind] > 0 && seconds < 60) {
      flight.step(1 / 60, autopilot(flight));
      seconds += 1 / 60;
    }
    assert.ok(Math.abs(seconds - TUNING[kind].seconds) < 0.05, `${kind} lasts ${seconds} s`);
    assert.equal(flight.size, 1);
  }
});

test('slow motion slows the flight, but not his steering', () => {
  const [slow, normal] = [openAir(), openAir()];
  take(slow, 'slow');
  normal.step(1 / 60, STILL);
  const [from, sideways] = [slow.at, slow.x];
  for (let i = 0; i < 120; i++) for (const flight of [slow, normal]) flight.step(1 / 60, { x: i < 20 ? 1 : 0, y: 0 });
  assert.ok(slow.at - from < (normal.at - from) * 0.7);
  assert.ok(slow.x - sideways > 2 && Math.abs(slow.x - normal.x) < 0.5, `${slow.x} and ${normal.x}`);
});

test('the magnet brings in coins he would have missed', () => {
  for (const [kind, coins] of [['magnet', 5], ['golden', 0]] as const) {
    const flight = openAir();
    take(flight, kind);
    for (let i = 0; i < 5; i++) flight.pickups.push({ kind: 'coin', x: i % 2 ? 8 : -8, y: 5 + i * 2, at: flight.at + 40 + i * 6, to: { x: 0, y: 8 } });
    for (let i = 0; i < 180; i++) flight.step(1 / 60, STILL);
    assert.equal(flight.coins, coins);
  }
});

test('the golden egg doubles everything, on top of the stage', () => {
  const flight = openAir();
  assert.equal(flight.worth, 1);
  take(flight, 'golden');
  const { points, metres } = flight;
  for (let i = 0; i < 60; i++) flight.step(1 / 60, STILL);
  assert.ok(Math.abs(flight.points - points - (flight.metres - metres) * 2) <= 2);
  flight.stage = STAGES.length - 1;
  assert.equal(flight.worth, 4);
});

test('a tiny chicken fits where he would crash, and grows back slowly', () => {
  const flight = openAir();
  // Two logs with a gap that is too small for him.
  const log = (y: number) => ({ look: 'log' as const, ax: -17, ay: y, bx: 17, by: y, r: 0.6 });
  const tight: Obstacle = { at: flight.at, path: { x: 0, y: 8 }, bars: [log(6.9), log(9.1)], flyers: [], strikes: 0, goblins: [], pickups: [] };
  assert.ok(touches(0, 8, 0, tight));
  assert.ok(!touches(0, 8, 0, tight, TUNING.hitRadius * TUNING.tiny.size));
  take(flight, 'tiny');
  let { size } = flight;
  assert.equal(size, TUNING.tiny.size);
  while (flight.powers.tiny > 0) {
    flight.step(1 / 60, autopilot(flight));
    assert.ok(flight.size - size < 0.03, 'he never jumps back to full size');
    ({ size } = flight);
  }
});

test('the corn cannon clears animals out of the way, and nothing else', () => {
  const count = (cannon: boolean) => {
    let animals = 0;
    let others = 0;
    let pops = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const flight = new Flight(FIRST_KIT, seeded(seed));
      flight.bonus = 1700;
      while (flight.at < 1500) {
        if (cannon) flight.powers.corn = 5;
        flight.safe = 0;
        for (let i = flight.pickups.length - 1; i >= 0; i--) if (isPower(flight.pickups[i].kind)) flight.pickups.splice(i, 1);
        flight.step(1 / 60, autopilot(flight));
        assert.ok(!flight.crashed);
        for (const { kind, points } of flight.news() as Happening[]) {
          if (kind !== 'pop') continue;
          pops++;
          assert.equal(points, Math.round(TUNING.points.corn * flight.worth));
        }
        const next = flight.obstacles.find(({ at }) => Math.abs(at - flight.at) < flight.speed / 120);
        for (const { look } of next?.flyers ?? []) {
          if (look === 'bird' || look === 'bat' || look === 'piranha') animals++;
          else others++;
        }
      }
    }
    return { animals, others, pops };
  };
  const [without, shot] = [count(false), count(true)];
  assert.equal(without.pops, 0);
  assert.ok(shot.animals < without.animals * 0.5, `${shot.animals} of ${without.animals} are left`);
  assert.ok(shot.others > without.others * 0.7, `${shot.others} of ${without.others}`);
});

test('lanterns only come at night, and light it up', () => {
  const lanterns = (score: number) => {
    let found = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const course = new Course(handlingOf(FIRST_KIT), seeded(seed));
      for (let i = 0; i < 150; i++) found += course.next(score).pickups.filter(({ kind }) => kind === 'lantern').length;
    }
    return found;
  };
  assert.equal(lanterns(9_000), 0);
  assert.ok(lanterns(12_000) > 45);

  const flight = new Flight(FIRST_KIT, seeded(2));
  flight.bonus = 11_000;
  while (flight.conditions.night < 1) { flight.powers.lantern = 0; flight.step(1 / 60, autopilot(flight)); flight.crashed = false; }
  const { sight } = flight.conditions;
  flight.powers.lantern = TUNING.lantern.seconds;
  for (let i = 0; i < 60; i++) { flight.step(1 / 60, autopilot(flight)); flight.crashed = false; }
  assert.ok(flight.conditions.night < 0.2 && flight.conditions.sight > sight + 0.2);
});

test('powers never lead him into a crash, whatever he wears', () => {
  everyKit.forEach((kit, i) => {
    const flight = new Flight(kit, seeded(i + 500));
    flight.bonus = STAGES[i % STAGES.length].from;
    while (flight.at < 3_000) {
      // One power after another, but none that saves him from a crash.
      for (const power of TIMED) if (flight.powers[power] === 0 && Math.floor(flight.time / 3) % TIMED.length === TIMED.indexOf(power)) flight.powers[power] = 2.5;
      for (let k = flight.pickups.length - 1; k >= 0; k--) if (isPower(flight.pickups[k].kind)) flight.pickups.splice(k, 1);
      flight.step(1 / 60, autopilot(flight));
      assert.ok(!flight.crashed, `${Object.values(kit).join(' ')}: crashed at ${flight.metres} m`);
    }
  });
});

test('he carries swords and shields until he uses them, two of each at most', () => {
  for (const kind of ['sword', 'shield'] as const) {
    const flight = openAir();
    flight.use(kind);
    assert.deepEqual(flight.news(), [], 'nothing happens without one');
    for (let i = 0; i < 3; i++) flight.pickups.push({ kind, x: flight.x, y: flight.y, at: flight.at + 1, to: { x: 0, y: 8 } });
    flight.step(1 / 60, STILL);
    assert.equal(flight.carries[kind], 2);
    flight.use(kind);
    assert.equal(flight.carries[kind], 1);
  }
});

test('the sword slices everything in sight, for points', () => {
  const flight = new Flight(FIRST_KIT, seeded(3));
  while (flight.at < 200) flight.step(1 / 60, autopilot(flight));
  flight.carries.sword = 1;
  flight.news();
  const ahead = flight.obstacles.filter(({ at }) => at >= flight.at && at - flight.at <= TUNING.sword.metres);
  assert.ok(ahead.length > 3);
  flight.use('sword');
  assert.ok(ahead.every(({ sliced, pushed }) => sliced && pushed === 0));
  assert.deepEqual(flight.news().map(({ kind, points }) => [kind, points]), [['slash', ahead.length * TUNING.points.slice]]);
  // Without steering he flies through all of it.
  flight.hearts = 1;
  while (flight.at < ahead[ahead.length - 1].at + 1) flight.step(1 / 60, STILL);
  assert.ok(!flight.crashed);
});

test('the shield protects him for 8 seconds, and costs no hearts or clones', () => {
  const flight = openAir();
  flight.carries.shield = 1;
  flight.hearts = 1;
  flight.clones = 60;
  flight.sides = [-1, 1];
  flight.use('shield');
  let seconds = 0;
  let smashed = 0;
  const wall = (): Obstacle => ({
    at: flight.at + 4, path: { x: 0, y: 8 }, flyers: [], pickups: [], strikes: 0, goblins: [],
    bars: [{ look: 'log', ax: -12, ay: flight.y, bx: 12, by: flight.y, r: 1 }],
  });
  while (flight.shield > 0) {
    // None in the last moment: a wall just when the shield ends may hurt him.
    if (flight.obstacles.length === 0 && seconds < 7.8) flight.obstacles.push(wall());
    flight.step(1 / 60, STILL);
    smashed += flight.news().filter(({ kind }) => kind === 'smash').length;
    seconds += 1 / 60;
  }
  assert.ok(Math.abs(seconds - 8) < 0.05, `${seconds} s`);
  assert.ok(smashed > 10 && flight.hearts === 1 && flight.sides.length === 2);
  // Then it is over.
  flight.clones = 0;
  flight.sides = [];
  flight.obstacles.splice(0, flight.obstacles.length, wall());
  for (let i = 0; i < 60; i++) flight.step(1 / 60, STILL);
  assert.ok(flight.crashed);
});

test('the guide explains every power once', () => {
  assert.deepEqual([...GUIDED].sort(), ['firework', ...POWERS].sort());
});
