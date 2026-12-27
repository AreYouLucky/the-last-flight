import type { Realm } from '../flight/portals.ts';
import arcade from './tracks/as-fast-as-you-can.mp3?url';
import bamboo from './tracks/bamboo-blitz.mp3?url';
import bossfight from './tracks/bossfight.mp3?url';
import bouncer from './tracks/bouncer.mp3?url';
import brave from './tracks/battle-theme-a.mp3?url';
import chase from './tracks/chase.mp3?url';
import duel from './tracks/battle-rpg-theme.mp3?url';
import epic from './tracks/epic-boss.mp3?url';
import fast from './tracks/fast-fight.mp3?url';
import heavy from './tracks/heavy-boss.mp3?url';
import metal from './tracks/metal-boss.mp3?url';
import pursuit from './tracks/determined-pursuit.mp3?url';
import chest from './tracks/chest-of-adventure.mp3?url';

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

/** The music to choose from: only action, with no slow or quiet parts. He is flying for his life. */
export const TRACKS: Track[] = [
  {
    id: 'chest', name: 'Chest of Adventure', by: 'Eldritch Grim', about: 'Big and bold, for the brave',
    url: chest, loop: { from: 23.8, to: 47.8 }, entrances: [23.8, 31.8], volume: 0.85,
    beat: { from: 31.8, seconds: 0.5 },
  },
  {
    id: 'bamboo', name: 'Bamboo Blitz', by: 'Tsorthan Grove', about: 'Fast jungle drums and a bright xylophone',
    url: bamboo, loop: { from: 0, to: 76.8 }, entrances: [0, 38.4], volume: 1.1,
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
    id: 'fast', name: 'Fast Fight', by: 'Ville Nousiainen and XCVG', about: 'Short, wild and never stops',
    url: fast, loop: { from: 0, to: 24.765 }, entrances: [0, 12.3825], volume: 0.56,
  },
  {
    id: 'epic', name: 'Epic Boss Battle', by: 'Juhani Junkala', about: 'A huge orchestra at war',
    url: epic, loop: { from: 0, to: 123.4286 }, entrances: [0, 43.886], volume: 0.56,
  },
  {
    id: 'pursuit', name: 'Determined Pursuit', by: 'Emma_MA', about: 'Racing strings and war drums',
    url: pursuit, loop: { from: 0, to: 72 }, entrances: [0, 48], volume: 1.7,
    // The drums of the game make it a fight.
    beat: { from: 0, seconds: 0.75 },
  },
  {
    id: 'arcade', name: 'As Fast As You Can', by: 'Centurion of War', about: 'An old arcade racer at top speed',
    url: arcade, loop: { from: 0.012, to: 37.3453 }, entrances: [0.012, 10.6787], volume: 1.22,
  },
  {
    id: 'bouncer', name: 'Bouncer', by: 'Of Far Different Nature', about: 'Hard electro that kicks',
    url: bouncer, loop: { from: 0.012, to: 52.512 }, entrances: [0.012, 15.012], volume: 0.54,
  },
  {
    id: 'duel', name: 'Battle RPG Theme', by: 'CleytonKauffman', about: 'Rock and an orchestra, side by side',
    url: duel, loop: { from: 0.012, to: 84.3126 }, entrances: [0.012, 5.372], volume: 1.15,
  },
  {
    id: 'brave', name: 'Battle Theme A', by: 'cynicmusic.com', about: 'Epic strings and horns',
    url: brave, loop: { from: 0.012, to: 39.4641 }, entrances: [0.012, 13.1627], volume: 0.97,
  },
  {
    id: 'bossfight', name: 'Bossfight', by: 'G_P', about: 'A wild fight that keeps going',
    url: bossfight, loop: { from: 0.012, to: 50.5383 }, entrances: [0.012, 20.2225], volume: 0.76,
  },
];

const called = (id: string) => TRACKS.find((track) => track.id === id)!;

/** What plays while a boss attacks, in turn. */
export const BOSS_TRACKS: Track[] = ['fast', 'epic', 'pursuit', 'bossfight', 'duel'].map(called);

/** What plays in each world behind a portal. The second one is for flights in which the first one plays already. */
export const REALM_TRACKS: Record<Realm, [Track, Track]> = {
  underworld: [called('heavy'), called('epic')],
  olympus: [called('brave'), called('pursuit')],
  space: [called('bouncer'), called('chase')],
  machine: [called('metal'), called('bamboo')],
  kitchen: [called('chase'), called('fast')],
  palengke: [called('bamboo'), called('chase')],
  edsa: [called('fast'), called('arcade')],
  fiesta: [called('chest'), called('bamboo')],
  nest: [called('epic'), called('chest')],
  glitch: [called('arcade'), called('metal')],
  past: [called('duel'), called('heavy')],
};

/** The track the player picked, or null for the mix, which plays another one for each flight. */
export const trackCalled = (id: string | null): Track | null => TRACKS.find((track) => track.id === id) ?? null;
