import type { Part } from './looks.ts';

/** Coins for each day in a row. On the seventh there is the prize, or `AGAIN` if he has it already. */
export const GIFTS = [50, 75, 100, 150, 200, 300] as const;
export const AGAIN = 500;
export const WEEK = GIFTS.length + 1;
export const PRIZE: { part: Part; id: string } = { part: 'feathers', id: 'sarimanok' };

const DAY = 24 * 3600_000;
const numberOf = (day: string) => Date.parse(`${day}T00:00:00Z`) / DAY;

/** A gift for every day he comes back. After a week it starts again, and so it does after a day without him. */
export class Visits {
  /** The day of the last gift, such as 2026-12-25, and which one in a row it was: 1 to 7. */
  private day = '';
  private streak = 0;

  /** Takes anything, such as an old or damaged save. */
  constructor(saved: unknown = null) {
    const { day, streak } = (typeof saved === 'object' && saved !== null ? saved : {}) as Record<string, unknown>;
    if (typeof day !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(day) || !Number.isFinite(numberOf(day))) return;
    if (!Number.isInteger(streak) || (streak as number) < 1 || (streak as number) > WEEK) return;
    this.day = day;
    this.streak = streak as number;
  }

  get state() {
    return { day: this.day, streak: this.streak };
  }

  /** Which gift waits for him today, from 1 to 7, or null if he already had it. */
  due(today: string): number | null {
    const since = this.streak === 0 ? Infinity : numberOf(today) - numberOf(this.day);
    // A day back is a clock that was set back. Further back, it was wrong before: he shouldn't have to wait for it.
    if (since === 0 || since === -1) return null;
    return since === 1 ? (this.streak % WEEK) + 1 : 1;
  }

  /** How many days in a row he has now. */
  inARow(today: string): number {
    const due = this.due(today);
    return due === null ? this.streak : due - 1;
  }

  /** Takes the gift of today. Which one it is, or null if there is none. */
  take(today: string): number | null {
    const due = this.due(today);
    if (due !== null) {
      this.day = today;
      this.streak = due;
    }
    return due;
  }
}
