import type { Realm } from '../flight/portals.ts';
import bamboo from './tracks/bamboo-blitz.mp3?url';
import chase from './tracks/chase.mp3?url';
import cosmic from './tracks/cosmic-priest.mp3?url';
import epic from './tracks/epic-boss.mp3?url';
import fast from './tracks/fast-fight.mp3?url';
import heavy from './tracks/heavy-boss.mp3?url';
import metal from './tracks/metal-boss.mp3?url';
import pursuit from './tracks/determined-pursuit.mp3?url';
import treasure from './tracks/treasure-hunter.mp3?url';
import chest from './tracks/chest-of-adventure.mp3?url';
import sunset from './tracks/nomadic-sunset.mp3?url';

export interface Track {
  id: string;
  name: string;
  by: string;
  about: string;
  url: string;
  /** The part that repeats for ever, in seconds of the tune itself. What comes before it is played once. */
  loop: { from: number; to: number };
  /** Where a flight comes in: at the start of a phrase. In turn, so flights don't all sound the same. */
  entrances: number[];
  /** Makes all tracks about equally loud. */
  volume: number;
  /** Measured, if it has a clear beat: when one starts (the first of a bar), and how long it is. Drums can join it then. */
  beat?: { from: number; seconds: number };
}

/** Every file starts with this much extra, so the gap that MP3 files begin with is never heard. */
export const LEAD = 0.5;

/** The music to choose from: nothing slow or dreamy, he is flying for his life. */
export const TRACKS: Track[] = [
  {
    id: 'chest', name: 'Chest of Adventure', by: 'Eldritch Grim', about: 'Big and bold, for the brave',
    url: chest, loop: { from: 31.8, to: 79.8 }, entrances: [23.8, 47.8], volume: 0.85,
    beat: { from: 31.8, seconds: 0.5 },
  },
  {
    id: 'sunset', name: 'Nomadic Sunset', by: 'FreePD', about: 'A grand ride through the desert',
    url: sunset, loop: { from: 118.55, to: 169.98 }, entrances: [118.61, 132.33], volume: 1.25,
    beat: { from: 118.61, seconds: 0.42858 },
  },
  {
    id: 'bamboo', name: 'Bamboo Blitz', by: 'Tsorthan Grove', about: 'Fast jungle drums and a bright xylophone',
    url: bamboo, loop: { from: 0, to: 76.8 }, entrances: [0, 38.4], volume: 1.1,
  },
  {
    id: 'treasure', name: 'Treasure Hunter', by: 'TAD', about: 'An orchestra on the hunt',
    url: treasure, loop: { from: 15.7, to: 47.7 }, entrances: [0, 16], volume: 0.8,
  },
  {
    id: 'chase', name: 'Chase!', by: 'Wolfgang', about: 'Fast and electric',
    url: chase, loop: { from: 0, to: 76.8 }, entrances: [0, 25.6], volume: 0.9,
  },
  {
    id: 'heavy', name: 'Heavy Boss Battle', by: 'MintoDog', about: 'Metal at full speed',
    url: heavy, loop: { from: 0, to: 108 }, entrances: [0, 38.4], volume: 0.78,
  },
  {
    id: 'metal', name: 'Boss Battle #9', by: 'nene', about: 'Heavy guitars, like a machine',
    url: metal, loop: { from: 0, to: 42.4778 }, entrances: [0, 16.991], volume: 0.54,
  },
  {
    id: 'cosmic', name: 'Cosmic Priest', by: 'Centurion of War', about: 'Fast beats from outer space',
    url: cosmic, loop: { from: 0, to: 74.5631 }, entrances: [0, 37.2815], volume: 1.6,
  },
  {
    id: 'fast', name: 'Fast Fight', by: 'Ville Nousiainen and XCVG', about: 'Short, wild and never stops',
    url: fast, loop: { from: 0, to: 24.765 }, entrances: [0, 12.3825], volume: 0.56,
  },
];

/** What plays while a boss attacks, in turn. */
export const BOSS_TRACKS: Track[] = [
  TRACKS.find(({ id }) => id === 'fast')!,
  {
    id: 'epic', name: 'Epic Boss Battle', by: 'Juhani Junkala', about: '',
    url: epic, loop: { from: 0, to: 123.4286 }, entrances: [0, 43.886], volume: 0.56,
  },
  {
    id: 'pursuit', name: 'Determined Pursuit', by: 'Emma_MA', about: '',
    url: pursuit, loop: { from: 0, to: 72 }, entrances: [0, 36], volume: 1.7,
    // The drums of the game make it a fight.
    beat: { from: 0, seconds: 0.75 },
  },
];

const called = (id: string) => [...TRACKS, ...BOSS_TRACKS].find((track) => track.id === id)!;
/** What plays in each world behind a portal. The second one is for flights in which the first one plays already. */
export const REALM_TRACKS: Record<Realm, [Track, Track]> = {
  underworld: [called('heavy'), called('epic')],
  olympus: [called('pursuit'), called('chest')],
  space: [called('cosmic'), called('chase')],
  machine: [called('metal'), called('bamboo')],
  kitchen: [called('chase'), called('fast')],
  palengke: [called('bamboo'), called('chase')],
  edsa: [called('fast'), called('metal')],
  fiesta: [called('chest'), called('bamboo')],
  nest: [called('cosmic'), called('chest')],
  glitch: [called('metal'), called('cosmic')],
  past: [called('pursuit'), called('heavy')],
};

/** The track the player picked, or null for the mix, which plays another one for each flight. */
export const trackCalled = (id: string | null): Track | null => TRACKS.find((track) => track.id === id) ?? null;
