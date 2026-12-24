import chest from './tracks/chest-of-adventure.mp3?url';
import grasslands from './tracks/grasslands.mp3?url';
import overworld from './tracks/overworld.mp3?url';
import moon from './tracks/rising-moon.mp3?url';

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

/** The music to choose from. The first one plays until the player picks another. */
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
];

export const trackCalled = (id: string | null) => TRACKS.find((track) => track.id === id) ?? TRACKS[0];
