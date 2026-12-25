import { TUNING } from '../config.ts';
import type { Realm } from '../flight/portals.ts';
import type { Conditions } from '../flight/weather.ts';
import coin from './coin.wav?url';
import coins from './coins.wav?url';
import { EFFECTS, type EffectName, clink } from './effects.ts';
import { loadHen } from './hen.ts';
import { Playlist } from './playlist.ts';
import { TRACKS, type Track } from './tracks.ts';
import { type Mood, Music, type Scene } from './music.ts';
import { hiss } from './synth.ts';
import { LOUDEST, type Volumes } from '../saves.ts';

/** Coins closer together than this count as one row. */
const ROW_SECONDS = 1;

export const VOLUME = { all: 0.5, music: 0.58, effects: 1.7 };

/** Coins in one trail. The last one pays out with a jingle. */
const ROW = TUNING.pickups.coinsInTrail;

/** Real coins, recorded. */
export async function loadCoins(context: BaseAudioContext): Promise<{ one: AudioBuffer; many: AudioBuffer }> {
  const [one, many] = await Promise.all([coin, coins].map(async (file) => (
    context.decodeAudioData(await (await fetch(file)).arrayBuffer()))));
  return { one, many };
}

/** A coin rings a little higher for each one before it in the row. The recording gives the knock, `clink` the ring of the metal. */
export function ring(context: BaseAudioContext, out: AudioNode, sounds: { one: AudioBuffer; many: AudioBuffer }, at: number, row: number): void {
  const play = (buffer: AudioBuffer, pitch: number, volume: number) => {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = pitch;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(out);
    source.start(at);
  };
  const pitch = 1 + (row % ROW) * 0.08;
  play(sounds.one, pitch * 1.15, 0.5);
  clink(context, out, at, pitch, 0.17);
  clink(context, out, at + 0.075, pitch * 1.12, 0.09);
  if (row % ROW < ROW - 1) return;
  // A full trail pays out: coins falling on coins.
  play(sounds.many, 1.1, 0.6);
  [1.5, 1.26, 1.68, 1.4, 1.89].forEach((high, i) => clink(context, out, at + 0.16 + i * 0.065, high, 0.1));
}

/** Joins music and effects. Only the effects go through the limiter, so a loud bang never pushes the music down. */
export function mixer(context: BaseAudioContext): { all: GainNode; music: GainNode; effects: GainNode } {
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.001;
  limiter.release.value = 0.18;
  const gain = (volume: number, out: AudioNode) => {
    const node = context.createGain();
    node.gain.value = volume;
    node.connect(out);
    return node;
  };
  const all = gain(VOLUME.all, context.destination);
  limiter.connect(all);
  return { all, music: gain(VOLUME.music, all), effects: gain(VOLUME.effects, limiter) };
}

/** A sound that never stops, such as wind. Its volume follows the flight. */
class Loop {
  private readonly filter: BiquadFilterNode;
  private readonly gain: GainNode;
  private readonly context: BaseAudioContext;

  constructor(context: BaseAudioContext, out: AudioNode, type: BiquadFilterType, frequency: number) {
    this.context = context;
    const source = context.createBufferSource();
    source.buffer = hiss(context);
    source.loop = true;
    this.filter = context.createBiquadFilter();
    this.filter.type = type;
    this.filter.frequency.value = frequency;
    this.gain = context.createGain();
    this.gain.gain.value = 0;
    source.connect(this.filter).connect(this.gain).connect(out);
    source.start();
  }

  set(volume: number, frequency: number): void {
    this.gain.gain.setTargetAtTime(volume, this.context.currentTime, 0.15);
    this.filter.frequency.setTargetAtTime(frequency, this.context.currentTime, 0.15);
  }
}

interface Live {
  context: AudioContext;
  gains: Record<keyof Volumes, GainNode>;
  effects: GainNode;
  music: Music;
  coins?: { one: AudioBuffer; many: AudioBuffer };
  wind: Loop;
  rain: Loop;
}

/** All the sound in the game. Browsers only allow sound after the first press, so it starts then. */
export class Sound {
  private live: Live | null = null;
  private on: boolean;
  private readonly mix = new Playlist(TRACKS);
  private mixing: boolean;
  private track: Track;
  private mood: Mood = 'quiet';
  private row = 0;
  private lastCoin = 0;
  private volumes: Volumes;

  /** Without a `track` it plays the mix. */
  constructor(on: boolean, track: Track | null, volumes: Volumes) {
    this.on = on;
    this.volumes = volumes;
    this.mixing = track === null;
    this.track = track ?? this.mix.next();
    const wake = () => this.wake();
    for (const type of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(type, wake, { capture: true });
    document.addEventListener('visibilitychange', () => this.settle());
  }

  get enabled(): boolean {
    return this.on;
  }

  set enabled(on: boolean) {
    this.on = on;
    if (on) this.wake();
    this.settle();
  }

  /** Turns the sound up or down. */
  setVolumes(volumes: Volumes): void {
    this.volumes = volumes;
    if (!this.live) return;
    const { context, gains } = this.live;
    for (const name of ['all', 'music', 'effects'] as const) gains[name].gain.setTargetAtTime(this.gain(name), context.currentTime, 0.03);
  }

  /** Squared, because ears hear it that way. */
  private gain(name: keyof Volumes): number {
    return VOLUME[name] * (this.volumes[name] / LOUDEST) ** 2;
  }

  /** Plays one track, or the mix without one. Finishes when it plays. Without sound, it is only kept for later. */
  async choose(track: Track | null): Promise<void> {
    this.mixing = track === null;
    this.track = track ?? this.mix.next();
    await this.live?.music.choose(this.track);
  }

  /** After a flight: the mix goes on to another track, so it is ready for the next flight. */
  flightOver(): void {
    if (this.mixing) this.choose(null).catch((error) => console.warn(error)); // The old track plays on.
  }

  private wake(): void {
    if (!this.on) return;
    if (!this.live) {
      try {
        const context = new AudioContext();
        const gains = mixer(context);
        const { music, effects } = gains;
        for (const name of ['all', 'music', 'effects'] as const) gains[name].gain.value = this.gain(name);
        this.live = {
          context, gains, effects,
          music: new Music(context, music),
          wind: new Loop(context, effects, 'bandpass', 300),
          rain: new Loop(context, effects, 'highpass', 3500),
        };
        this.live.music.set(this.mood);
        this.live.music.choose(this.track).catch((error) => console.warn(error));
        const { live } = this;
        // Until she is here, the game makes his voice itself.
        loadHen(context).catch((error) => console.warn(error));
        loadCoins(context).then((loaded) => { live.coins = loaded; }).catch((error) => console.warn(error));
      } catch {
        this.on = false; // This browser can't make sound. The game plays on.
        return;
      }
    }
    if (this.live.context.state !== 'running') this.settle();
  }

  /** Runs only while sound is on and the page can be seen. */
  private settle(): void {
    if (!this.live) return;
    const { context } = this.live;
    const change = this.on && !document.hidden ? context.resume() : context.suspend();
    // Refused before the first press. The next press tries again.
    change.catch(() => {});
  }

  /** The live audio, or null while there is nothing to hear. */
  private get ready(): Live | null {
    return this.on && this.live?.context.state === 'running' ? this.live : null;
  }

  play(name: EffectName): void {
    const live = this.ready;
    if (live) EFFECTS[name](live.context, live.effects, live.context.currentTime + 0.005);
  }

  coin(): void {
    const live = this.ready;
    if (!live) return;
    const now = live.context.currentTime;
    this.row = now - this.lastCoin < ROW_SECONDS ? this.row + 1 : 0;
    this.lastCoin = now;
    if (live.coins) ring(live.context, live.effects, live.coins, now + 0.005, this.row);
  }

  /**
   * Call every frame. `speed` is his speed: 0 is standing, 1 is the normal top speed. `drive`, from 0
   * to 1, is how strongly drums join the music. In a `scene`, other music plays,
   * and that for the world that is `coming` gets ready.
   */
  update(mood: Mood, speed: number, weather?: Conditions, drive = 0, scene: Scene = null, coming: Realm | null = null): void {
    this.mood = mood;
    const live = this.ready;
    if (!live) return;
    live.music.set(mood, drive, scene, coming);
    const gusts = Math.abs(weather?.push ?? 0) / 5;
    live.wind.set(speed * 0.13 + gusts * 0.16 * Math.min(1, speed), 220 + speed * 520 + gusts * 260);
    live.rain.set((weather?.rain ?? 0) * 0.11, 3500);
  }
}
