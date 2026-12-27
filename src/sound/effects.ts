import { henCall } from './hen.ts';
import { call, hertz, tone, wash } from './synth.ts';

type Effect = (context: BaseAudioContext, out: AudioNode, at: number) => void;

/** Notes one after another, like a tiny fanfare. */
const run = (notes: number[], gap: number, wave: OscillatorType, volume: number): Effect => (context, out, at) => {
  notes.forEach((note, i) => {
    tone(context, out, { at: at + i * gap, length: gap * 3.2, from: hertz(note), wave, volume });
    tone(context, out, { at: at + i * gap, length: gap * 2, from: hertz(note) * 2, volume: volume * 0.4 });
  });
};

/** How a coin rings: tones that don't fit together like notes do. That is what makes it sound like metal. */
const METAL = [[1, 1], [1.006, 0.7], [1.72, 0.65], [2.33, 0.5], [3.07, 0.32], [3.91, 0.2]];

/** Metal on metal. `pitch` 1 is a coin about the size of a euro. */
export function clink(context: BaseAudioContext, out: AudioNode, at: number, pitch: number, volume: number): void {
  for (const [ratio, share] of METAL) {
    tone(context, out, { at, length: 0.62 / ratio ** 0.7, from: 2250 * pitch * ratio, volume: volume * share, attack: 0.001 });
  }
  wash(context, out, { at, length: 0.018, filter: 'highpass', from: 6500, volume: volume * 1.6, attack: 0.001 });
}

/** The sound of growing stronger: notes that race upwards, a rising sweep, and a bright chord on top. */
const powerUp = (root: number, steps = [0, 4, 7, 12, 16, 19, 24], gap = 0.05): Effect => (context, out, at) => {
  const top = at + steps.length * gap;
  steps.forEach((step, i) => {
    tone(context, out, { at: at + i * gap, length: 0.13, from: hertz(root + step), wave: 'square', volume: 0.075 });
    tone(context, out, { at: at + i * gap, length: 0.2, from: hertz(root + step), wave: 'triangle', volume: 0.2 });
  });
  tone(context, out, { at, length: top - at, from: hertz(root - 12), to: hertz(root + 12), wave: 'sawtooth', volume: 0.06, attack: 0.05 });
  wash(context, out, { at, length: top - at + 0.1, filter: 'bandpass', from: 900, to: 7000, sharp: 1.5, volume: 0.3, attack: (top - at) * 0.8 });
  for (const step of [12, 16, 19, 24]) {
    tone(context, out, { at: top, length: 0.6, from: hertz(root + step), wave: 'triangle', volume: 0.1 });
    tone(context, out, { at: top, length: 0.45, from: hertz(root + step + 12) * 1.004, volume: 0.045 });
  }
};

/** How much a lifted voice is sped up. All the way would make a real hen sound like a toy. */
const lifted = (high: number) => high ** 0.6 * (0.96 + Math.random() * 0.08);

/** A short "bok". `high` lifts the voice. Made by the game until the real hen has loaded. */
function bok(context: BaseAudioContext, out: AudioNode, at: number, high = 1, volume = 0.2): void {
  if (henCall(context, out, 'bok', { at, volume: volume * 3.4, pitch: lifted(high) })) return;
  const own = high * (0.95 + Math.random() * 0.1);
  call(context, out, { at, length: 0.095, volume: volume * 1.8, pitch: [330 * own, 430 * own, 300 * own], beak: [0.1, 0.6, 0], hoarse: 0.2 });
}

/** A startled "bgaawk!" With `falling` it gets lower and weaker. */
function squawk(context: BaseAudioContext, out: AudioNode, at: number, high = 1, volume = 0.2, falling = false): void {
  const pitch = lifted(high);
  if (henCall(context, out, 'squawk', { at, volume: volume * 2.2, pitch, to: falling ? pitch * 0.5 : undefined })) return;
  const length = falling ? 0.75 : 0.34;
  const end = falling ? 0.65 : 1;
  call(context, out, {
    at, length, volume, hoarse: 0.7,
    pitch: [520 * high, 860 * high, 830 * high, 640 * high * end, 430 * high * end], beak: [0.4, 1, 1, 0.7, 0.1],
  });
}

/** "Cock-a-doodle-doo!" */
function crow(context: BaseAudioContext, out: AudioNode, at: number, volume = 0.22): void {
  const say = (late: number, length: number, pitch: number[], beak: number[]) => (
    call(context, out, { at: at + late, length, volume, pitch, beak, hoarse: 0.4 }));
  say(0, 0.17, [430, 610, 580], [0.2, 0.8, 0.5]);
  say(0.2, 0.12, [600, 680], [0.5, 0.6]);
  say(0.34, 0.26, [690, 900, 860], [0.5, 1, 0.8]);
  say(0.62, 0.95, [820, 1010, 990, 900, 640, 400], [0.7, 1, 1, 0.9, 0.5, 0.1]);
}

const crackle = (context: BaseAudioContext, out: AudioNode, at: number, seconds: number, count: number, volume: number) => {
  for (let i = 0; i < count; i++) {
    const when = at + (i / count) * seconds + Math.random() * 0.03;
    wash(context, out, { at: when, length: 0.03 + Math.random() * 0.03, filter: 'highpass', from: 2500 + Math.random() * 3000, volume: volume * (0.4 + Math.random() * 0.6) });
  }
};

/** An obstacle rushes past his ear. */
const rush: Effect = (context, out, at) => {
  wash(context, out, { at, length: 0.3, filter: 'bandpass', from: 3000, to: 700, sharp: 1.5, volume: 0.5, attack: 0.06 });
  tone(context, out, { at: at + 0.08, length: 0.16, from: hertz(86), volume: 0.1 });
};

/** The same, with a bell that rings higher for every close call in a row. */
const chime = (steps: number): Effect => (context, out, at) => {
  rush(context, out, at);
  const note = [74, 78, 81, 86, 90][steps];
  run([note, note + 12], 0.07, 'triangle', 0.17)(context, out, at + 0.1);
};

export const EFFECTS = {
  click: (context, out, at) => {
    tone(context, out, { at, length: 0.07, from: 620, to: 880, wave: 'triangle', volume: 0.32 });
  },
  jump: (context, out, at) => {
    squawk(context, out, at, 1.15, 0.2);
    wash(context, out, { at, length: 0.7, filter: 'bandpass', from: 350, to: 1500, volume: 0.3, attack: 0.2 });
  },
  flap: (context, out, at) => {
    wash(context, out, { at, length: 0.16, filter: 'bandpass', from: 750, to: 280, volume: 0.42, attack: 0.03 });
  },
  gush: (context, out, at) => {
    wash(context, out, { at, length: 0.8, filter: 'bandpass', from: 400, to: 2600, sharp: 2, volume: 0.55, attack: 0.15 });
    run([69, 74, 81], 0.06, 'sine', 0.08)(context, out, at);
  },
  firework: (context, out, at) => {
    powerUp(67, [0, 7, 12, 19], 0.045)(context, out, at);
    crackle(context, out, at + 0.15, 0.35, 8, 0.14);
  },
  fire: (context, out, at) => {
    wash(context, out, { at, length: 1.5, filter: 'bandpass', from: 500, to: 3200, sharp: 1.2, volume: 0.42, attack: 0.05 });
    tone(context, out, { at, length: 0.5, from: 500, to: 2100, volume: 0.12 });
    tone(context, out, { at, length: 0.35, from: 170, to: 45, volume: 0.5 });
    crackle(context, out, at + 0.25, 1.3, 22, 0.22);
  },
  smash: (context, out, at) => {
    tone(context, out, { at, length: 0.28, from: 190, to: 48, wave: 'triangle', volume: 0.5 });
    wash(context, out, { at, length: 0.35, filter: 'lowpass', from: 3800, to: 300, volume: 0.6 });
    crackle(context, out, at + 0.04, 0.3, 7, 0.22);
  },
  push: (context, out, at) => {
    powerUp(60)(context, out, at);
    // Then the blast.
    tone(context, out, { at: at + 0.3, length: 0.9, from: 260, to: 36, volume: 0.6 });
    wash(context, out, { at: at + 0.3, length: 1.1, filter: 'lowpass', from: 300, to: 4200, volume: 0.36, attack: 0.1 });
  },
  clone: (context, out, at) => {
    // The same notes twice, and an answer from each clone.
    powerUp(64)(context, out, at);
    run([76, 80, 83, 88], 0.05, 'sine', 0.1)(context, out, at + 0.14);
    squawk(context, out, at + 0.5, 1.5, 0.12);
    squawk(context, out, at + 0.72, 1.75, 0.12);
  },
  rebirth: (context, out, at) => {
    powerUp(62, [0, 7, 12, 16, 19, 24, 28], 0.065)(context, out, at);
    // A flame catches.
    wash(context, out, { at: at + 0.4, length: 0.9, filter: 'bandpass', from: 400, to: 1800, volume: 0.32, attack: 0.15 });
  },
  slow: (context, out, at) => {
    // Rising notes, then the clock runs down.
    powerUp(57)(context, out, at);
    tone(context, out, { at: at + 0.35, length: 1.1, from: 520, to: 90, wave: 'triangle', volume: 0.26 });
    for (const [late, pitch] of [[0.4, 1], [0.62, 0.8], [0.92, 1], [1.3, 0.8]]) {
      wash(context, out, { at: at + late, length: 0.03, filter: 'bandpass', from: 2600 * pitch, sharp: 5, volume: 0.5, attack: 0.001 });
    }
  },
  magnet: (context, out, at) => {
    // A hum that pulls, and coins that answer.
    powerUp(58)(context, out, at);
    tone(context, out, { at: at + 0.3, length: 0.8, from: 90, to: 260, wave: 'sawtooth', volume: 0.12, attack: 0.3 });
    for (let i = 0; i < 4; i++) clink(context, out, at + 0.5 + i * 0.09, 1 + i * 0.12, 0.05);
  },
  golden: (context, out, at) => {
    powerUp(67, [0, 4, 7, 12, 16, 19, 24, 28], 0.045)(context, out, at);
    for (let i = 0; i < 6; i++) clink(context, out, at + 0.35 + i * 0.07, 1.1 + i * 0.1, 0.06);
  },
  tiny: (context, out, at) => {
    // Everything gets higher, his voice too.
    powerUp(72)(context, out, at);
    tone(context, out, { at: at + 0.25, length: 0.45, from: 300, to: 1500, wave: 'triangle', volume: 0.18 });
    bok(context, out, at + 0.62, 2.2, 0.16);
    bok(context, out, at + 0.78, 2.6, 0.14);
  },
  corn: (context, out, at) => {
    powerUp(55)(context, out, at);
    // Loaded, and ready.
    for (const late of [0.42, 0.56]) wash(context, out, { at: at + late, length: 0.07, filter: 'bandpass', from: 1500, sharp: 3, volume: 0.7, attack: 0.002 });
    squawk(context, out, at + 0.68, 1.2, 0.14);
  },
  lantern: (context, out, at) => {
    powerUp(65)(context, out, at);
    wash(context, out, { at: at + 0.35, length: 0.7, filter: 'bandpass', from: 500, to: 2400, volume: 0.26, attack: 0.2 });
    run([77, 84], 0.12, 'sine', 0.1)(context, out, at + 0.5);
  },
  // The new powers. Each one starts with a sound of its own, and they share the rising notes.
  bomb: (context, out, at) => {
    powerUp(53, [0, 3, 7, 12])(context, out, at);
    crackle(context, out, at + 0.2, 0.6, 14, 0.16);
  },
  chili: (context, out, at) => {
    powerUp(63, [0, 1, 4, 7, 12, 13])(context, out, at);
    wash(context, out, { at: at + 0.3, length: 2.4, filter: 'bandpass', from: 420, to: 900, sharp: 0.7, volume: 0.5, attack: 0.1 });
    crackle(context, out, at + 0.3, 2.3, 30, 0.16);
  },
  boomerang: (context, out, at) => {
    powerUp(66, [0, 5, 10, 15])(context, out, at);
    [0.25, 0.4, 0.55].forEach((late) => wash(context, out, { at: at + late, length: 0.16, filter: 'bandpass', from: 1600, to: 700, sharp: 3, volume: 0.4, attack: 0.05 }));
  },
  tilaok: (context, out, at) => {
    powerUp(61, [0, 4, 7, 12])(context, out, at);
    bok(context, out, at + 0.35, 1.1, 0.2);
  },
  eggshell: (context, out, at) => {
    powerUp(59, [0, 7, 12])(context, out, at);
    [0.24, 0.31, 0.36].forEach((late, i) => tone(context, out, { at: at + late, length: 0.05, from: 1700 + i * 500, wave: 'triangle', volume: 0.2, attack: 0.001 }));
  },
  decoy: (context, out, at) => {
    powerUp(56, [0, 4, 9, 12])(context, out, at);
    [0.28, 0.4].forEach((late) => tone(context, out, { at: at + late, length: 0.07, from: 720, to: 560, wave: 'square', volume: 0.12, attack: 0.001 }));
  },
  hatch: (context, out, at) => {
    powerUp(69, [0, 4, 7, 11, 14, 19], 0.07)(context, out, at);
    bok(context, out, at + 0.62, 2.5, 0.13);
  },
  boots: (context, out, at) => {
    powerUp(62, [0, 7, 14, 21])(context, out, at);
    [0.25, 0.42].forEach((late) => tone(context, out, { at: at + late, length: 0.2, from: 180, to: 620, wave: 'triangle', volume: 0.3 }));
  },
  hook: (context, out, at) => {
    powerUp(57, [0, 7, 12, 19])(context, out, at);
    clink(context, out, at + 0.25, 0.45, 0.12);
  },
  egg: (context, out, at) => {
    powerUp(71, [0, 4, 7, 12, 16], 0.06)(context, out, at);
    for (const late of [0.35, 0.5]) clink(context, out, at + late, 0.7, 0.09);
  },
  fiesta: (context, out, at) => {
    run([74, 74, 78, 81, 78, 81, 86], 0.075, 'square', 0.07)(context, out, at);
    run([62, 69, 62, 69], 0.13, 'triangle', 0.2)(context, out, at);
    crackle(context, out, at + 0.1, 0.8, 12, 0.18);
  },
  balut: (context, out, at) => {
    run([60, 66, 63, 69], 0.09, 'triangle', 0.18)(context, out, at);
    [0.02, 0.07].forEach((late) => wash(context, out, { at: at + late, length: 0.04, filter: 'bandpass', from: 2400, sharp: 2, volume: 0.5, attack: 0.001 }));
  },
  rocket: (context, out, at) => {
    powerUp(52, [0, 6, 12, 18, 24])(context, out, at);
    wash(context, out, { at: at + 0.25, length: 0.5, filter: 'bandpass', from: 700, to: 2600, volume: 0.4, attack: 0.2 });
  },
  dizzy: (context, out, at) => {
    [0, 0.18, 0.36, 0.54].forEach((late, i) => tone(context, out, { at: at + late, length: 0.24, from: 620 - i * 80, to: 420 - i * 60, wave: 'triangle', volume: 0.24 }));
    squawk(context, out, at + 0.1, 0.9, 0.16, true);
  },
  heavy: (context, out, at) => {
    tone(context, out, { at, length: 0.7, from: 170, to: 34, volume: 0.7 });
    clink(context, out, at + 0.02, 0.22, 0.2);
  },
  /** Half a second before a boss attacks. */
  warn: (context, out, at) => {
    [0, 0.11].forEach((late) => tone(context, out, { at: at + late, length: 0.09, from: 1046, wave: 'square', volume: 0.09, attack: 0.002 }));
  },
  /** One second before a power ends. */
  ending: (context, out, at) => {
    [0, 0.2, 0.4].forEach((late, i) => tone(context, out, { at: at + late, length: 0.09, from: hertz(76 - i * 2), wave: 'triangle', volume: 0.14 }));
  },
  drop: (context, out, at) => {
    tone(context, out, { at, length: 0.42, from: 1500, to: 300, volume: 0.2 });
    bok(context, out, at, 1.2, 0.16);
  },
  blast: (context, out, at) => {
    tone(context, out, { at, length: 0.9, from: 150, to: 30, volume: 0.75 });
    wash(context, out, { at, length: 1.1, filter: 'lowpass', from: 3600, to: 140, volume: 0.8 });
    crackle(context, out, at + 0.1, 0.7, 12, 0.24);
  },
  throw: (context, out, at) => {
    [0, 0.13, 0.26, 0.45, 0.68, 0.88, 1.05].forEach((late, i) => wash(context, out, { at: at + late, length: 0.14, filter: 'bandpass', from: 2300 - Math.abs(3 - i) * 300, to: 900, sharp: 3, volume: 0.24 + Math.abs(3 - i) * 0.08, attack: 0.04 }));
  },
  crow: (context, out, at) => {
    crow(context, out, at, 0.42);
    wash(context, out, { at: at + 0.6, length: 0.9, filter: 'bandpass', from: 700, to: 2400, volume: 0.3, attack: 0.1 });
  },
  lure: (context, out, at) => {
    [0, 0.12, 0.24].forEach((late, i) => tone(context, out, { at: at + late, length: 0.08, from: 700 + i * 90, to: 540, wave: 'square', volume: 0.11, attack: 0.001 }));
    bok(context, out, at + 0.4, 0.8, 0.16);
  },
  swing: (context, out, at) => {
    wash(context, out, { at, length: 0.25, filter: 'bandpass', from: 1200, to: 3800, sharp: 2, volume: 0.4, attack: 0.05 });
    clink(context, out, at + 0.2, 0.5, 0.14);
    wash(context, out, { at: at + 0.25, length: 1.2, filter: 'bandpass', from: 300, to: 1700, volume: 0.6, attack: 0.5 });
  },
  ignite: (context, out, at) => {
    wash(context, out, { at, length: 3.1, filter: 'bandpass', from: 380, to: 3600, sharp: 0.9, volume: 0.55, attack: 0.1 });
    tone(context, out, { at, length: 3.1, from: 90, to: 760, wave: 'sawtooth', volume: 0.1, attack: 0.2 });
    // It ticks faster and faster.
    for (let late = 0.5, gap = 0.4; late < 3.1; gap *= 0.86, late += gap) tone(context, out, { at: at + late, length: 0.05, from: 1300, wave: 'square', volume: 0.07, attack: 0.001 });
  },
  release: (context, out, at) => {
    wash(context, out, { at, length: 0.7, filter: 'bandpass', from: 2600, to: 400, volume: 0.6 });
    run([72, 76, 79, 84], 0.05, 'triangle', 0.16)(context, out, at);
  },
  explode: (context, out, at) => {
    tone(context, out, { at, length: 0.8, from: 190, to: 28, volume: 0.8 });
    wash(context, out, { at, length: 0.9, filter: 'lowpass', from: 6000, to: 160, volume: 0.85 });
    squawk(context, out, at + 0.12, 1.3, 0.3);
  },
  burn: (context, out, at) => {
    wash(context, out, { at, length: 0.3, filter: 'bandpass', from: 1300, to: 500, volume: 0.36 });
    crackle(context, out, at, 0.2, 4, 0.2);
  },
  bounce: (context, out, at) => {
    tone(context, out, { at, length: 0.3, from: 190, to: 760, wave: 'triangle', volume: 0.36, attack: 0.003 });
    tone(context, out, { at: at + 0.05, length: 0.2, from: 380, to: 1300, volume: 0.12 });
  },
  cracked: (context, out, at) => {
    crackle(context, out, at, 0.22, 9, 0.5);
    [0, 0.04, 0.1].forEach((late, i) => tone(context, out, { at: at + late, length: 0.07, from: 1900 - i * 350, to: 1300, wave: 'triangle', volume: 0.22, attack: 0.001 }));
    bok(context, out, at + 0.2, 1.3, 0.2);
  },
  hatched: (context, out, at) => {
    crackle(context, out, at, 0.3, 9, 0.45);
    run([64, 71, 76, 80, 83, 88], 0.08, 'triangle', 0.18)(context, out, at + 0.15);
    [0.5, 0.66, 0.8].forEach((late, i) => bok(context, out, at + late, 2.4 + i * 0.2, 0.16));
  },
  laid: (context, out, at) => {
    run([74, 78, 81, 86, 90], 0.08, 'triangle', 0.18)(context, out, at);
    for (let i = 0; i < 8; i++) clink(context, out, at + 0.3 + i * 0.06, 0.9 + i * 0.09, 0.07);
    [0, 0.2, 0.38].forEach((late, i) => bok(context, out, at + late, 1 + i * 0.1, 0.18));
  },
  spilt: (context, out, at) => {
    crackle(context, out, at, 0.12, 5, 0.4);
    run([69, 65, 60], 0.12, 'triangle', 0.16)(context, out, at + 0.1);
  },
  turned: (context, out, at) => clink(context, out, at, 1.2 + Math.random() * 0.3, 0.07),
  pop: (context, out, at) => {
    const pitch = 0.9 + Math.random() * 0.3;
    tone(context, out, { at, length: 0.07, from: 300 * pitch, to: 950 * pitch, wave: 'triangle', volume: 0.24, attack: 0.002 });
    wash(context, out, { at, length: 0.05, filter: 'highpass', from: 2400, volume: 0.22, attack: 0.001 });
  },
  /** He loses a heart, but not his wings. */
  hurt: (context, out, at) => {
    squawk(context, out, at, 1.25, 0.32);
    tone(context, out, { at, length: 0.3, from: 170, to: 48, volume: 0.6 });
    wash(context, out, { at, length: 0.35, filter: 'lowpass', from: 2600, to: 220, volume: 0.5 });
    [74, 69, 65].forEach((note, i) => tone(context, out, { at: at + 0.12 + i * 0.1, length: 0.18, from: hertz(note), wave: 'triangle', volume: 0.16 }));
  },
  crash: (context, out, at) => {
    // "Bok-bgaaaaawk!", getting weaker as he falls.
    squawk(context, out, at, 1.2, 0.34);
    squawk(context, out, at + 0.46, 1, 0.3, true);
    bok(context, out, at + 1.3, 0.7, 0.14);
    tone(context, out, { at, length: 0.35, from: 160, to: 40, volume: 0.6 });
    wash(context, out, { at, length: 0.4, filter: 'lowpass', from: 3000, to: 200, volume: 0.55 });
    // Gears and sticks falling down.
    [0.2, 0.34, 0.45, 0.62].forEach((late, i) => {
      tone(context, out, { at: at + late, length: 0.12, from: 1500 - i * 240, to: 1100 - i * 200, wave: 'square', volume: 0.035 });
      wash(context, out, { at: at + late, length: 0.05, filter: 'bandpass', from: 1400, sharp: 3, volume: 0.22 });
    });
  },
  /** Landing on his face, in the story. */
  tumble: (context, out, at) => {
    squawk(context, out, at, 1.1, 0.26);
    bok(context, out, at + 0.62, 0.85, 0.14);
    tone(context, out, { at, length: 0.22, from: 140, to: 45, volume: 0.45 });
    wash(context, out, { at, length: 0.3, filter: 'lowpass', from: 1400, to: 250, volume: 0.3 });
  },
  best: (context, out, at) => {
    run([69, 74, 78, 81, 78, 81, 86], 0.1, 'triangle', 0.15)(context, out, at);
    crow(context, out, at + 0.75);
  },
  /** He talks to himself: "bok, bok-bok". */
  cluck: (context, out, at) => {
    const rhythm = [[0], [0, 0.24], [0, 0.27, 0.5], [0, 0.22, 0.44, 0.75]][Math.floor(Math.random() * 4)];
    rhythm.forEach((late, i) => bok(context, out, at + late, 1 + i * 0.05, 0.17));
  },
  /** Pleased with himself: "bok bok bgawk!" */
  proud: (context, out, at) => {
    [0, 0.2, 0.4].forEach((late, i) => bok(context, out, at + late, 1 + i * 0.08, 0.17));
    squawk(context, out, at + 0.6, 1.1, 0.2);
  },
  /** "Bok! Bok! Bok! Bgaawk!" */
  panic: (context, out, at) => {
    [0, 0.14, 0.28, 0.41].forEach((late, i) => bok(context, out, at + late, 1.15 + i * 0.1, 0.22));
    squawk(context, out, at + 0.54, 1.35, 0.26);
  },
  /** A cry from the giant eagle. */
  screech: (context, out, at) => {
    call(context, out, { at, length: 0.75, volume: 0.3, pitch: [1500, 2300, 2150, 1700, 1100], beak: [0.6, 1, 1, 0.9, 0.5], hoarse: 0.8 });
    wash(context, out, { at, length: 0.8, filter: 'bandpass', from: 700, to: 260, volume: 0.45, attack: 0.25 });
  },
  /** A boss is coming: a deep blast of horns over a big drum. */
  impact: (context, out, at) => {
    [38, 45, 50, 53].forEach((note, i) => {
      tone(context, out, { at, length: 1.7, from: hertz(note), to: hertz(note) * 0.97, wave: 'sawtooth', volume: 0.13 - i * 0.02, attack: 0.05 });
      tone(context, out, { at, length: 1.7, from: hertz(note) * 1.007, wave: 'sawtooth', volume: 0.1 - i * 0.015, attack: 0.05 });
    });
    tone(context, out, { at, length: 1.1, from: 120, to: 32, volume: 0.7 });
    wash(context, out, { at, length: 1.6, filter: 'highpass', from: 3000, volume: 0.16, attack: 0.004 });
  },
  /** The dragon. */
  roar: (context, out, at) => {
    call(context, out, { at, length: 1.3, volume: 0.42, pitch: [95, 150, 135, 110, 60], beak: [0.3, 1, 1, 0.8, 0.2], hoarse: 1 });
    wash(context, out, { at, length: 1.4, filter: 'lowpass', from: 900, to: 160, volume: 0.6, attack: 0.12 });
    tone(context, out, { at, length: 1.2, from: 90, to: 42, wave: 'sawtooth', volume: 0.2, attack: 0.1 });
  },
  /** Eight fires at once. */
  breath: (context, out, at) => {
    wash(context, out, { at, length: 1.1, filter: 'bandpass', from: 380, to: 1500, sharp: 0.8, volume: 0.6, attack: 0.1 });
    crackle(context, out, at, 1, 16, 0.2);
  },
  /** Medusa and her snakes. */
  hiss: (context, out, at) => {
    [0, 0.2, 0.34].forEach((late, i) => {
      wash(context, out, { at: at + late, length: 0.55 - i * 0.1, filter: 'bandpass', from: 5200, to: 7600, sharp: 2.5, volume: 0.42, attack: 0.07 });
    });
  },
  /** He turns to stone. */
  freeze: (context, out, at) => {
    tone(context, out, { at, length: 0.35, from: 1900, to: 420, wave: 'triangle', volume: 0.2, attack: 0.002 });
    wash(context, out, { at, length: 0.16, filter: 'bandpass', from: 1700, to: 500, sharp: 2, volume: 0.6, attack: 0.002 });
  },
  /** Shots from the flying saucers. */
  zap: (context, out, at) => {
    [0, 0.08, 0.17].forEach((late, i) => {
      tone(context, out, { at: at + late, length: 0.2, from: 1700 - i * 200, to: 180, wave: 'sawtooth', volume: 0.13, attack: 0.002 });
      tone(context, out, { at: at + late, length: 0.16, from: 2600 - i * 300, to: 420, volume: 0.12, attack: 0.002 });
    });
  },
  /** Something from another world, coming or going. */
  saucer: (context, out, at) => {
    [420, 620, 460, 760, 520, 980].forEach((from, i, all) => {
      tone(context, out, { at: at + i * 0.17, length: 0.26, from, to: all[i + 1] ?? 1600, volume: 0.17, attack: 0.04 });
      tone(context, out, { at: at + i * 0.17, length: 0.26, from: from * 1.02, to: (all[i + 1] ?? 1600) * 1.02, wave: 'triangle', volume: 0.09, attack: 0.04 });
    });
  },
  /** The yeti. */
  growl: (context, out, at) => {
    call(context, out, { at, length: 0.7, volume: 0.4, pitch: [130, 210, 190, 120], beak: [0.2, 0.8, 0.9, 0.2], hoarse: 1 });
    wash(context, out, { at, length: 0.7, filter: 'lowpass', from: 700, to: 200, volume: 0.35, attack: 0.08 });
  },
  /** The ring of a blade that is drawn. */
  sword: (context, out, at) => {
    powerUp(64)(context, out, at);
    [2100, 3150, 4730].forEach((from, i) => tone(context, out, { at: at + 0.32, length: 1 - i * 0.2, from, to: from * 1.02, volume: 0.09 / (i + 1), attack: 0.02 }));
    wash(context, out, { at: at + 0.2, length: 0.3, filter: 'highpass', from: 3000, to: 7000, volume: 0.26, attack: 0.16 });
  },
  shield: (context, out, at) => {
    powerUp(55)(context, out, at);
    [330, 495, 742].forEach((from, i) => tone(context, out, { at: at + 0.36, length: 0.8, from, wave: 'triangle', volume: 0.16 / (i + 1), attack: 0.003 }));
  },
  /** One swing, and everything falls in two. */
  slash: (context, out, at) => {
    wash(context, out, { at, length: 0.34, filter: 'bandpass', from: 900, to: 6500, sharp: 1.2, volume: 0.9, attack: 0.07 });
    [1900, 2870, 4300, 5800].forEach((from, i) => tone(context, out, { at: at + 0.13, length: 0.9 - i * 0.15, from, to: from * 0.99, volume: 0.13 / (i + 1), attack: 0.002 }));
    tone(context, out, { at: at + 0.15, length: 0.5, from: 190, to: 42, volume: 0.6 });
    [0.28, 0.4, 0.55].forEach((late) => wash(context, out, { at: at + late, length: 0.35, filter: 'lowpass', from: 1100, to: 160, volume: 0.45 }));
  },
  /** The bubble closes around him. */
  guard: (context, out, at) => {
    tone(context, out, { at, length: 0.7, from: 130, to: 390, wave: 'triangle', volume: 0.35, attack: 0.05 });
    [523, 784, 1175].forEach((from, i) => tone(context, out, { at: at + 0.12 + i * 0.07, length: 0.9, from, volume: 0.13, attack: 0.02 }));
    wash(context, out, { at, length: 0.7, filter: 'bandpass', from: 500, to: 3000, volume: 0.26, attack: 0.2 });
  },
  /** The water bursts out of the river. */
  surge: (context, out, at) => {
    wash(context, out, { at, length: 1.3, filter: 'lowpass', from: 260, to: 2600, volume: 0.6, attack: 0.18 });
    wash(context, out, { at: at + 0.35, length: 1, filter: 'highpass', from: 2600, volume: 0.24, attack: 0.1 });
    tone(context, out, { at, length: 0.8, from: 55, to: 130, volume: 0.5, attack: 0.08 });
  },
  /** A whale sings as it leaps. */
  whale: (context, out, at) => {
    tone(context, out, { at, length: 0.55, from: 210, to: 520, volume: 0.3, attack: 0.09 });
    tone(context, out, { at: at + 0.45, length: 0.9, from: 540, to: 165, volume: 0.3, attack: 0.08 });
    tone(context, out, { at, length: 1.2, from: 105, to: 70, wave: 'triangle', volume: 0.3, attack: 0.1 });
    wash(context, out, { at, length: 0.8, filter: 'bandpass', from: 700, to: 2600, sharp: 0.7, volume: 0.5, attack: 0.03 });
  },
  /** The engine of an airship, coughing. */
  propeller: (context, out, at) => {
    for (let i = 0; i < 11; i++) tone(context, out, { at: at + i * 0.085, length: 0.08, from: 92 - i, to: 60, wave: 'sawtooth', volume: 0.16 * (1 - i / 15) });
    wash(context, out, { at, length: 1, filter: 'lowpass', from: 420, to: 200, volume: 0.35, attack: 0.2 });
  },
  /** A burning fuse. */
  lit: (context, out, at) => {
    wash(context, out, { at, length: 0.45, filter: 'highpass', from: 5200, volume: 0.22, attack: 0.02 });
    tone(context, out, { at, length: 0.5, from: 1500, to: 480, volume: 0.07 });
  },
  /** A balloon that lets go of all its air. */
  deflate: (context, out, at) => {
    wash(context, out, { at, length: 0.12, filter: 'lowpass', from: 2600, volume: 1, attack: 0.001 });
    for (let i = 0; i < 9; i++) tone(context, out, { at: at + 0.12 + i * 0.11, length: 0.12, from: 640 - i * 45 + (i % 2) * 90, to: 520 - i * 45, wave: 'sawtooth', volume: 0.1 });
    wash(context, out, { at: at + 0.1, length: 1.1, filter: 'bandpass', from: 2400, to: 500, sharp: 2, volume: 0.4, attack: 0.05 });
  },
  /** Big teeth that shut. */
  chomp: (context, out, at) => {
    for (const later of [0, 0.19]) {
      wash(context, out, { at: at + later, length: 0.07, filter: 'bandpass', from: 1900, sharp: 2, volume: 0.9, attack: 0.001 });
      tone(context, out, { at: at + later, length: 0.18, from: 190, to: 55, wave: 'triangle', volume: 0.4 });
    }
    wash(context, out, { at: at + 0.05, length: 0.6, filter: 'lowpass', from: 1100, to: 300, volume: 0.45, attack: 0.05 });
  },
  /** The queen of the bats: high, and everywhere. */
  shriek: (context, out, at) => {
    for (const [later, high] of [[0, 1], [0.09, 1.31], [0.2, 0.86]]) {
      tone(context, out, { at: at + later, length: 0.4, from: 1900 * high, to: 900 * high, wave: 'sawtooth', volume: 0.05 });
      tone(context, out, { at: at + later, length: 0.4, from: 1940 * high, to: 880 * high, wave: 'square', volume: 0.025 });
    }
    wash(context, out, { at, length: 0.7, filter: 'bandpass', from: 4200, to: 1500, sharp: 3, volume: 0.35, attack: 0.03 });
  },
  /** A curse, on notes that don't belong together. */
  spell: (context, out, at) => {
    [60, 66, 63, 69, 72, 78].forEach((note, i) => tone(context, out, { at: at + i * 0.09, length: 0.55, from: hertz(note), to: hertz(note) * 0.97, wave: 'triangle', volume: 0.13 }));
    wash(context, out, { at, length: 1, filter: 'bandpass', from: 500, to: 3800, sharp: 4, volume: 0.3, attack: 0.4 });
  },
  hex: (context, out, at) => {
    tone(context, out, { at, length: 0.32, from: 1250, to: 290, wave: 'square', volume: 0.07 });
    tone(context, out, { at: at + 0.05, length: 0.32, from: 820, to: 1600, wave: 'triangle', volume: 0.12 });
  },
  /** His rival has a voice of iron. */
  cockcrow: (context, out, at) => {
    call(context, out, { at, length: 0.16, volume: 0.22, hoarse: 0.6, pitch: [360, 520, 480], beak: [0.3, 0.8, 0.5] });
    call(context, out, { at: at + 0.2, length: 0.8, volume: 0.26, hoarse: 0.8, pitch: [560, 860, 840, 700, 330], beak: [0.6, 1, 1, 0.8, 0.1] });
    clink(context, out, at + 0.2, 0.42, 0.06);
  },
  /** The horn of the nomads. */
  horn: (context, out, at) => {
    [[0, 0.32, 50], [0.36, 1, 57]].forEach(([late, length, note]) => {
      [1, 1.006, 2.01].forEach((times, i) => tone(context, out, {
        at: at + late, length, from: hertz(note) * times * 0.96, to: hertz(note) * times, wave: 'sawtooth', volume: 0.15 / (i + 1), attack: 0.06,
      }));
    });
  },
  /** Nets fly through the air. */
  cast: (context, out, at) => {
    [0, 0.1, 0.22].forEach((late) => {
      wash(context, out, { at: at + late, length: 0.5, filter: 'bandpass', from: 700, to: 2200, sharp: 2, volume: 0.45, attack: 0.12 });
    });
  },
  /** Snow and ice bury the dragon. */
  avalanche: (context, out, at) => {
    wash(context, out, { at, length: 2, filter: 'lowpass', from: 240, to: 900, volume: 0.7, attack: 0.4 });
    for (let i = 0; i < 9; i++) tone(context, out, { at: at + 0.3 + i * 0.11 + Math.random() * 0.05, length: 0.25, from: 120 - i * 5, to: 40, volume: 0.36 });
  },
  /** The ground opens, takes Medusa and shuts. */
  pit: (context, out, at) => {
    wash(context, out, { at, length: 1.7, filter: 'bandpass', from: 260, to: 1100, volume: 0.5, attack: 0.3 });
    call(context, out, { at: at + 0.35, length: 1.3, volume: 0.26, pitch: [900, 1150, 820, 420, 160], beak: [0.6, 1, 0.9, 0.6, 0.2], hoarse: 0.7 });
    tone(context, out, { at: at + 1.75, length: 0.6, from: 110, to: 36, volume: 0.6 });
  },
  /** Feathers, thrown like daggers. */
  volley: (context, out, at) => {
    [0, 0.05, 0.11, 0.18].forEach((late) => {
      wash(context, out, { at: at + late, length: 0.4, filter: 'bandpass', from: 4200, to: 1500, sharp: 4, volume: 0.4, attack: 0.04 });
    });
  },
  /** The eagle gives up. */
  won: (context, out, at) => {
    run([62, 69, 74, 78, 81, 86], 0.08, 'triangle', 0.18)(context, out, at);
    crow(context, out, at + 0.55, 0.2);
  },
  /** A new place. */
  place: run([74, 78, 81, 85], 0.11, 'sine', 0.12),
  /** Five kilometres: he has done it. */
  home: (context, out, at) => {
    run([62, 66, 69, 74, 78, 81, 86, 90], 0.1, 'triangle', 0.17)(context, out, at);
    crow(context, out, at + 0.9, 0.2);
  },
  /** A mission is done. */
  mission: run([79, 83, 86, 91], 0.075, 'triangle', 0.17),
  /** Paid in the shop. */
  buy: (context, out, at) => {
    [1, 1.26, 1.5].forEach((high, i) => clink(context, out, at + i * 0.07, high, 0.12));
    [0.3, 0.5].forEach((late) => bok(context, out, at + late, 1.15, 0.17));
  },
  /** Three, two, one. */
  count: (context, out, at) => {
    tone(context, out, { at, length: 0.14, from: hertz(76), wave: 'triangle', volume: 0.25 });
  },
  /** Close by: a sharp crack, then the rumble. */
  strike: (context, out, at) => {
    crackle(context, out, at, 0.1, 5, 0.5);
    wash(context, out, { at, length: 0.22, filter: 'highpass', from: 1500, volume: 0.42 });
    wash(context, out, { at: at + 0.05, length: 1.5, filter: 'lowpass', from: 700, to: 70, volume: 0.6, attack: 0.03 });
  },
  /** Far away: only the rumble. */
  thunder: (context, out, at) => {
    wash(context, out, { at: at + 0.5, length: 2.6, filter: 'lowpass', from: 260, to: 60, volume: 0.6, attack: 0.25 });
    wash(context, out, { at: at + 1.1, length: 1.8, filter: 'lowpass', from: 180, to: 50, volume: 0.45, attack: 0.3 });
  },
  /** Burning logs flying across. */
  blaze: (context, out, at) => {
    [0, 0.16, 0.3].forEach((late) => {
      wash(context, out, { at: at + late, length: 0.75, filter: 'bandpass', from: 1500, to: 280, sharp: 1.3, volume: 0.36, attack: 0.12 });
    });
    crackle(context, out, at, 1.1, 14, 0.18);
  },
  /** A piranha leaves the water, and snaps. */
  splash: (context, out, at) => {
    wash(context, out, { at, length: 0.55, filter: 'bandpass', from: 900, to: 3400, sharp: 0.7, volume: 0.6, attack: 0.02 });
    tone(context, out, { at, length: 0.2, from: 180, to: 620, volume: 0.3 });
    [0.3, 0.42].forEach((late) => wash(context, out, { at: at + late, length: 0.05, filter: 'bandpass', from: 2600, sharp: 4, volume: 0.6 }));
  },
  /** Bowstrings, and arrows on their way. */
  twang: (context, out, at) => {
    [0, 0.09, 0.2].forEach((late, i) => {
      tone(context, out, { at: at + late, length: 0.24, from: 230 + i * 30, to: 150 + i * 20, wave: 'sawtooth', volume: 0.16 });
      wash(context, out, { at: at + late + 0.03, length: 0.6, filter: 'bandpass', from: 3600, to: 1300, sharp: 5, volume: 0.4, attack: 0.05 });
    });
  },
  /** A goblin laughs. */
  cackle: (context, out, at) => {
    [0, 0.13, 0.25, 0.36, 0.46].forEach((late, i) => {
      const from = 760 - i * 60;
      tone(context, out, { at: at + late, length: 0.1, from: from * 0.8, to: from, wave: 'sawtooth', volume: 0.15 });
      wash(context, out, { at: at + late, length: 0.08, filter: 'bandpass', from: 1700, sharp: 3, volume: 0.25 });
    });
  },
  /** Two low drum beats: something new is coming. */
  alarm: (context, out, at) => {
    [0, 0.2].forEach((late) => {
      tone(context, out, { at: at + late, length: 0.4, from: 150, to: 58, volume: 0.55 });
      wash(context, out, { at: at + late, length: 0.12, filter: 'lowpass', from: 1400, volume: 0.35 });
    });
  },
  /** The weather turns. */
  gale: (context, out, at) => {
    wash(context, out, { at, length: 1.7, filter: 'bandpass', from: 300, to: 1100, sharp: 2.5, volume: 0.55, attack: 0.5 });
  },
  close: rush,
  /** Close calls in a row ring higher and higher. */
  close2: chime(1),
  close3: chime(2),
  close4: chime(3),
  close5: chime(4),
  /** He hits the boss. */
  wound: (context, out, at) => {
    tone(context, out, { at, length: 0.5, from: 150, to: 38, volume: 0.65 });
    wash(context, out, { at, length: 0.5, filter: 'lowpass', from: 5200, to: 260, volume: 0.6 });
    crackle(context, out, at + 0.05, 0.45, 10, 0.2);
    tone(context, out, { at: at + 0.06, length: 0.35, from: 880, to: 620, wave: 'triangle', volume: 0.16 });
  },
  /** Time slows down before the gates. */
  choose: (context, out, at) => {
    wash(context, out, { at, length: 0.9, filter: 'bandpass', from: 2400, to: 300, sharp: 1.2, volume: 0.3, attack: 0.05 });
    run([69, 74, 81], 0.12, 'sine', 0.13)(context, out, at + 0.1);
  },
  /** He takes what is in a gate. */
  gift: run([69, 74, 78, 81, 86], 0.06, 'triangle', 0.16),
  /** He is lost, and a clone takes his place. */
  swap: (context, out, at) => {
    squawk(context, out, at, 1, 0.3);
    wash(context, out, { at, length: 0.35, filter: 'lowpass', from: 2600, to: 250, volume: 0.5 });
    run([71, 76, 83, 88], 0.06, 'sine', 0.16)(context, out, at + 0.18);
  },
  /** A portal hums and glitters in front of him. */
  portal: (context, out, at) => {
    [57, 64, 69].forEach((note, i) => tone(context, out, { at, length: 1.3, from: hertz(note) * 0.98, to: hertz(note) * 1.03, wave: 'triangle', volume: 0.13 - i * 0.025, attack: 0.3 }));
    run([81, 88, 85, 93, 90, 97], 0.09, 'sine', 0.09)(context, out, at + 0.12);
  },
  /** Two doors, one after the other. */
  gun: powerUp(64, [0, 7, 3, 10, 6, 13, 12, 19]),
  hop: (context, out, at) => {
    [0, 0.13].forEach((late, i) => tone(context, out, { at: at + late, length: 0.3, from: i ? 1500 : 180, to: i ? 240 : 1500, wave: 'triangle', volume: 0.3, attack: 0.01 }));
    wash(context, out, { at, length: 0.4, filter: 'bandpass', from: 400, to: 5000, sharp: 2, volume: 0.5, attack: 0.05 });
    tone(context, out, { at: at + 0.16, length: 0.4, from: 130, to: 45, volume: 0.5 });
  },
  /** Three portals without a hit. */
  chain: (context, out, at) => {
    [0, 0.14, 0.28].forEach((late, i) => run([69 + i * 4, 76 + i * 4], 0.05, 'square', 0.06)(context, out, at + late));
    run([81, 85, 88, 93, 97, 100], 0.06, 'triangle', 0.2)(context, out, at + 0.42);
  },
  /** Something rare falls into his wings. */
  part: (context, out, at) => {
    clink(context, out, at, 0.6, 0.2);
    clink(context, out, at + 0.12, 0.8, 0.2);
    run([62, 66, 69, 74, 78, 81, 86], 0.075, 'triangle', 0.22)(context, out, at + 0.24);
  },
  /** A page turns, and something half forgotten plays. */
  page: (context, out, at) => {
    wash(context, out, { at, length: 0.22, filter: 'bandpass', from: 1800, to: 5200, sharp: 0.9, volume: 0.5, attack: 0.05 });
    run([76, 79, 84, 88, 86, 91], 0.12, 'sine', 0.17)(context, out, at + 0.15);
  },
  /** The horn of a jeepney: never just once. */
  beep: (context, out, at) => {
    [0, 0.16, 0.34].forEach((late, i) => [392, 494].forEach((from) => tone(context, out, { at: at + late, length: i === 2 ? 0.42 : 0.11, from, wave: 'square', volume: 0.085, attack: 0.006 })));
  },
  chop: (context, out, at) => {
    [0, 0.13, 0.26, 0.39].forEach((late) => {
      wash(context, out, { at: at + late, length: 0.06, filter: 'highpass', from: 4800, volume: 0.55, attack: 0.002 });
      tone(context, out, { at: at + late + 0.02, length: 0.08, from: 210, to: 90, volume: 0.45 });
    });
  },
  /** A frying pan, hit with a spoon. */
  pan: (context, out, at) => {
    [[340, 0.2], [893, 0.16], [1610, 0.1], [2480, 0.06]].forEach(([from, volume], i) => tone(context, out, { at, length: 0.9 - i * 0.15, from, to: from * 0.985, volume, attack: 0.002 }));
    wash(context, out, { at, length: 0.03, filter: 'highpass', from: 3000, volume: 0.6, attack: 0.001 });
  },
  sizzle: (context, out, at) => {
    wash(context, out, { at, length: 1.5, filter: 'highpass', from: 5200, to: 3800, volume: 0.4, attack: 0.08 });
    for (let i = 0; i < 14; i++) wash(context, out, { at: at + 0.1 + i * 0.085 + Math.random() * 0.05, length: 0.02, filter: 'bandpass', from: 2500 + Math.random() * 3500, sharp: 4, volume: 0.7, attack: 0.001 });
  },
  /** A fiesta rocket on its way up. */
  whistle: (context, out, at) => {
    tone(context, out, { at, length: 0.75, from: 700, to: 3100, wave: 'triangle', volume: 0.16, attack: 0.05 });
    wash(context, out, { at, length: 0.75, filter: 'bandpass', from: 1200, to: 4600, sharp: 3, volume: 0.3, attack: 0.1 });
    [0.8, 0.88, 0.99].forEach((late) => wash(context, out, { at: at + late, length: 0.12, filter: 'lowpass', from: 2600, to: 300, volume: 0.6, attack: 0.002 }));
  },
  oink: (context, out, at) => {
    [0, 0.24].forEach((late, i) => call(context, out, { at: at + late, length: 0.2, volume: 0.4, pitch: [170, 250 + i * 30, 150], beak: [0.1, 0.7, 0.1], hoarse: 0.7 }));
  },
  /** The bell of an ice cream cart. */
  bell: (context, out, at) => {
    [0, 0.17, 0.34, 0.51, 0.68].forEach((late, i) => [1, 2.76, 5.4].forEach((times, k) => tone(context, out, { at: at + late, length: 0.5 / (k + 1), from: (i % 2 ? 1245 : 1480) * times, volume: 0.13 / (k + 1), attack: 0.001 })));
  },
  musicbox: (context, out, at) => {
    [84, 88, 91, 96, 95, 91, 93, 88].forEach((note, i) => [1, 3].forEach((times) => tone(context, out, { at: at + i * 0.17, length: 0.7 / times, from: hertz(note) * times, volume: 0.15 / times ** 1.6, attack: 0.002 })));
  },
  glitch: (context, out, at) => {
    for (let i = 0; i < 16; i++) tone(context, out, { at: at + i * 0.055, length: 0.05, from: [110, 880, 440, 1760, 220, 3520, 147][(i * 5) % 7] * (1 + (i % 3) * 0.06), wave: i % 2 ? 'square' : 'sawtooth', volume: 0.075, attack: 0.001 });
    wash(context, out, { at: at + 0.3, length: 0.3, filter: 'highpass', from: 6000, volume: 0.3, attack: 0.001 });
  },
  /** A tape that runs backwards. */
  rewind: (context, out, at) => {
    for (let i = 0; i < 9; i++) tone(context, out, { at: at + i * 0.075, length: 0.1, from: 380 + i * 130, to: 560 + i * 170, wave: 'sawtooth', volume: 0.05, attack: 0.06 });
    wash(context, out, { at, length: 0.8, filter: 'bandpass', from: 900, to: 4200, sharp: 3, volume: 0.35, attack: 0.6 });
  },
  /** He is pulled through it, into another world. */
  warp: (context, out, at) => {
    wash(context, out, { at, length: 1.5, filter: 'bandpass', from: 260, to: 5200, sharp: 1.6, volume: 0.8, attack: 0.35 });
    [0, 0.07, 0.14, 0.21, 0.28].forEach((late, i) => tone(context, out, { at: at + late, length: 0.8, from: 130 + i * 55, to: 1300 + i * 330, wave: 'triangle', volume: 0.13, attack: 0.08 }));
    tone(context, out, { at: at + 0.75, length: 0.9, from: 105, to: 34, volume: 0.65 });
  },
  /** And back again. */
  back: (context, out, at) => {
    wash(context, out, { at, length: 0.9, filter: 'bandpass', from: 4600, to: 380, sharp: 1.4, volume: 0.55, attack: 0.05 });
    run([69, 76, 81, 85, 88], 0.08, 'triangle', 0.17)(context, out, at + 0.2);
  },
  /** The ghosts of the underworld. */
  wail: (context, out, at) => {
    [0, 0.3].forEach((late, i) => call(context, out, { at: at + late, length: 1.2, volume: 0.24, pitch: [330 + i * 60, 520 + i * 80, 470, 610 - i * 90, 280], beak: [0.1, 0.5, 0.3, 0.6, 0.1], hoarse: 0.15 }));
    tone(context, out, { at, length: 1.4, from: 72, to: 58, wave: 'sawtooth', volume: 0.12, attack: 0.3 });
  },
  /** A choir of angels. */
  choir: (context, out, at) => {
    [62, 66, 69, 74, 78].forEach((note, i) => [0.995, 1.005].forEach((off) => (
      tone(context, out, { at: at + i * 0.03, length: 1.5, from: hertz(note) * off, wave: 'triangle', volume: 0.065, attack: 0.18 })
    )));
    run([86, 90, 93, 98], 0.07, 'sine', 0.07)(context, out, at + 0.15);
  },
  /** Rocks from space. */
  meteor: (context, out, at) => {
    [0, 0.17, 0.32].forEach((late, i) => {
      wash(context, out, { at: at + late, length: 0.95, filter: 'bandpass', from: 2400 - i * 300, to: 220, sharp: 1, volume: 0.5, attack: 0.08 });
      tone(context, out, { at: at + late, length: 0.85, from: 720 - i * 90, to: 85, wave: 'triangle', volume: 0.15, attack: 0.05 });
    });
  },
  /** Metal on metal. */
  clank: (context, out, at) => {
    [0, 0.26, 0.52].forEach((late, i) => {
      [310, 587, 905, 1430].forEach((from, k) => tone(context, out, { at: at + late, length: 0.34 - k * 0.05, from: from * (i === 1 ? 0.84 : 1), wave: k ? 'triangle' : 'square', volume: 0.1 / (k + 1), attack: 0.002 }));
      wash(context, out, { at: at + late, length: 0.09, filter: 'bandpass', from: 2700, sharp: 1.5, volume: 0.5, attack: 0.002 });
      wash(context, out, { at: at + late + 0.13, length: 0.2, filter: 'highpass', from: 4200, volume: 0.15, attack: 0.03 });
    });
  },
  caw: (context, out, at) => {
    [0, 0.26].forEach((late) => {
      tone(context, out, { at: at + late, length: 0.19, from: 640, to: 470, wave: 'sawtooth', volume: 0.13 });
      wash(context, out, { at: at + late, length: 0.19, filter: 'bandpass', from: 1500, sharp: 2.5, volume: 0.3, attack: 0.02 });
    });
  },
  squeak: (context, out, at) => {
    [0, 0.09, 0.2, 0.27].forEach((late, i) => {
      tone(context, out, { at: at + late, length: 0.06, from: 3000 + i * 260, to: 3900 + i * 200, volume: 0.09 });
    });
  },
  /** His beak on the wood, in the story. */
  tap: (context, out, at) => {
    wash(context, out, { at, length: 0.05, filter: 'bandpass', from: 1900, sharp: 3, volume: 0.35 });
    tone(context, out, { at, length: 0.09, from: 900, to: 640, wave: 'triangle', volume: 0.12 });
  },
} satisfies Record<string, Effect>;

export type EffectName = keyof typeof EFFECTS;
