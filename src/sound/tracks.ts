import bamboo from './tracks/bamboo-blitz.mp3?url';
import chase from './tracks/chase.mp3?url';
import epic from './tracks/epic-boss.mp3?url';
import pursuit from './tracks/determined-pursuit.mp3?url';
import treasure from './tracks/treasure-hunter.mp3?url';
import chest from './tracks/chest-of-adventure.mp3?url';
import grasslands from './tracks/grasslands.mp3?url';
import overworld from './tracks/overworld.mp3?url';
import moon from './tracks/rising-moon.mp3?url';
import energizing from './tracks/energizing.mp3?url';
import flight from './tracks/inventing-flight.mp3?url';
import garden from './tracks/magic-in-the-garden.mp3?url';
import goldcrest from './tracks/goldcrest.mp3?url';
import neptune from './tracks/neptunian-princess.mp3?url';
import parhelion from './tracks/parhelion.mp3?url';
import rainbows from './tracks/connecting-rainbows.mp3?url';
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

/** The music to choose from. */
export const TRACKS: Track[] = [
  {
    id: 'grasslands', name: 'GrassLands', by: 'DST', about: 'Calm strings, horn and bells',
    url: grasslands, loop: { from: 0, to: 157.1 }, entrances: [25.3, 70.7], volume: 1.1,
  },
  {
    id: 'overworld', name: 'RPG Overworld', by: 'KarateStudios', about: 'Playful flute and guitar',
    url: overworld, loop: { from: 0, to: 56 }, entrances: [0, 24], volume: 1.4,
    beat: { from: 0.05, seconds: 0.5 },
  },
  {
    id: 'moon', name: 'Rising Moon', by: 'RandomMind', about: 'Soft and mysterious, like a night flight',
    url: moon, loop: { from: 0, to: 201.1428 }, entrances: [18.286, 54.857], volume: 1.25,
    beat: { from: 0.02, seconds: 0.57143 },
  },
  {
    id: 'chest', name: 'Chest of Adventure', by: 'Eldritch Grim', about: 'Big and bold, for the brave',
    url: chest, loop: { from: 31.8, to: 79.8 }, entrances: [23.8, 47.8], volume: 0.85,
    beat: { from: 31.8, seconds: 0.5 },
  },
  {
    id: 'flight', name: 'Inventing Flight', by: 'FreePD', about: 'Builds up big, then drifts away',
    url: flight, loop: { from: 2, to: 126.135 }, entrances: [13.25, 52.17], volume: 1,
  },
  {
    id: 'sunset', name: 'Nomadic Sunset', by: 'FreePD', about: 'Starts quietly, ends grandly',
    url: sunset, loop: { from: 118.55, to: 169.98 }, entrances: [49.57, 110.87], volume: 1.25,
    beat: { from: 118.61, seconds: 0.42858 },
  },
  {
    id: 'rainbows', name: 'Connecting Rainbows', by: 'FreePD', about: 'Light and gentle',
    url: rainbows, loop: { from: 29.55, to: 89.575 }, entrances: [37.3, 54.74], volume: 2.5,
  },
  {
    id: 'goldcrest', name: 'Goldcrest', by: 'FreePD', about: 'Bright and airy, like a little bird',
    url: goldcrest, loop: { from: 6.15, to: 111.63 }, entrances: [2.9, 32.65], volume: 1.35,
  },
  {
    id: 'garden', name: 'Magic in the Garden', by: 'FreePD', about: 'Light on its feet, with a little magic',
    url: garden, loop: { from: 33.9, to: 129.9 }, entrances: [39.82, 76.57], volume: 1.2,
    beat: { from: 34.02, seconds: 0.6 },
  },
  {
    id: 'energizing', name: 'Energizing', by: 'FreePD', about: 'Soft but lively',
    url: energizing, loop: { from: 48.9, to: 104.895 }, entrances: [20.32, 41.98], volume: 2.8,
    beat: { from: 49.02, seconds: 0.66661 },
  },
  {
    id: 'neptune', name: 'Neptunian Princess', by: 'FreePD', about: 'Deep and steady',
    url: neptune, loop: { from: 15.8, to: 111.785 }, entrances: [10.19, 48.59], volume: 1.25,
    beat: { from: 16.829, seconds: 0.59991 },
  },
  {
    id: 'parhelion', name: 'Parhelion', by: 'FreePD', about: 'Warm, and slowly growing',
    url: parhelion, loop: { from: 48.25, to: 111.155 }, entrances: [48.35, 86.58], volume: 1.5,
    beat: { from: 48.874, seconds: 0.48388 },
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
];

/** What plays while a boss attacks, in turn. */
export const BOSS_TRACKS: Track[] = [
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

/** The track the player picked, or null for the mix, which plays another one for each flight. */
export const trackCalled = (id: string | null): Track | null => TRACKS.find((track) => track.id === id) ?? null;
