/** Small building blocks for making sounds. They work live and in an offline test. */

/** A piano key's number (MIDI) to its pitch, where 69 is the A above middle C. */
export const hertz = (note: number) => 440 * 2 ** ((note - 69) / 12);

let noise: AudioBuffer | null = null;

/** Two seconds of hiss, the start of every whoosh, bang and drum. */
export function hiss(context: BaseAudioContext): AudioBuffer {
  if (noise?.sampleRate === context.sampleRate) return noise;
  noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return noise;
}

export interface Shape {
  /** When it starts, and how long until it has faded. In seconds. */
  at: number;
  length: number;
  volume: number;
  /** Seconds to reach full volume. */
  attack?: number;
}

function envelope(context: BaseAudioContext, out: AudioNode, { at, length, volume, attack = 0.005 }: Shape): GainNode {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + attack);
  // Dies away like a struck string, then closes gently so it doesn't click.
  const end = at + Math.max(length, attack + 0.02);
  gain.gain.exponentialRampToValueAtTime(volume * 0.05, end);
  gain.gain.linearRampToValueAtTime(0, end + 0.04);
  gain.connect(out);
  return gain;
}

interface Tone extends Shape {
  from: number;
  /** Slides to this pitch, in hertz. */
  to?: number;
  wave?: OscillatorType;
}

export function tone(context: BaseAudioContext, out: AudioNode, sound: Tone): void {
  const { at, length, from, to, wave = 'sine' } = sound;
  const oscillator = context.createOscillator();
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(from, at);
  if (to) oscillator.frequency.exponentialRampToValueAtTime(to, at + length);
  oscillator.connect(envelope(context, out, sound));
  oscillator.start(at);
  oscillator.stop(at + length + 0.05);
}

interface Wash extends Shape {
  filter: BiquadFilterType;
  from: number;
  to?: number;
  /** How narrow the filter is. Higher sounds more like a whistle. */
  sharp?: number;
}

/** Filtered hiss: wind, bangs, drums. */
export function wash(context: BaseAudioContext, out: AudioNode, sound: Wash): void {
  const { at, length, filter: type, from, to, sharp = 0.8 } = sound;
  const source = context.createBufferSource();
  source.buffer = hiss(context);
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.Q.value = sharp;
  filter.frequency.setValueAtTime(from, at);
  if (to) filter.frequency.exponentialRampToValueAtTime(to, at + length);
  source.connect(filter).connect(envelope(context, out, sound));
  source.start(at, Math.random() * 1.5);
  source.stop(at + length + 0.05);
}
