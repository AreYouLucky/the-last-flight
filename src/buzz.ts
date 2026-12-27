/** What the phone lets him feel, the weakest first: milliseconds on, off, on and so on. */
const FEELS = {
  close: [14],
  bolt: [30, 30, 70],
  boss: [50, 60, 50, 60, 130],
  hurt: [90],
  crash: [130, 50, 220],
} as const;
export type Feel = keyof typeof FEELS;
const STRENGTHS = Object.keys(FEELS) as Feel[];

/** Short buzzes, on phones that can. A weaker one never cuts off a stronger one. */
export class Buzz {
  private readonly shake: ((pattern: number | number[]) => void) | null;
  private wanted: boolean;
  private last: { feel: Feel; until: number } | null = null;

  /** `shake` makes the phone vibrate, or is null if it can't. */
  constructor(on: boolean, shake: ((pattern: number | number[]) => void) | null) {
    this.wanted = on;
    this.shake = shake;
  }

  get works(): boolean {
    return this.shake !== null;
  }

  get on(): boolean {
    return this.wanted;
  }

  set on(on: boolean) {
    this.wanted = on;
    if (!on) this.stop();
  }

  /** `now` is the time in milliseconds. */
  play(feel: Feel, now = performance.now()): void {
    if (!this.wanted || !this.shake) return;
    if (this.last && now < this.last.until && STRENGTHS.indexOf(feel) < STRENGTHS.indexOf(this.last.feel)) return;
    const pattern = FEELS[feel];
    this.last = { feel, until: now + pattern.reduce((sum: number, part) => sum + part, 0) };
    this.shake([...pattern]);
  }

  stop(): void {
    this.last = null;
    this.shake?.(0);
  }
}
