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
  },
  {
    id: 'moon', name: 'Rising Moon', by: 'RandomMind', about: 'Soft and mysterious, like a night flight',
    url: moon, loop: { from: 0, to: 201.1428 }, entrances: [18.286, 54.857], volume: 1.25,
  },
  {
    id: 'chest', name: 'Chest of Adventure', by: 'Eldritch Grim', about: 'Big and bold, for the brave',
    url: chest, loop: { from: 31.8, to: 79.8 }, entrances: [23.8, 47.8], volume: 0.85,
  },
  {
    id: 'flight', name: 'Inventing Flight', by: 'FreePD', about: 'Builds up big, then drifts away',
    url: flight, loop: { from: 2, to: 126.135 }, entrances: [13.25, 52.17], volume: 1,
  },
  {
    id: 'sunset', name: 'Nomadic Sunset', by: 'FreePD', about: 'Starts quietly, ends grandly',
    url: sunset, loop: { from: 118.55, to: 169.98 }, entrances: [49.57, 110.87], volume: 1.25,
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
  },
  {
    id: 'energizing', name: 'Energizing', by: 'FreePD', about: 'Soft but lively',
    url: energizing, loop: { from: 48.9, to: 104.895 }, entrances: [20.32, 41.98], volume: 2.8,
  },
  {
    id: 'neptune', name: 'Neptunian Princess', by: 'FreePD', about: 'Deep and steady',
    url: neptune, loop: { from: 15.8, to: 111.785 }, entrances: [10.19, 48.59], volume: 1.25,
  },
  {
    id: 'parhelion', name: 'Parhelion', by: 'FreePD', about: 'Warm, and slowly growing',
    url: parhelion, loop: { from: 48.25, to: 111.155 }, entrances: [48.35, 86.58], volume: 1.5,
  },
];

/** The track the player picked, or null for the mix, which plays another one for each flight. */
export const trackCalled = (id: string | null): Track | null => TRACKS.find((track) => track.id === id) ?? null;
