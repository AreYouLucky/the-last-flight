import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIRST_KIT, type Kit } from '../src/flight/equipment.ts';
import { Flight } from '../src/flight/flight.ts';
import { Follow, holdOf, lean, leanInto, NORMAL, reachOf, SENSITIVITIES, Steady, Swipe, tiltDirection } from '../src/steering.ts';
import { everyKit, seeded } from './pilot.ts';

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

/** Pixels to lead him one metre at normal sensitivity. */
const METRE = 18;

/** Clear air, with nothing to hit or collect. */
function openAir(kit: Kit = FIRST_KIT): Flight {
  const flight = new Flight(kit, () => 0.5);
  Object.assign(flight, { at: 0, x: 0, y: 8, vx: 0, vy: 0, lookAhead: () => {} });
  flight.obstacles.length = 0;
  flight.pickups.length = 0;
  return flight;
}

/** Flies on for some seconds, and returns the furthest he got to the right and up. */
function fly(flight: Flight, follow: Follow, seconds: number, fps = 60): { x: number; y: number } {
  const far = { x: flight.x, y: flight.y };
  for (let i = 0; i < seconds * fps; i += 1) {
    flight.step(1 / fps, follow.steer(flight));
    far.x = Math.max(far.x, flight.x);
    far.y = Math.max(far.y, flight.y);
  }
  return far;
}

test('he goes as far as the finger leads him, stops there and stays, whatever he wears', () => {
  for (const kit of everyKit) {
    for (const fps of [30, 60]) {
      const flight = openAir(kit);
      const follow = new Follow();
      follow.press(1, 100, 500);
      follow.move(1, 100 + 3 * METRE, 500 - 3 * METRE);
      const far = fly(flight, follow, 0.9, fps);
      follow.release(1);
      const name = `${Object.values(kit).join(' ')} at ${fps} frames`;
      assert.ok(Math.abs(flight.x - 3) < 0.25 && Math.abs(flight.y - 11) < 0.25, `${name}: at ${flight.x}, ${flight.y}`);
      assert.ok(far.x < 3.2 && far.y < 11.2, `${name}: went as far as ${far.x}, ${far.y}`);
      fly(flight, follow, 2, fps);
      near(flight.x, 3, 0.05);
      near(flight.y, 11, 0.05);
    }
  }
});

test('without a finger he glides level from where he is', () => {
  const flight = openAir();
  flight.vx = 6;
  fly(flight, new Follow(), 3);
  near(flight.x, 6 / flight.handling.settle, 0.3);
  near(flight.y, 8, 0.05);
});

test('lifting the finger and sliding again leads him further, and a second finger changes nothing', () => {
  const flight = openAir();
  const follow = new Follow();
  for (const id of [1, 2]) {
    follow.press(id, 200, 500);
    follow.press(9, 10, 10);
    follow.move(9, 300, 300);
    follow.release(9);
    follow.move(id, 200 - 2 * METRE, 500);
    follow.release(id);
    fly(flight, follow, 0.2);
  }
  fly(flight, follow, 1.5);
  near(flight.x, -4, 0.05);
});

test('turning back works at once at the edge, however far the finger went', () => {
  const flight = openAir();
  const follow = new Follow();
  follow.press(1, 0, 500);
  follow.move(1, 60 * METRE, 500);
  fly(flight, follow, 2);
  follow.move(1, 58 * METRE, 500);
  fly(flight, follow, 1);
  near(flight.x, 8, 0.1);
});

test('he is not led back after the wind threw him', () => {
  const flight = openAir();
  const follow = new Follow();
  fly(flight, follow, 0.5);
  flight.vx = 20;
  follow.level();
  fly(flight, follow, 2);
  near(flight.x, 20 / flight.handling.settle, 1);
});

test('strong wind still blows him off his place', () => {
  const flight = openAir();
  const steady = { ...flight.conditions, push: 6.5 };
  Object.defineProperty(flight, 'conditions', { get: () => steady, set: () => {} });
  fly(flight, new Follow(), 3);
  assert.ok(flight.x > 1 && flight.x < 2.5, `blown to ${flight.x}`);
});

test('leading him is never faster than the buttons', () => {
  const led = openAir();
  const pressed = openAir();
  const follow = new Follow();
  follow.press(1, 0, 0);
  follow.move(1, 60 * METRE, -60 * METRE);
  for (let i = 0; i < 40; i += 1) {
    led.step(1 / 60, follow.steer(led));
    pressed.step(1 / 60, { x: 1, y: 1 });
    assert.ok(led.x <= pressed.x + 1e-9 && led.y <= pressed.y + 1e-9);
  }
});

test('a more sensitive finger leads him further', () => {
  const places = SENSITIVITIES.map((_, sensitivity) => {
    const flight = openAir();
    const follow = new Follow();
    follow.reach = reachOf(sensitivity);
    follow.press(1, 0, 0);
    follow.move(1, 3 * METRE, 0);
    fly(flight, follow, 2);
    return flight.x;
  });
  near(places[NORMAL], 3, 0.05);
  for (let i = 1; i < places.length; i += 1) assert.ok(places[i] > places[i - 1] + 0.3, String(places));
});

test('a thumb with slow reactions gets through the course', () => {
  const flown = Array.from({ length: 21 }, (_, seed) => {
    const flight = new Flight(FIRST_KIT, seeded(seed + 1));
    const follow = new Follow();
    follow.press(1, 0, 0);
    const finger = { x: 0, y: 0 };
    let goal = { x: 0, y: 0 };
    let next: object | undefined;
    /** What was on the screen in the last 0.3 seconds: nobody reacts at once. */
    const seen: { gap: object | undefined; x: number; y: number }[] = [];
    while (flight.at < 3000 && !flight.crashed) {
      const gap = flight.obstacles.find(({ at }) => at > flight.at);
      const path = gap?.path ?? { x: 0, y: 8 };
      seen.push({ gap, x: path.x - flight.x, y: flight.y - path.y });
      const now = seen.length > 18 ? seen.shift() : undefined;
      // One slide for each gap, no faster than 400 pixels a second.
      if (now && now.gap !== next) {
        next = now.gap;
        goal = { x: finger.x + now.x * METRE, y: finger.y + now.y * METRE };
      }
      const away = Math.hypot(goal.x - finger.x, goal.y - finger.y);
      const share = Math.min(1, 400 / 60 / Math.max(away, 0.001));
      finger.x += (goal.x - finger.x) * share;
      finger.y += (goal.y - finger.y) * share;
      follow.move(1, finger.x, finger.y);
      flight.step(1 / 60, follow.steer(flight));
      if (flight.news().some(({ kind }) => kind === 'gush' || kind === 'swap')) follow.level();
    }
    return flight.at;
  }).sort((one, other) => one - other);
  assert.ok(flown[10] > 1000, `${flown[10]} m halfway down the list`);
});

/** A hand never holds still: this many degrees off, `t` seconds in. */
const trembling = (t: number, late = 0) => 0.6 * Math.sin(2 * Math.PI * 9 * t + late) + 0.3 * Math.sin(2 * Math.PI * 6.3 * t + late);

test('a trembling hand is steadied, but a quick lean gets through at once', () => {
  const steady = new Steady();
  const held = Array.from({ length: 360 }, (_, i) => steady.next(5 + trembling(i / 60), 1 / 60)).slice(120);
  assert.ok(Math.max(...held) - Math.min(...held) < 0.5, 'of the 1.8 degrees it trembles');
  near((Math.max(...held) + Math.min(...held)) / 2, 5, 0.1);

  const quick = new Steady();
  quick.next(0, 1);
  // 12 degrees in 0.15 seconds.
  let late = 0;
  for (let i = 1; i <= 30; i += 1) if (quick.next(12 * Math.min(1, i / 9), 1 / 60) < 9 && i >= 7) late += 1;
  assert.ok(late <= 3, `${late} pictures late`);
});

test('steadying goes the short way round, and starts afresh after a pause', () => {
  const steady = new Steady();
  steady.next(179, 1);
  for (let i = 0; i < 60; i += 1) assert.ok(Math.abs(steady.next(-179, 1 / 60)) > 178.9);
  assert.equal(steady.next(20, 2), 20);
  assert.equal(steady.next(25, 0), 20, 'two readings at the same moment');
});

test('levelling the phone stops him soon and holds his height, whatever he wears', () => {
  for (const kit of everyKit) {
    const flight = openAir(kit);
    for (let i = 0; i < 24; i += 1) flight.step(1 / 60, leanInto({ x: 1, y: 0 }, flight));
    const { x } = flight;
    near(flight.y, 8, 0.05);
    for (let i = 0; i < 90; i += 1) flight.step(1 / 60, leanInto({ x: 0, y: 0 }, flight));
    const name = Object.values(kit).join(' ');
    assert.ok(flight.x - x > 0 && flight.x - x < 1.5, `${name}: slid on ${flight.x - x} m`);
    near(flight.vx, 0, 0.05);
    near(flight.y, 8, 0.05);
  }
});

test('tilting is never faster than the buttons', () => {
  const tilted = openAir();
  const pressed = openAir();
  for (let i = 0; i < 40; i += 1) {
    tilted.step(1 / 60, leanInto({ x: 1, y: 1 }, tilted));
    pressed.step(1 / 60, { x: 1, y: 1 });
    assert.ok(tilted.x <= pressed.x + 1e-9 && tilted.y <= pressed.y + 1e-9);
  }
});

test('braking leaves some of the wind, and all of a gush', () => {
  const blown = openAir();
  const windy = { ...blown.conditions, push: 5 };
  Object.defineProperty(blown, 'conditions', { get: () => windy, set: () => {} });
  for (let i = 0; i < 90; i += 1) blown.step(1 / 60, leanInto({ x: 0, y: 0 }, blown));
  near(blown.vx, 2, 0.1);

  const thrown = openAir();
  Object.assign(thrown, { vx: 20, gush: 0.8 });
  for (let i = 0; i < 120; i += 1) thrown.step(1 / 60, leanInto({ x: 0, y: 0 }, thrown));
  near(thrown.x, 20 / thrown.handling.settle, 0.4);
});

test('a trembling hand with slow reactions gets through the course by tilting', () => {
  const rest = { roll: 0, pitch: 45 };
  const flown = Array.from({ length: 21 }, (_, seed) => {
    const flight = new Flight(FIRST_KIT, seeded(seed + 1));
    const hand = { x: 0, y: 0 };
    const [roll, pitch] = [new Steady(), new Steady()];
    /** Where he was heading in the last 0.3 seconds. */
    const seen: { x: number; y: number }[] = [];
    while (flight.at < 3000 && !flight.crashed) {
      const gap = flight.obstacles.find(({ at }) => at > flight.at)?.path ?? { x: 0, y: 8 };
      seen.push({ x: gap.x - flight.x - flight.vx * 0.15, y: gap.y - flight.y - flight.vy * 0.15 });
      if (seen.length > 18) {
        const { x, y } = seen.shift()!;
        // Leans more the further away the gap is, no faster than 60 degrees a second.
        const towards = (now: number, wanted: number, most: number) => (
          now + Math.max(-1, Math.min(1, Math.max(-most, Math.min(most, wanted)) - now)));
        hand.x = towards(hand.x, x * 4, 20);
        hand.y = towards(hand.y, y * 4, 15);
      }
      const t = flight.time;
      const hold = {
        roll: roll.next(rest.roll + hand.x + trembling(t), 1 / 60),
        pitch: pitch.next(rest.pitch - hand.y + trembling(t, 2), 1 / 60),
      };
      flight.step(1 / 60, leanInto(tiltDirection(hold, rest), flight));
    }
    return flight.at;
  }).sort((one, other) => one - other);
  assert.ok(flown[10] > 1000, `${flown[10]} m halfway down the list: ${flown.map(Math.round)}`);
});
