import { LEAD, type Track } from './tracks.ts';

const FADE = 0.12;

export type Mood = 'quiet' | 'listen' | 'flight' | 'sad';

/** `open` is the highest pitch let through, in hertz: low sounds muffled, like music behind a door. */
const MOODS: Record<Mood, { volume: number; open: number }> = {
  quiet: { volume: 0.5, open: 900 },
  /** While choosing music. */
  listen: { volume: 1, open: 20000 },
  flight: { volume: 1, open: 20000 },
  sad: { volume: 0.4, open: 420 },
};

/** Plays the chosen track, and follows what happens in the game. */
export class Music {
  mood: Mood = 'quiet';
  private readonly context: BaseAudioContext;
  private readonly filter: BiquadFilterNode;
  private readonly volume: GainNode;
  private track: Track | null = null;
  /** The sound that is loaded, and the track it belongs to. */
  private sound: AudioBuffer | null = null;
  private playable: Track | null = null;
  private playing: { source: AudioBufferSourceNode; fade: GainNode } | null = null;
  private flights = 0;

  constructor(context: BaseAudioContext, out: AudioNode) {
    this.context = context;
    this.filter = context.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = MOODS.quiet.open;
    this.volume = context.createGain();
    this.volume.gain.value = MOODS.quiet.volume;
    this.filter.connect(this.volume).connect(out);
  }

  /** Fetches a track and changes over to it. What played before goes on until then. */
  async choose(track: Track): Promise<void> {
    if (track === this.track) return;
    this.track = track;
    try {
      const response = await fetch(track.url);
      if (!response.ok) throw new Error(`The music did not load: ${response.status}`);
      const sound = await this.context.decodeAudioData(await response.arrayBuffer());
      if (this.track !== track) return; // Another one was chosen in the meantime.
      this.sound = sound;
      this.playable = track;
      this.playFrom(this.mood === 'quiet' ? track.loop.from : this.entrance());
    } catch (error) {
      if (this.track !== track) return;
      this.track = null; // So that choosing it again tries again.
      throw error;
    }
  }

  set(mood: Mood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    if (mood === 'flight' || mood === 'listen') this.playFrom(this.entrance());

    const { currentTime } = this.context;
    const { volume, open } = MOODS[mood];
    this.volume.gain.setTargetAtTime(volume, currentTime, 0.15);
    this.filter.frequency.setTargetAtTime(open, currentTime, mood === 'sad' ? 0.3 : 0.12);
  }

  private entrance(): number {
    const { entrances } = this.playable ?? { entrances: [0] };
    return entrances[this.flights++ % entrances.length];
  }

  /** Fades over to another place in the track. */
  private playFrom(seconds: number): void {
    const { context, sound, playable } = this;
    if (!sound || !playable) return;
    const now = context.currentTime;
    if (this.playing) {
      this.playing.fade.gain.setTargetAtTime(0, now, FADE / 3);
      this.playing.source.stop(now + FADE * 2);
    }
    const source = context.createBufferSource();
    source.buffer = sound;
    source.loop = true;
    source.loopStart = LEAD + playable.loop.from;
    source.loopEnd = LEAD + playable.loop.to;
    const fade = context.createGain();
    fade.gain.setValueAtTime(0, now);
    fade.gain.linearRampToValueAtTime(playable.volume, now + FADE / 3);
    source.connect(fade).connect(this.filter);
    source.start(now, LEAD + seconds);
    this.playing = { source, fade };
  }
}
