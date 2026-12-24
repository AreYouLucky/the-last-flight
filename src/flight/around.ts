import { TUNING } from '../config.ts';
import type { Bar } from './course.ts';

export type Random = () => number;

export interface Point {
  x: number;
  y: number;
}

const { bounds } = TUNING;

/** Spreads things around the way through, `space` from it and `apart` from each other. */
export function spread(count: number, apart: number, x: number, y: number, space: number, random: Random, tries = 80): Point[] {
  const spots: Point[] = [];
  for (let i = 0; i < tries && spots.length < count; i++) {
    const angle = random() * Math.PI * 2;
    const away = space + random() * 5;
    const spot = { x: x + Math.cos(angle) * away, y: y + Math.sin(angle) * away };
    const inside = Math.abs(spot.x) < bounds.side + 1 && spot.y > 1.2 && spot.y < bounds.high + 1;
    if (inside && spots.every((other) => Math.hypot(other.x - spot.x, other.y - spot.y) > apart)) spots.push(spot);
  }
  return spots;
}

/** Lightning, the rays of the aliens or bursts of water: straight up and down, on both sides of the way through. */
export function columns(look: 'bolt' | 'ray' | 'geyser', x: number, clearance: number, random: Random): Bar[] {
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
