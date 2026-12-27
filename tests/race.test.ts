import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EQUIPMENT, FIRST_KIT, improve } from '../src/flight/equipment.ts';
import { Flight } from '../src/flight/flight.ts';
import { Ghost, Recorder, linkTo, pack, planOf, raceFrom, raceIn, unpack } from '../src/race.ts';

const kit = { ...improve(improve({ ...FIRST_KIT, wings: 'swallow' }, EQUIPMENT.armor[1]), EQUIPMENT.wings[0]), armor: EQUIPMENT.armor[1].id };

/** Flies along the way through for so many seconds. `skill` below 1 leaves him behind it. */
function fly(flight: Flight, seconds: number, skill = 1) {
  const recorder = new Recorder();
  for (let i = 0; i < seconds * 30; i++) {
    flight.hearts = 9;
    const next = flight.obstacles.find(({ at }) => at > flight.at + 0.5);
    if (next) {
      flight.x += (next.path.x - flight.x) * 0.15 * skill;
      flight.y += (next.path.y - flight.y) * 0.15 * skill;
    }
    flight.step(1 / 30, { x: 0, y: 0 });
    recorder.note(flight);
  }
  return recorder;
}

const flown = new Flight(kit, undefined, { seed: 4_000_000_123 });
const recorder = fly(flown, 90);
const race = raceFrom(flown, recorder, kit, 'Ana Ñ.')!;
const packed = pack(race)!;

test('a flight fits in a link, and comes out of it as it was', () => {
  assert.match(packed, /^[A-Za-z0-9_-]+$/);
  assert.ok(packed.length < 6000, `${packed.length} letters`);
  const back = unpack(packed)!;
  for (const key of ['name', 'points', 'metres', 'seed'] as const) assert.equal(back[key], race[key]);
  assert.deepEqual(back.tape.scores, race.tape.scores.map(Math.round));
  assert.deepEqual([...back.tape.marks], [...race.tape.marks]);
  assert.deepEqual(back.tape.powers, race.tape.powers);
  assert.equal(back.track.length, race.track.length);
  back.track.forEach((spot, i) => {
    const was = race.track[i];
    assert.ok(Math.abs(spot.at - was.at) < 0.06 && Math.abs(spot.x - was.x) < 0.03 && Math.abs(spot.y - was.y) < 0.03);
    assert.equal(spot.points, was.points);
    assert.equal(spot.away, was.away);
  });
  assert.equal(back.kit.wings, kit.wings);
  assert.equal(back.kit.armor, kit.armor);
});

test('the friend flies the same course, with the same powers and portals', () => {
  const back = unpack(packed)!;
  const again = new Flight(back.kit, undefined, planOf(back));
  const first = new Flight(kit, undefined, planOf(race));
  for (const [a, b] of again.obstacles.map((obstacle, i) => [obstacle, first.obstacles[i]])) assert.deepEqual(a, b);
  fly(again, 60, 0.9);
  assert.deepEqual(again.tape.scores.slice(0, 25), back.tape.scores.slice(0, 25));
  const early = (powers: object) => Object.entries(powers).filter(([made]) => Number(made) < 25);
  assert.deepEqual(early(again.tape.powers), early(back.tape.powers));
  assert.ok(early(back.tape.powers).length > 0);
});

test('the ghost is where they were, also when a fight took one of them longer', () => {
  const ghost = new Ghost(race);
  const { marks } = race.tape;
  assert.equal(ghost.spotAt(0)!.at.toFixed(1), race.track[0].at.toFixed(1));
  assert.equal(ghost.spotAt(1e6), null);
  assert.equal(ghost.pointsAt(1e6), race.points);
  // The same course: the same place.
  for (const at of [-5, 10, 200, 555]) assert.ok(Math.abs(ghost.placeOn(marks, at) - at) < 0.01);
  // From the tenth obstacle on, everything is 40 metres further for the friend.
  const later = marks.map((mark, i) => (i >= 10 ? mark + 40 : mark));
  assert.ok(Math.abs(ghost.placeOn(later, marks[10]) - marks[10] - 40) < 0.01);
  assert.ok(Math.abs(ghost.placeOn(later, marks[5]) - marks[5]) < 0.01);
  const between = (marks[9] + marks[10]) / 2;
  assert.ok(Math.abs(ghost.placeOn(later, between) - between - 20) < 0.01);
  // Attacks that never came don't matter.
  const holes = marks.map((mark, i) => (i === 7 ? undefined : mark));
  assert.ok(Math.abs(ghost.placeOn(holes, marks[8]) - marks[8]) < 0.01);
});

test('a link from before the spring boots were gone still opens', () => {
  const old = structuredClone(race);
  Object.assign(old.tape.powers, { 3: 'boots' });
  const back = unpack(pack(old)!)!;
  assert.equal(back.tape.powers[3], 'hook');
  assert.equal(back.points, race.points);
});

test('broken and made-up links are refused', () => {
  for (const wrong of ['', 'abc', '!!!!', packed.slice(0, 200), packed.slice(0, -4), 'A'.repeat(500), `B${packed.slice(1)}`, 'x'.repeat(70_000)]) assert.equal(unpack(wrong), null);
  assert.equal(unpack(pack({ ...race, name: '<b>x</b>' })!), null);
  // Letters changed at random never make it crash.
  for (let i = 0; i < 300; i++) {
    const at = (i * 37) % packed.length;
    const back = unpack(packed.slice(0, at) + 'Qz9_-'[i % 5] + packed.slice(at + 1));
    if (back) assert.ok(back.track.length >= 2 && back.points > 0);
  }
});

test('links are found in the address, and nothing else is', () => {
  const base = 'https://example.test/';
  assert.deepEqual(raceIn(linkTo(base, { id: 'a1b2c3d4e5', packed })), { id: 'a1b2c3d4e5' });
  assert.deepEqual(raceIn(linkTo(base, { packed })), { packed });
  for (const url of [base, `${base}?race=`, `${base}?race=../x`, `${base}?fbclid=abc`, `${base}#race=no spaces`]) assert.equal(raceIn(url), null);
});

test('a flight that ended at once is no race', () => {
  const short = new Flight(kit);
  assert.equal(raceFrom(short, fly(short, 2), kit, 'Ana'), null);
});
