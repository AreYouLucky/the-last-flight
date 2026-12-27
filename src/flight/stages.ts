import { STAGES, type Stage, TUNING } from '../config.ts';

const { difficulty } = TUNING;
/** Metres it takes for one stage to turn into the next. */
const BLEND = 200;

export function ramp({ start, end }: { start: number; end: number }, flown: number): number {
  const metres = Math.max(0, flown);
  return start + (end - start) * (metres / (metres + difficulty.halfwayMetres));
}

type Share = 'speed' | 'clearance' | 'seconds' | 'dark' | 'dread';

/** How hard the flight is at each distance. The course and the bird share it, so they always agree. */
export class Pace {
  /** The distance at which each stage began. The first one starts with the jump. */
  private readonly starts: number[];
  /** Before this distance nothing gets harder. */
  private readonly from: number;

  constructor(from = 0) {
    this.from = from;
    this.starts = [from];
  }

  /** Starts the stages that `score` has earned, from the distance `at` on. True if there is a new one. */
  reach(score: number, at: number): boolean {
    const { length } = this.starts;
    while (this.starts.length < STAGES.length && score >= STAGES[this.starts.length].from) this.starts.push(at);
    return this.starts.length > length;
  }

  /** The number of the stage at some distance: 0 is the first. */
  stageAt(flown: number): number {
    return Math.max(0, this.starts.findLastIndex((start) => start <= flown));
  }

  at(flown: number): Stage {
    return STAGES[this.stageAt(flown)];
  }

  /** One of the values of a stage, changing smoothly from the stage before it. */
  share(key: Share, flown: number): number {
    const stage = this.stageAt(flown);
    const now = STAGES[stage][key];
    const before = STAGES[Math.max(0, stage - 1)][key];
    return before + (now - before) * Math.min(1, Math.max(0, flown - this.starts[stage]) / BLEND);
  }

  speedAt(flown: number): number {
    const stage = this.stageAt(flown);
    const { faster, fastest } = STAGES[stage];
    const more = Math.min(fastest, 1 + ((flown - this.starts[stage]) / 1000) * faster);
    return ramp(difficulty.speed, flown - this.from) * this.share('speed', flown) * Math.max(1, more);
  }

  /** `blown` is the share of his steering that the wind takes: then the stage leaves him more of the normal space. */
  clearanceAt(flown: number, blown = 0): number {
    const less = (1 - this.share('clearance', flown)) * (1 - Math.min(1, blown));
    return ramp(difficulty.clearance, flown - this.from) * (1 - less);
  }

  /** Metres from one obstacle to the next. */
  spacingAt(flown: number): number {
    return this.speedAt(flown) * ramp(difficulty.secondsBetween, flown - this.from) * this.share('seconds', flown);
  }
}
