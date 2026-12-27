import type { Power } from './pickups.ts';

/** How a course came out, by the number of each obstacle. With it and the seed, the same course can be made again. */
export interface Tape {
  /** The score it was made for: this decides which dangers come. */
  scores: number[];
  /** Its distance from the cliff. */
  marks: number[];
  /** The power that was on the way there, if any. */
  powers: Record<number, Power>;
}

export const blankTape = (): Tape => ({ scores: [], marks: [], powers: {} });

/** What kind of flight it is. In the daily flight and in the boss rush the score doesn't change what comes. */
export type Mode = 'normal' | 'daily' | 'rush';

export interface Plan {
  /** The same course every time, instead of a new one. */
  seed?: number;
  mode?: Mode;
  /** The course of an earlier flight, to fly it again. */
  tape?: Tape;
  /** Starts with the lesson, for a player's very first flight. See lesson.ts. */
  lesson?: boolean;
}
