import { TUNING } from '../config.ts';

export type Place = 'canyon' | 'forest' | 'cave' | 'mountain';

/** In the order he flies through them. After the last one it starts again. */
export const PLACES: Place[] = ['canyon', 'forest', 'cave', 'mountain'];
export const PLACE_NAMES: Record<Place, string> = {
  canyon: 'The canyon', forest: 'The forest', cave: 'The cave', mountain: 'The snowy mountain',
};

const { metres, blend } = TUNING.places;

/** Where he is after `flown` metres. `share` grows from 0 to 1 as the place before it fades away. */
export function placeAt(flown: number): { place: Place; before: Place; share: number } {
  const index = Math.max(0, Math.floor(flown / metres));
  const place = PLACES[index % PLACES.length];
  if (index === 0) return { place, before: place, share: 1 };
  return { place, before: PLACES[(index - 1) % PLACES.length], share: Math.min(1, (flown - index * metres) / blend) };
}

/** How much of `place` there is around him, from 0 to 1. */
export function shareOf(wanted: Place, flown: number): number {
  const { place, before, share } = placeAt(flown);
  return (place === wanted ? share : 0) + (before === wanted ? 1 - share : 0);
}
