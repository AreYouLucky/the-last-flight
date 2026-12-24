import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TUNING, WORLD } from '../src/config.ts';
import { Course, PLAY_WIDTH, fallSpeedAt, gapWidthAt } from '../src/game/course.ts';

const RUNS = 40;
const ROWS = 400;
const START_X = 270;

/** A small seeded random generator (mulberry32), so a failure can be repeated. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('every row leaves at least the promised gap', () => {
  for (let seed = 1; seed <= RUNS; seed++) {
    const course = new Course(START_X, 0, seeded(seed));
    for (let i = 0; i < ROWS; i++) {
      const row = course.next();
      const opening = PLAY_WIDTH - row.left - row.right;
      assert.ok(opening >= gapWidthAt(row.y) - 0.001, `seed ${seed}, row ${i}: opening ${opening}`);
      assert.ok(row.left > 0 || row.right > 0, `seed ${seed}, row ${i}: no branch`);
    }
  }
});

test('the fall speeds up and the gaps tighten', () => {
  const { fallSpeed, gapWidth } = TUNING.difficulty;
  for (let y = 0; y < 200_000; y += 5_000) {
    assert.ok(fallSpeedAt(y + 5_000) > fallSpeedAt(y) && fallSpeedAt(y) <= fallSpeed.end);
    assert.ok(gapWidthAt(y + 5_000) < gapWidthAt(y) && gapWidthAt(y) >= gapWidth.end);
  }
});

test('a pilot using only left, right and let-go gets through every row', () => {
  const { steering, branches, chick } = TUNING;
  const dt = 1 / 60;

  for (let seed = 1; seed <= RUNS; seed++) {
    const course = new Course(START_X, 0, seeded(seed));
    let x = START_X;
    let y = 0;
    let vx = 0;

    for (let i = 0; i < ROWS; i++) {
      const row = course.next();
      const clearY = row.y + branches.thickness / 2 + chick.radius;

      while (y < clearY) {
        // Steer at the opening, letting go early enough to glide to a stop.
        const stopX = x + (vx * Math.abs(vx)) / (2 * steering.drag);
        const off = row.pathX - stopX;
        const direction = Math.abs(off) < 12 ? 0 : Math.sign(off);

        if (direction !== 0) vx += direction * steering.acceleration * dt;
        else vx = Math.sign(vx) * Math.max(0, Math.abs(vx) - steering.drag * dt);
        vx = Math.max(-steering.maxSpeed, Math.min(steering.maxSpeed, vx));
        x += vx * dt;
        y += fallSpeedAt(y) * dt;

        const atRow = Math.abs(y - row.y) < branches.thickness / 2 + chick.radius;
        const leftEdge = WORLD.wallWidth + row.left;
        const rightEdge = WORLD.width - WORLD.wallWidth - row.right;
        const hit = atRow
          && ((row.left > 0 && x - chick.radius < leftEdge) || (row.right > 0 && x + chick.radius > rightEdge));
        assert.ok(!hit, `seed ${seed}, row ${i}: hit at x ${x.toFixed(0)}, opening ${leftEdge.toFixed(0)}-${rightEdge.toFixed(0)}`);
      }
    }
  }
});
