import file from './hen.wav?url';

/** A real hen, cut into single calls. For each one, where it starts in `hen.wav` and how long it is, in seconds. */
const CALLS = {
  bok: [[0, 0.145], [0.165, 0.145], [0.3301, 0.145], [0.4951, 0.135], [0.6501, 0.145], [0.8152, 0.145]],
  squawk: [[0.9802, 0.525], [1.5252, 0.545], [2.0902, 0.485], [2.5952, 0.595]],
} as const;

let hen: AudioBuffer | null = null;
const last = { bok: -1, squawk: -1 };

export async function loadHen(context: BaseAudioContext): Promise<void> {
  hen = await context.decodeAudioData(await (await fetch(file)).arrayBuffer());
}

interface Voice {
  at: number;
  volume: number;
  /** 1 is her own voice. Higher is also faster. */
  pitch: number;
  /** Slides to this pitch, and fades away. */
  to?: number;
}

/** Plays one of her calls, never the same one twice in a row. False while she isn't loaded. */
export function henCall(context: BaseAudioContext, out: AudioNode, kind: keyof typeof CALLS, { at, volume, pitch, to }: Voice): boolean {
  if (!hen) return false;
  const calls = CALLS[kind];
  let pick = Math.floor(Math.random() * calls.length);
  if (pick === last[kind]) pick = (pick + 1) % calls.length;
  last[kind] = pick;
  const [from, length] = calls[pick];
  const source = context.createBufferSource();
  source.buffer = hen;
  source.playbackRate.setValueAtTime(pitch, at);
  const gain = context.createGain();
  gain.gain.setValueAtTime(volume, at);
  if (to) {
    const seconds = (length * 2) / (pitch + to);
    source.playbackRate.linearRampToValueAtTime(to, at + seconds);
    gain.gain.linearRampToValueAtTime(volume * 0.4, at + seconds);
  }
  source.connect(gain).connect(out);
  source.start(at, from, length);
  return true;
}
