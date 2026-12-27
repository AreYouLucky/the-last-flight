import { DRUM_BEATS, drumLoop } from './drums.ts';
import { Playlist } from './playlist.ts';
import type { Realm } from '../flight/portals.ts';
import { BOSS_TRACKS, LEAD, REALM_TRACKS, type Track } from './tracks.ts';

const FADE = 0.12;

export type Mood = 'quiet' | 'listen' | 'flight' | 'sad';

/** `open` is the highest pitch let through, in hertz: low sounds muffled, like music behind a door. */
const MOODS: Record<Mood, { volume: number; open: number }> = {
  quiet: { volume: 0.6, open: 3200 },
  /** While choosing music. */
  listen: { volume: 1, open: 20000 },
  flight: { volume: 1, open: 20000 },
  sad: { volume: 0.4, open: 420 },
};
/** How loud the drums are at their loudest: with the music of a flight, and in a fight. */
const DRUMS = { flight: 0.5, fight: 0.6 };

/** Where he is, if other music than that of the flight should play. */
export type Scene = 'fight' | Realm | null;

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
  /** The music of the flight, which makes room in a fight and in other worlds, and its drums. */
  private readonly main: GainNode;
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
  /** The music for the world behind the portal that is in sight, or that he is in. */
  private realmTune: { realm: Realm; tune: Tune | null } | null = null;
  /** What plays in place of the music of the flight. */
  private scene: Scene = null;
  private other: Playing | null = null;
  private others = 0;

  constructor(context: BaseAudioContext, out: AudioNode) {
    this.context = context;
    this.filter = context.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = MOODS.quiet.open;
    this.volume = context.createGain();
    this.volume.gain.value = MOODS.quiet.volume;
    this.filter.connect(this.volume).connect(out);
    this.main = context.createGain();
    this.main.connect(this.filter);
    this.drums = context.createGain();
    this.drums.gain.value = 0;
    this.drums.connect(this.main);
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
   * In a `scene`, other music plays. `coming` is the world behind the portal in sight: its music gets ready.
   */
  set(mood: Mood, drive = 0, scene: Scene = null, coming: Realm | null = null): void {
    const now = this.context.currentTime;
    if (drive !== this.drive) {
      this.drive = drive;
      this.drums.gain.setTargetAtTime(drive * DRUMS.flight, now, 0.4);
    }
    if (mood !== this.mood) {
      this.mood = mood;
      if (mood === 'flight' || mood === 'listen') this.playFrom(this.entrance());
      // A fight should sound different from the flight.
      if (mood === 'flight' && (!this.bossTune || this.bossTune.track === this.track)) this.prepareFight();
      const { volume, open } = MOODS[mood];
      this.volume.gain.setTargetAtTime(volume, now, 0.15);
      this.filter.frequency.setTargetAtTime(open, now, mood === 'sad' ? 0.3 : 0.12);
    }
    const next = scene !== null && scene !== 'fight' ? scene : coming;
    if (next && !this.other && (this.realmTune?.realm !== next || this.realmTune.tune?.track === this.track)) this.prepareRealm(next);
    if (scene !== this.scene) {
      if (this.other) {
        this.stop(this.other, scene ? 0.1 : 0.35);
        this.other = null;
        this.main.gain.setTargetAtTime(1, now, 0.4);
        if (this.scene === 'fight') this.prepareFight();
      }
      this.scene = scene;
    }
    // If it is still on its way, the music of the flight plays until it is here.
    const tune = scene === 'fight' ? this.bossTune : scene && this.realmTune?.realm === scene ? this.realmTune.tune : null;
    if (tune && !this.other) this.startOther(tune);
  }

  /** Loads the music for another world, but never what plays already. */
  private prepareRealm(realm: Realm): void {
    const wanted = { realm, tune: null as Tune | null };
    this.realmTune = wanted;
    const [first, second] = REALM_TRACKS[realm];
    // If it fails, the music of the flight plays on.
    this.load(first === this.track ? second : first, 'fight').then((tune) => { wanted.tune = tune; }).catch((error) => console.warn(error));
  }

  /** Loads the music for the next boss: when he first takes off, and after each fight. */
  private prepareFight(): void {
    if (this.asked) return;
    this.asked = true;
    let track = this.bossTracks.next();
    if (track === this.track) track = this.bossTracks.next();
    this.load(track, 'fight').then((tune) => { this.bossTune = tune; })
      // The next flight or fight tries again. Until then the other music plays on.
      .catch((error) => console.warn(error)).finally(() => { this.asked = false; });
  }

  private startOther(tune: Tune): void {
    const { entrances } = tune.track;
    this.other = this.start(tune, entrances[(this.others++ >> 1) % entrances.length], this.filter);
    this.main.gain.setTargetAtTime(0, this.context.currentTime, 0.1);
  }

  private entrance(): number {
    const { entrances } = this.tune?.track ?? { entrances: [0] };
    return entrances[this.flights++ % entrances.length];
  }

  /** Fades over to another place in the track. */
  private playFrom(seconds: number): void {
    if (!this.tune) return;
    if (this.playing) this.stop(this.playing, FADE / 3);
    this.playing = this.start(this.tune, seconds, this.main, this.drums);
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
