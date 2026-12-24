import type { Direction, Flight } from './flight.ts';

/** The shortest tap he makes, and how long he then waits to see where it takes him. In seconds. */
const TAP = 0.05;
const GLIDE = 0.25;

/**
 * Flies the way a careful player would, with the direction buttons only: on each
 * axis he picks the tap that leaves him closest to the gap a moment from now.
 * Used by the tests.
 */
export function autopilot(flight: Flight): Direction {
  const target = flight.obstacles.find((obstacle) => obstacle.at > flight.at - 2.5)?.path;
  if (!target) return { x: 0, y: 0 };

  const { handling, conditions } = flight;
  const response = handling.response * (1 - conditions.drag);
  const climb = handling.climbSpeed * (1 - conditions.drag);

  const choose = (from: number, speed: number, to: number, speedFor: (press: number) => number) => {
    const missBy = (press: number) => {
      let place = from;
      let now = speed;
      for (const [input, seconds] of [[press, TAP], [0, GLIDE]]) {
        const rate = input === 0 ? handling.settle : response;
        const top = speedFor(input);
        const fading = Math.exp(-rate * seconds);
        place += top * seconds + ((now - top) * (1 - fading)) / rate;
        now = top + (now - top) * fading;
      }
      return Math.abs(place - to);
    };
    return [0, 1, -1].reduce((best, press) => (missBy(press) < missBy(best) ? press : best));
  };
  return {
    x: choose(flight.x, flight.vx, target.x, (press) => press * handling.sideSpeed + conditions.push),
    y: choose(flight.y, flight.vy, target.y, (press) => (press === 0 ? -handling.sink - conditions.sink : press * climb) + conditions.lift),
  };
}
