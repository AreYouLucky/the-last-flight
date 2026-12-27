import type { Handling } from './equipment.ts';
import { shareOf } from './places.ts';

export type Sky = 'clear' | 'wind' | 'rain' | 'fog' | 'storm' | 'snow' | 'sand';

/** The weather at one moment. Everything but `sky` blends smoothly from one sky to the next. */
export interface Conditions {
  sky: Sky;
  /** Sideways push of the wind, in metres per second. Positive pushes right. */
  push: number;
  /** Up and down draughts, in metres per second. Positive lifts him. */
  lift: number;
  /** Share of his climbing and answering speed that is lost. */
  drag: number;
  /** Extra sinking, in metres per second. */
  sink: number;
  /** How far he can see: 1 is a clear day. */
  sight: number;
  /** For drawing: falling rain and snow, flying sand, dark clouds and white mist, each from 0 to 1. */
  rain: number;
  snow: number;
  sand: number;
  gloom: number;
  mist: number;
  /** The night of the later stages, and how red it is, from 0 to 1. The weather itself never sets them. */
  night: number;
  dread: number;
}

type Strength = Omit<Conditions, 'sky' | 'night' | 'dread'>;

/** Tweak the weather here. `push` and `lift` are the strongest gusts. */
const SKIES: Record<Sky, Strength> = {
  clear: { push: 0, lift: 0, drag: 0, sink: 0, sight: 1, rain: 0, snow: 0, sand: 0, gloom: 0, mist: 0 },
  wind: { push: 6.5, lift: 2.5, drag: 0, sink: 0, sight: 1, rain: 0, snow: 0, sand: 0, gloom: 0.12, mist: 0 },
  rain: { push: 2.5, lift: 1, drag: 0.15, sink: 1.8, sight: 0.68, rain: 0.6, snow: 0, sand: 0, gloom: 0.6, mist: 0.1 },
  fog: { push: 1, lift: 0, drag: 0, sink: 0, sight: 0.38, rain: 0, snow: 0, sand: 0, gloom: 0.25, mist: 1 },
  storm: { push: 6.5, lift: 3.5, drag: 0.18, sink: 1.8, sight: 0.55, rain: 1, snow: 0, sand: 0, gloom: 1, mist: 0 },
  snow: { push: 3.5, lift: 1.5, drag: 0.22, sink: 1, sight: 0.58, rain: 0, snow: 1, sand: 0, gloom: 0.3, mist: 0.7 },
  sand: { push: 6, lift: 1.5, drag: 0.1, sink: 0.5, sight: 0.5, rain: 0, snow: 0, sand: 1, gloom: 0.25, mist: 0 },
};

const STRENGTHS = Object.keys(SKIES.clear) as (keyof Strength)[];
const CHANGING = (Object.keys(SKIES) as Sky[]).filter((sky) => sky !== 'clear');

/** The first stretch is always clear, so a new player learns to steer in peace. */
const FIRST_CHANGE = 170;
const SHORTEST = 120;
const LONGEST = 240;
/** Metres it takes for one sky to turn into the next. */
const BLEND = 45;

/** How far he can see in the cave. */
const CAVE_SIGHT = 0.8;

/** How far he can see at night. */
const NIGHT_SIGHT = 0.6;

/** The same weather in the dark. A lamp helps. `lit` is how brightly a lantern shines, from 0 to 1. */
export function darken(now: Conditions, dark: number, dread: number, { murk }: Handling, lit = 0): Conditions {
  const night = dark * (1 - 0.85 * lit);
  const sight = Math.min(now.sight, 1 - (1 - NIGHT_SIGHT) * murk * night);
  return { ...now, night, dread, sight: Math.max(sight, 0.9 * lit) };
}

/** Dangerous enough to make coins worth more. */
export const isWild = (sky: Sky): boolean => sky === 'storm' || sky === 'sand' || sky === 'snow';

/** The worst the weather does to his steering on some stretch, whichever way it blows. */
export type Trouble = Pick<Conditions, 'push' | 'lift' | 'drag'>;
export const CALM: Trouble = { push: 0, lift: 0, drag: 0 };

interface Stretch {
  from: number;
  sky: Sky;
  side: number;
}

/** The weather along one flight. It depends only on the distance flown. */
export class Weather {
  private readonly random: () => number;
  private readonly stretches: Stretch[] = [{ from: 0, sky: 'clear', side: 1 }];
  private end: number;

  /** It stays clear until `calm`, and a little longer. */
  constructor(random: () => number = Math.random, calm = 0) {
    this.random = random;
    this.end = calm + FIRST_CHANGE;
  }

  at(flown: number, handling: Handling): Conditions {
    const now = this.read(flown, handling);
    while (this.stretches.length > 2 && this.stretches[1].from + BLEND < flown) this.stretches.shift();
    return now;
  }

  /** The worst he will meet between two distances, both still ahead of him. */
  worst(from: number, to: number, handling: Handling): Trouble {
    const worst = { ...CALM };
    for (let flown = from; flown <= to; flown += 5) {
      const { push, lift, drag } = this.read(flown, handling);
      worst.push = Math.max(worst.push, Math.abs(push));
      worst.lift = Math.max(worst.lift, Math.abs(lift));
      worst.drag = Math.max(worst.drag, drag);
    }
    return worst;
  }

  private read(flown: number, handling: Handling): Conditions {
    while (this.end <= flown) this.addStretch();
    const index = this.stretches.findLastIndex((stretch) => stretch.from <= Math.max(0, flown));
    const now = this.stretches[index];
    const before = this.stretches[index - 1] ?? now;
    const share = Math.min(1, Math.max(0, flown - now.from) / BLEND);

    // There is no weather in the cave, only darkness.
    const outside = 1 - shareOf('cave', flown);
    const result = { sky: outside < 0.5 ? 'clear' : now.sky, night: 0, dread: 0 } as Conditions;
    for (const key of STRENGTHS) {
      const old = SKIES[before.sky][key] * (key === 'push' ? before.side : 1);
      const next = SKIES[now.sky][key] * (key === 'push' ? now.side : 1);
      const calm = key === 'sight' ? CAVE_SIGHT : 0;
      result[key] = calm + (old + (next - old) * share - calm) * outside;
    }
    // Gusts swell, drop and even turn round. His equipment softens or worsens it all.
    result.push *= (0.3 + 0.7 * Math.sin(flown * 0.05)) * handling.wind;
    result.lift *= Math.sin(flown * 0.083 + 1) * handling.wind;
    result.drag *= handling.wet;
    result.sink *= handling.wet;
    result.sight = 1 - (1 - result.sight) * handling.murk;
    return result;
  }

  private addStretch(): void {
    const { random } = this;
    const last = this.stretches[this.stretches.length - 1].sky;
    // A clear spell between most kinds of bad weather.
    const choices = CHANGING.filter((sky) => sky !== last);
    const sky = last !== 'clear' && random() < 0.22 ? 'clear' : choices[Math.floor(random() * choices.length)];
    this.stretches.push({ from: this.end, sky, side: random() < 0.5 ? -1 : 1 });
    this.end += SHORTEST + random() * (LONGEST - SHORTEST);
  }
}
