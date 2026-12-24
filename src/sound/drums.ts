import { hertz, tone, wash } from './synth.ts';

/** The drums repeat after this many beats. */
export const DRUM_BEATS = 8;

type Hit = (context: BaseAudioContext, out: AudioNode, at: number, loud: number) => void;

/** A big war drum. */
const boom: Hit = (context, out, at, loud) => {
  tone(context, out, { at, length: 0.42, from: 135, to: 46, volume: 0.85 * loud, attack: 0.002 });
  tone(context, out, { at, length: 0.12, from: 260, to: 90, wave: 'triangle', volume: 0.3 * loud, attack: 0.001 });
  wash(context, out, { at, length: 0.09, filter: 'lowpass', from: 1800, volume: 0.35 * loud, attack: 0.001 });
};
/** A smaller one, tuned by `note`. */
const tom = (note: number): Hit => (context, out, at, loud) => {
  tone(context, out, { at, length: 0.24, from: hertz(note) * 1.5, to: hertz(note), volume: 0.5 * loud, attack: 0.002 });
  wash(context, out, { at, length: 0.05, filter: 'bandpass', from: 1200, volume: 0.3 * loud, attack: 0.001 });
};
const clap: Hit = (context, out, at, loud) => {
  for (const late of [0, 0.012, 0.025]) wash(context, out, { at: at + late, length: 0.13, filter: 'bandpass', from: 1700, sharp: 1.1, volume: 0.42 * loud, attack: 0.001 });
};
const shaker: Hit = (context, out, at, loud) => {
  wash(context, out, { at, length: 0.045, filter: 'highpass', from: 6500, volume: 0.17 * loud, attack: 0.004 });
};
const crash: Hit = (context, out, at, loud) => {
  wash(context, out, { at, length: 1.5, filter: 'highpass', from: 3800, volume: 0.2 * loud, attack: 0.002 });
};

const [LOW, MIDDLE, HIGH] = [tom(43), tom(48), tom(53)];

/**
 * One line for each drum, one sign for each quarter of a beat: `X` loud, `x` softer.
 * The flight pattern sounds the same every two beats, so it fits however a track is counted.
 */
const PATTERNS: Record<'flight' | 'fight', [Hit, string][]> = {
  flight: [
    [boom, 'X.....x.X.....x.X.....x.X.....x.'],
    [clap, '....X.......X.......X.......X...'],
    [shaker, 'x.X.x.X.x.X.x.X.x.X.x.X.x.X.x.X.'],
    [MIDDLE, '..........................x.x...'],
    [LOW, '..............................xx'],
  ],
  fight: [
    [boom, 'X...X.....X.....X...X.....X.X.X.'],
    [clap, '....X.......X.......X.......X...'],
    [shaker, 'xxXxxxXxxxXxxxXxxxXxxxXxxxXxxxXx'],
    [LOW, '..x...xx..x...x...x...xx........'],
    [MIDDLE, '......x......xx.......x.xx......'],
    [HIGH, '........................xxxxx...'],
    [crash, 'X...............................'],
  ],
};

/** Plays the pattern into a loop that fits the beat of a track exactly. `beat` is in seconds. */
export async function drumLoop(kind: keyof typeof PATTERNS, beat: number, rate: number): Promise<AudioBuffer> {
  const length = Math.round(DRUM_BEATS * beat * rate);
  // Twice over, so the second time has the end of the first ringing on in it.
  const context = new OfflineAudioContext(1, length * 2, rate);
  for (const [hit, line] of PATTERNS[kind]) {
    [...line, ...line].forEach((sign, i) => {
      if (sign !== '.') hit(context, context.destination, (i * beat) / 4, sign === 'X' ? 1 : 0.6);
    });
  }
  const both = await context.startRendering();
  const loop = new AudioBuffer({ length, sampleRate: rate });
  loop.copyToChannel(both.getChannelData(0).subarray(length), 0);
  return loop;
}
