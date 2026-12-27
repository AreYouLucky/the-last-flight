/** How sharp the picture is and whether things cast shadows, from the best to the fastest. */
export const QUALITIES = [
  { pixels: 2, shadows: true },
  { pixels: 1.5, shadows: true },
  { pixels: 1.15, shadows: false },
  { pixels: 0.8, shadows: false },
] as const;

/** Below this many pictures a second it has to get lighter. */
const SMOOTH = 45;
/** Seconds that it watches before it decides. */
const WATCH = 2.5;
/** Longer than this wasn't drawing, but loading, or another app. */
const PAUSE = 0.25;
/** Lighter should be this much faster, or drawing isn't what holds it up: some phones never go above 30. */
const WORTH = 0.93;

/** Watches how fast the pictures come, and says when they have to get lighter. */
export class Quality {
  level: number;
  private seconds = 0;
  private frames = 0;
  private before = Infinity;
  private settled = false;

  constructor(level = 0) {
    this.level = level;
  }

  /** Takes the time since the last picture. True if the level just changed. */
  watch(seconds: number): boolean {
    if (this.settled || seconds > PAUSE || seconds <= 0) return false;
    this.seconds += seconds;
    this.frames += 1;
    if (this.seconds < WATCH) return false;
    const each = this.seconds / this.frames;
    this.seconds = this.frames = 0;
    if (each < 1 / SMOOTH) return false;
    if (each > this.before * WORTH || this.level === QUALITIES.length - 1) {
      this.settled = true;
      return false;
    }
    this.before = each;
    this.level += 1;
    return true;
  }
}

/** Where to begin: phones with few cores or little memory don't start at the best. */
export const firstLevel = ({ cores = 8, memory = 8 }: { cores?: number; memory?: number }): number => (cores <= 4 || memory <= 3 ? 1 : 0);
