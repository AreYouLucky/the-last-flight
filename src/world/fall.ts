import type { Hazards } from './hazards.ts';

/** Metres that something stunned has fallen, and when it is gone. */
export const fall = (stunned = 0) => 26 * stunned ** 2;
export const DEEP = 24;
/** What is stunned doesn't burn any more. */
export const NO_FIRE: Pick<Hazards, 'flame'> = { flame: () => {} };
