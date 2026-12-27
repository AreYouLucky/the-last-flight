import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUALITIES, Quality, firstLevel } from '../src/world/quality.ts';

/** Draws for so many seconds. `speed` is how many pictures a second there are at each level. */
function run(quality: Quality, seconds: number, speed: (level: number) => number): void {
  for (let time = 0; time < seconds; ) {
    const each = 1 / speed(quality.level);
    quality.watch(each);
    time += each;
  }
}

test('a fast phone keeps the best picture', () => {
  const quality = new Quality();
  run(quality, 60, () => 58);
  assert.equal(quality.level, 0);
});

test('a slow phone gets lighter pictures until it is smooth', () => {
  const quality = new Quality();
  run(quality, 60, (level) => [22, 34, 52, 60][level]);
  assert.equal(quality.level, 2);
  const slowest = new Quality();
  run(slowest, 60, (level) => 10 + level * 5);
  assert.equal(slowest.level, QUALITIES.length - 1);
});

test('a phone that never goes above 30 does not lose its picture for nothing', () => {
  const quality = new Quality();
  run(quality, 60, () => 30);
  assert.equal(quality.level, 1);
});

test('a pause to load something does not count', () => {
  const quality = new Quality();
  for (let i = 0; i < 600; i++) quality.watch(i % 10 === 0 ? 1 : 1 / 60);
  assert.equal(quality.level, 0);
  assert.equal(firstLevel({ cores: 4 }), 1);
  assert.equal(firstLevel({}), 0);
});
