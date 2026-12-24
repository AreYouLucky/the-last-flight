import { DRUM_BEATS, drumLoop } from './drums.ts';
import { Playlist } from './playlist.ts';
import { BOSS_TRACKS, LEAD, type Track } from './tracks.ts';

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
/** How loud the drums are at their loudest: with the music of a flight, and in a fight. */
const DRUMS = { flight: 0.5, fight: 0.6 };

/** A track, ready to play, with drums that fit its beat if it has a clear one. */
interface Tune {
  track: Track;
  sound: AudioBuffer;
  drums: AudioBuffer | null;
}

interface Playing {
  sources: AudioBufferSourceNode[];
  fades: GainNode[];
}

/** Plays the chosen track, and follows what happens in the game. */
export class Music {
  mood: Mood = 'quiet';
  private readonly context: BaseAudioContext;
  private readonly filter: BiquadFilterNode;
  private readonly volume: GainNode;
  /** The music of the flight, which makes room during a fight, and its drums. */
  private readonly calm: GainNode;
  private readonly drums: GainNode;
  private track: Track | null = null;
  /** The tune that is loaded. */
  private tune: Tune | null = null;
  private playing: Playing | null = null;
  private flights = 0;
  private drive = 0;
  /** The music for the next boss, and whether it is on its way. */
  private bossTune: Tune | null = null;
  private readonly bossTracks = new Playlist(BOSS_TRACKS);
  private asked = false;
  private fight: Playing | null = null;
  private fights = 0;

  constructor(context: BaseAudioContext, out: AudioNode) {
    this.context = context;
    this.filter = context.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = MOODS.quiet.open;
    this.volume = context.createGain();
    this.volume.gain.value = MOODS.quiet.volume;
    this.filter.connect(this.volume).connect(out);
    this.calm = context.createGain();
    this.calm.connect(this.filter);
    this.drums = context.createGain();
    this.drums.gain.value = 0;
    this.drums.connect(this.calm);
  }

  /** Fetches a track and changes over to it. What played before goes on until then. */
  async choose(track: Track): Promise<void> {
    if (track === this.track) return;
    this.track = track;
    try {
      const tune = await this.load(track, 'flight');
      if (this.track !== track) return; // Another one was chosen in the meantime.
      this.tune = tune;
      this.playFrom(this.mood === 'quiet' ? track.loop.from : this.entrance());
    } catch (error) {
      if (this.track !== track) return;
      this.track = null; // So that choosing it again tries again.
      throw error;
    }
  }

  private async load(track: Track, kind: 'flight' | 'fight'): Promise<Tune> {
    const { context } = this;
    const response = await fetch(track.url);
    if (!response.ok) throw new Error(`The music did not load: ${response.status}`);
    const [sound, drums] = await Promise.all([
      response.arrayBuffer().then((file) => context.decodeAudioData(file)),
      // Without drums the music plays on.
      track.beat ? drumLoop(kind, track.beat.seconds, context.sampleRate).catch(() => null) : null,
    ]);
    return { track, sound, drums };
  }

  /**
   * Call every frame. `drive`, from 0 to 1, is how strongly the drums join in.
   * While `fighting`, the music for the bosses plays.
   */
  set(mood: Mood, drive = 0, fighting = false): void {
    const now = this.context.currentTime;
    if (drive !== this.drive) {
      this.drive = drive;
      this.drums.gain.setTargetAtTime(drive * DRUMS.flight, now, 0.4);
    }
    if (mood !== this.mood) {
      this.mood = mood;
      if (mood === 'flight' || mood === 'listen') this.playFrom(this.entrance());
      if (mood === 'flight' && !this.bossTune) this.prepareFight();
      const { volume, open } = MOODS[mood];
      this.volume.gain.setTargetAtTime(volume, now, 0.15);
      this.filter.frequency.setTargetAtTime(open, now, mood === 'sad' ? 0.3 : 0.12);
    }
    if (fighting && !this.fight && this.bossTune) this.startFight(this.bossTune);
    if (!fighting && this.fight) {
      this.stop(this.fight, 0.35);
      this.fight = null;
      this.calm.gain.setTargetAtTime(1, now, 0.4);
      this.prepareFight();
    }
  }

  /** Loads the music for the next boss: when he first takes off, and after each fight. */
  private prepareFight(): void {
    if (this.asked) return;
    this.asked = true;
    this.load(this.bossTracks.next(), 'fight').then((tune) => { this.bossTune = tune; })
      // The next flight or fight tries again. Until then the other music plays on.
      .catch((error) => console.warn(error)).finally(() => { this.asked = false; });
  }

  private startFight(tune: Tune): void {
    const { entrances } = tune.track;
    this.fight = this.start(tune, entrances[(this.fights++ >> 1) % entrances.length], this.filter);
    this.calm.gain.setTargetAtTime(0, this.context.currentTime, 0.1);
  }

  private entrance(): number {
    const { entrances } = this.tune?.track ?? { entrances: [0] };
    return entrances[this.flights++ % entrances.length];
  }

  /** Fades over to another place in the track. */
  private playFrom(seconds: number): void {
    if (!this.tune) return;
    if (this.playing) this.stop(this.playing, FADE / 3);
    this.playing = this.start(this.tune, seconds, this.calm, this.drums);
  }

  /** Plays a tune from one place on. Its drums start in the same moment, so they stay together. */
  private start({ track, sound, drums }: Tune, seconds: number, out: AudioNode, drumsOut?: AudioNode): Playing {
    const { context } = this;
    const now = context.currentTime;
    const gain = (volume: number, to: AudioNode) => {
      const node = context.createGain();
      node.gain.value = volume;
      node.connect(to);
      return node;
    };
    const play = (buffer: AudioBuffer, from: number, to: number, at: number, node: AudioNode) => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = from;
      source.loopEnd = to;
      source.connect(node);
      source.start(now, at);
      return source;
    };
    // The music and its drums fade in and out together, also if the drums go another way.
    const fades = [gain(0, out), gain(0, drumsOut ?? out)];
    for (const fade of fades) fade.gain.setValueAtTime(0, now).linearRampToValueAtTime(1, now + FADE / 3);
    const sources = [play(sound, LEAD + track.loop.from, LEAD + track.loop.to, LEAD + seconds, gain(track.volume, fades[0]))];
    if (drums && track.beat) {
      const round = DRUM_BEATS * track.beat.seconds;
      const at = (((seconds - track.beat.from) % round) + round) % round;
      sources.push(play(drums, 0, round, at, gain(drumsOut ? 1 : DRUMS.fight, fades[1])));
    }
    return { sources, fades };
  }

  private stop({ sources, fades }: Playing, seconds: number): void {
    const now = this.context.currentTime;
    for (const { gain } of fades) gain.setTargetAtTime(0, now, seconds);
    for (const source of sources) source.stop(now + seconds * 6);
  }
}
