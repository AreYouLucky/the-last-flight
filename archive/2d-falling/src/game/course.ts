import { TUNING, WORLD } from '../config.ts';

/** One row of branches. `left` and `right` are how far each branch reaches in from its wall. */
export interface Row {
  /** World y of the row's centre. */
  y: number;
  left: number;
  right: number;
  /** An x the chick can always steer to from the previous row's `pathX`. */
  pathX: number;
}

/** Width of the open space between the two walls. */
export const PLAY_WIDTH = WORLD.width - WORLD.wallWidth * 2;

const { difficulty, steering, branches, chick, pixelsPerMetre } = TUNING;

/** A value that starts at `start` and closes in on `end` the further he has fallen. */
function ramp({ start, end }: { start: number; end: number }, fallen: number): number {
  const metres = Math.max(0, fallen) / pixelsPerMetre;
  return start + (end - start) * (metres / (metres + difficulty.halfwayMetres));
}

export const fallSpeedAt = (fallen: number) => ramp(difficulty.fallSpeed, fallen);
export const gapWidthAt = (fallen: number) => ramp(difficulty.gapWidth, fallen);

/** Distance between the row at `fallen` and the next one. */
export function rowSpacingAt(fallen: number): number {
  return fallSpeedAt(fallen) * ramp(difficulty.secondsBetweenRows, fallen);
}

/** How far the chick can move sideways, from a standstill, between two rows `spacing` apart. */
export function steeringReach(spacing: number, speed: number): number {
  // He can only cross once he is clear of one row and before he touches the next.
  const freeFall = Math.max(0, spacing - branches.thickness - chick.radius * 2);
  const seconds = freeFall / speed;
  const secondsToMaxSpeed = steering.maxSpeed / steering.acceleration;

  return seconds < secondsToMaxSpeed
    ? 0.5 * steering.acceleration * seconds ** 2
    : steering.maxSpeed * (seconds - secondsToMaxSpeed / 2);
}

/**
 * Makes the rows of a run, one after another. Each row's opening is placed
 * within steering reach of the one before, so there is always a way through.
 */
export class Course {
  private readonly startY: number;
  private readonly random: () => number;
  private nextY: number;
  private pathX: number;

  /** `startX` is measured in world pixels, like every x in a Row. */
  constructor(startX: number, startY: number, random: () => number = Math.random) {
    this.startY = startY;
    this.random = random;
    this.nextY = startY + branches.firstRowDistance;
    this.pathX = startX - WORLD.wallWidth;
  }

  /** World y of the row that `next()` will return. */
  get upcomingY(): number {
    return this.nextY;
  }

  next(): Row {
    const y = this.nextY;
    const fallen = y - this.startY;
    const speed = fallSpeedAt(fallen);
    const halfGap = gapWidthAt(fallen) / 2;
    const reach = steeringReach(rowSpacingAt(fallen), speed) * branches.reach;

    const min = Math.max(halfGap, this.pathX - reach);
    const max = Math.min(PLAY_WIDTH - halfGap, this.pathX + reach);
    this.pathX = min + this.random() * (max - min);

    let left = this.pathX - halfGap;
    let right = PLAY_WIDTH - this.pathX - halfGap;

    // A one-sided row keeps the longer branch, so it is never a free pass.
    if (this.random() >= branches.bothSidesChance) {
      if (left > right) right = 0;
      else left = 0;
    }

    this.nextY = y + rowSpacingAt(fallen);
    return { y, left, right, pathX: this.pathX + WORLD.wallWidth };
  }
}
