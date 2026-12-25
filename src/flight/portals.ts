import { TUNING } from '../config.ts';
import { seeded } from './random.ts';

/** The worlds behind the portals. */
export const REALMS = ['underworld', 'olympus', 'space', 'machine'] as const;
export type Realm = (typeof REALMS)[number];

export const REALM_NAMES: Record<Realm, string> = {
  underworld: 'Underworld', olympus: 'Olympus', space: 'Outer space', machine: 'The machine',
};

/** Where a portal leads. With the same `seed`, the same dangers wait there. */
export interface Portal {
  realm: Realm;
  seed: number;
}

const { first, rest } = TUNING.warp;

/** Decides when a portal opens, and where it leads. It has dice of its own, so it never changes the rest of the course. */
export class Portals {
  private readonly dice: () => number;
  /** The number of the obstacle after which the next one opens. */
  private next: number;
  private bag: Realm[] = [];
  private last: Realm | null = null;

  constructor(seed: number) {
    this.dice = seeded(seed);
    this.next = this.between(first);
  }

  private between({ least, most }: { least: number; most: number }): number {
    return least + Math.floor(this.dice() * (most - least + 1));
  }

  /** True if a portal opens after the obstacle with this number, counted from 1. */
  due(made: number): boolean {
    if (made < this.next) return false;
    this.next = made + this.between(rest);
    return true;
  }

  /** Every world turns up once, in a random order, before any comes again. Never the same one twice in a row. */
  open(): Portal {
    if (this.bag.length === 0) this.bag = [...REALMS];
    const choices = this.bag.filter((realm) => realm !== this.last);
    const realm = choices[Math.floor(this.dice() * choices.length)];
    this.bag = this.bag.filter((other) => other !== realm);
    this.last = realm;
    return { realm, seed: Math.floor(this.dice() * 2 ** 32) };
  }
}
