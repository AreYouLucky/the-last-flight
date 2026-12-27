import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Buzz } from '../src/buzz.ts';
import { Wardrobe, wareIn } from '../src/flight/looks.ts';
import { GIFTS, PRIZE, Visits, WEEK } from '../src/flight/visits.ts';

const day = (number: number) => new Date(Date.UTC(2026, 11, 24 + number)).toISOString().slice(0, 10);

test('seven days in a row bring seven gifts, one a day, also over New Year', () => {
  const visits = new Visits();
  for (let i = 0; i < 16; i++) {
    assert.equal(visits.take(day(i)), (i % WEEK) + 1);
    assert.equal(visits.take(day(i)), null);
    assert.equal(visits.due(day(i)), null);
    assert.equal(visits.inARow(day(i)), (i % WEEK) + 1);
  }
  assert.deepEqual([...GIFTS], [...GIFTS].sort((a, b) => a - b));
});

test('a day without him starts again, and a clock set back brings nothing twice', () => {
  const visits = new Visits();
  visits.take(day(0));
  visits.take(day(1));
  assert.equal(visits.inARow(day(2)), 2);
  assert.equal(visits.inARow(day(3)), 0);
  assert.equal(visits.due(day(0)), null);
  assert.equal(visits.take(day(3)), 1);
  // A clock that was a year ahead for a while doesn't keep his gifts from him for a year.
  const ahead = new Visits({ day: '2028-01-01', streak: 3 });
  assert.equal(ahead.take(day(0)), 1);
});

test('gifts survive saving, and damaged saves start again', () => {
  const visits = new Visits();
  visits.take(day(0));
  visits.take(day(1));
  assert.equal(new Visits(JSON.parse(JSON.stringify(visits.state))).due(day(2)), 3);
  for (const saved of [null, 5, 'x', [], {}, { day: 'yesterday', streak: 2 }, { day: '2026-13-45', streak: 2 }, { day: day(0), streak: 99 }, { day: day(0), streak: 1.5 }]) {
    assert.equal(new Visits(saved).due(day(1)), 1, JSON.stringify(saved));
  }
});

test('the prize can only be earned, and then it is his', () => {
  const { part, id } = PRIZE;
  assert.equal(wareIn(part, id).id, id);
  const wardrobe = new Wardrobe();
  wardrobe.coins = 1_000_000;
  assert.equal(wardrobe.has(part, id), false);
  assert.equal(wardrobe.buy(part, id), false);
  wardrobe.wear(part, id);
  assert.notEqual(wardrobe.looks[part], id);
  wardrobe.give(part, id);
  wardrobe.wear(part, id);
  assert.equal(wardrobe.coins, 1_000_000);
  assert.equal(new Wardrobe(JSON.parse(JSON.stringify(wardrobe.state))).looks[part], id);
});

test('the phone buzzes for what matters most, and not at all when it is off', () => {
  const felt: (number | number[])[] = [];
  const buzz = new Buzz(true, (pattern) => felt.push(pattern));
  buzz.play('crash', 1000);
  buzz.play('close', 1010);
  assert.equal(felt.length, 1);
  buzz.play('close', 3000);
  buzz.play('hurt', 3005);
  assert.equal(felt.length, 3);
  buzz.on = false;
  assert.equal(felt.at(-1), 0);
  buzz.play('crash', 9000);
  assert.equal(felt.length, 4);
  // A phone that can't.
  const none = new Buzz(true, null);
  none.play('crash', 0);
  none.stop();
  assert.equal(none.works, false);
});
