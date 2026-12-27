import { TUNING } from '../config.ts';
import type { Bar } from './course.ts';

export type Random = () => number;

export interface Point {
  x: number;
  y: number;
}

const { bounds } = TUNING;

const inside = ({ x, y }: Point) => Math.abs(x) < bounds.side + 1 && y > 1.2 && y < bounds.high + 1;

/** Spreads things around the way through, `space` from it and `apart` from each other and from those that are there already. */
export function spread(
  count: number, apart: number, x: number, y: number, space: number, random: Random, tries = 80, there: Point[] = [],
): Point[] {
  const spots = [...there];
  for (let i = 0; i < tries && spots.length < count; i++) {
    const angle = random() * Math.PI * 2;
    const away = space + random() * 5;
    const spot = { x: x + Math.cos(angle) * away, y: y + Math.sin(angle) * away };
    if (inside(spot) && spots.every((other) => Math.hypot(other.x - spot.x, other.y - spot.y) > apart)) spots.push(spot);
  }
  return spots;
}

/** Where he just was, but at least `space` from the way through. Nowhere, if that is out of reach. */
export function whereHeWas(before: Point, x: number, y: number, space: number): Point[] {
  const away = Math.hypot(before.x - x, before.y - y);
  if (away < 0.1) return [];
  const times = Math.max(space, away) / away;
  const spot = { x: x + (before.x - x) * times, y: y + (before.y - y) * times };
  return inside(spot) ? [spot] : [];
}

/** Lightning, the rays of the aliens or bursts of water or lava: straight up and down, on both sides of the way through. */
export function columns(look: 'bolt' | 'ray' | 'geyser' | 'lava' | 'steam', x: number, clearance: number, random: Random): Bar[] {
  const r = 0.7;
  const bars: Bar[] = [];
  for (const side of [-1, 1]) {
    let away = clearance + r + random() * 1.5;
    while (Math.abs(x + side * away) < bounds.side + 2) {
      bars.push({ look, ax: x + side * away, ay: -2, bx: x + side * away, by: 34, r });
      away += 4 + random() * 3;
    }
  }
  return bars;
}
