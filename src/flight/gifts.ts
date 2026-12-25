import { TUNING } from '../config.ts';

/** What the gates after a boss offer. Each lasts for the rest of the flight, and adds up. */
export const GIFTS = ['heart', 'coins', 'magnet', 'firework', 'sword', 'shield', 'luck', 'small'] as const;
export type Gift = (typeof GIFTS)[number];
export type Gifts = Record<Gift, number>;

/** What is written over each gate. Short, because there is little time to read it. */
export const GIFT_NAMES: Record<Gift, string> = {
  heart: '+1 heart', coins: 'Coins ×2', magnet: 'Magnet', firework: '+2 fireworks', sword: '+2 swords', shield: '+2 shields', luck: 'More eggs', small: 'Get smaller',
};

export const noGifts = () => Object.fromEntries(GIFTS.map((gift) => [gift, 0])) as Gifts;

/** Three different ones to choose from, without those he has enough of. */
export function offer(gifts: Gifts, random: () => number): Gift[] {
  const left = GIFTS.filter((gift) => gifts[gift] < TUNING.gates.most[gift]);
  return Array.from({ length: 3 }, () => left.splice(Math.floor(random() * left.length), 1)[0]);
}
