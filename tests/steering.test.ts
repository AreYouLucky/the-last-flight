import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIRST_KIT } from '../src/flight/equipment.ts';
import { Flight } from '../src/flight/flight.ts';
import { holdOf, lean, NORMAL, reachOf, SENSITIVITIES, Swipe, tiltDirection } from '../src/steering.ts';

const near = (value: number, wanted: number, room = 0.01) => assert.ok(Math.abs(value - wanted) <= room, `${value} is not ${wanted}`);

test('small movements do nothing, large ones steer fully', () => {
  assert.equal(lean(5, 7, 52), 0);
  assert.equal(lean(-7, 7, 52), 0);
  assert.equal(lean(52, 7, 52), 1);
  assert.equal(lean(-500, 7, 52), -1);
  near(lean(29.5, 7, 52), 0.5);
});

test('a finger steers from wherever it lands, and lets go', () => {
  const swipe = new Swipe();
  swipe.press(1, 300, 600, 0);
  assert.deepEqual(swipe.direction(10), { x: 0, y: 0 });
  swipe.move(1, 380, 520);
  assert.deepEqual(swipe.direction(400), { x: 1, y: 1 }, 'right and up');
  swipe.press(2, 40, 40, 410);
  swipe.move(2, 0, 200);
  assert.deepEqual(swipe.direction(420), { x: 1, y: 1 }, 'a second finger changes nothing');
  swipe.release(2, 430);
  swipe.release(1, 900);
  assert.deepEqual(swipe.direction(901), { x: 0, y: 0 });
});

test('turning back works at once, even after a long slide', () => {
  const swipe = new Swipe();
  swipe.press(1, 100, 100, 0);
  swipe.move(1, 380, 100);
  swipe.move(1, 380 - 2 * 52, 100);
  assert.equal(swipe.direction(500).x, -1);
});

test('a quick flick carries on a little, then stops', () => {
  const swipe = new Swipe();
  swipe.press(1, 100, 100, 0);
  swipe.move(1, 30, 100);
  swipe.release(1, 120);
  assert.equal(swipe.direction(300).x, -1);
  assert.equal(swipe.direction(400).x, 0);
});

test('tilting steers the same way however the screen is turned', () => {
  // Upright, tipped back halfway, then level.
  const upright = holdOf(45, 0, 0);
  near(upright.roll, 0);
  near(upright.pitch, 45);
  assert.ok(tiltDirection(holdOf(45, 40, 0), upright).x === 1, 'right side down goes right');
  assert.ok(tiltDirection(holdOf(45, -40, 0), upright).x === -1);
  assert.equal(tiltDirection(holdOf(65, 0, 0), upright).y, 1, 'top edge up climbs');
  assert.equal(tiltDirection(holdOf(25, 0, 0), upright).y, -1, 'top edge down dives');

  // Lying flat on a table, right side down, in each of the four ways round.
  const flat = [0, 90, 180, 270].map((turned) => holdOf(0, 0, turned));
  near(tiltDirection(holdOf(0, 25, 0), flat[0]).x, 1);
  // Turned to the left, the phone's own top edge is on the player's left. Beta raises it.
  near(tiltDirection(holdOf(25, 0, 90), flat[1]).x, 1);
  near(tiltDirection(holdOf(-25, 0, 90), flat[1]).x, -1);
  near(tiltDirection(holdOf(0, -25, 180), flat[2]).x, 1);
  // Turned to the right, that edge is on the player's right.
  near(tiltDirection(holdOf(-25, 0, 270), flat[3]).x, 1);

  // Sideways, turned to the left: what was the right edge is now on top.
  const sideways = holdOf(0, -45, 90);
  near(sideways.pitch, 45);
  near(sideways.roll, 0);
  assert.equal(tiltDirection(holdOf(0, -65, 90), sideways).y, 1, 'top edge up climbs');
});

test('nothing jumps when a phone is held straight up or past it', () => {
  const rest = holdOf(80, 0, 0);
  const before = tiltDirection(holdOf(89, 1, 0), rest);
  // Past straight up, the sensor's angles flip over.
  const after = tiltDirection(holdOf(91, 1, 0), rest);
  near(before.x, after.x, 0.05);
  near(before.y, after.y, 0.2);
});

test('steering halfway is gentler than steering fully', () => {
  const speeds = (y: number) => {
    const flight = new Flight(FIRST_KIT, () => 0.5);
    // Short enough that he doesn't reach the ceiling.
    for (let i = 0; i < 10; i += 1) flight.step(1 / 60, { x: y, y });
    return [flight.vx, flight.vy];
  };
  const steps = [-1, -0.5, -0.1, 0, 0.1, 0.5, 1].map(speeds);
  for (let i = 1; i < steps.length; i += 1) {
    assert.ok(steps[i][0] > steps[i - 1][0] && steps[i][1] > steps[i - 1][1], `step ${i}: ${steps[i]} after ${steps[i - 1]}`);
  }
});

test('a higher sensitivity needs a smaller move, but never turns him faster', () => {
  assert.equal(reachOf(NORMAL), 1);
  const rest = holdOf(45, 0, 0);
  const turns = SENSITIVITIES.map((_, sensitivity) => {
    const swipe = new Swipe();
    swipe.reach = reachOf(sensitivity);
    swipe.press(1, 200, 200, 0);
    swipe.move(1, 225, 200);
    const small = swipe.direction(300).x;
    swipe.move(1, 400, 200);
    near(swipe.direction(300).x, 1);
    assert.equal(tiltDirection(holdOf(45, 80, 0), rest, swipe.reach).x, 1);
    return [small, tiltDirection(holdOf(45, 10, 0), rest, swipe.reach).x];
  });
  for (let i = 1; i < turns.length; i += 1) {
    assert.ok(turns[i][0] > turns[i - 1][0] && turns[i][1] > turns[i - 1][1], `${SENSITIVITIES[i]}: ${turns[i]} after ${turns[i - 1]}`);
  }
  assert.ok(turns[0][0] > 0 && turns[0][1] > 0, 'the lowest still answers');
});
