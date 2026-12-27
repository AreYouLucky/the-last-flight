import { TUNING } from '../config.ts';
import { seeded } from './random.ts';

/** The worlds behind the portals. */
export const REALMS = ['underworld', 'olympus', 'space', 'machine', 'kitchen', 'palengke', 'edsa', 'fiesta', 'nest'] as const;
/** Two more that only a special portal leads to: the secret level, and the last seconds of his own flight. */
export type Realm = (typeof REALMS)[number] | 'glitch' | 'past';

export const REALM_NAMES: Record<Realm, string> = {
  underworld: 'Underworld', olympus: 'Olympus', space: 'Outer space', machine: 'The machine', kitchen: 'Giant kitchen',
  palengke: 'Palengke', edsa: 'EDSA traffic', fiesta: 'Sky fiesta', nest: 'Dream nest', glitch: 'Secret level', past: '10 seconds ago',
};

/** What is special about a portal. Without a twist it leads to a world as it is. */
export const TWISTS = ['gold', 'red', 'mirror', 'upside', 'time', 'glitch'] as const;
export type Twist = (typeof TWISTS)[number];
/** The risky ones that take turns. The glitch is very rare. */
const RISKS = ['red', 'mirror', 'upside', 'time'] as const;

export const TWIST_NAMES: Record<Twist, string> = {
  gold: 'Coin rush', red: 'Ambush', mirror: 'Mirror', upside: 'Upside down', time: 'Time loop', glitch: 'gl!tch',
};

/** Where a portal leads. With the same `seed`, the same dangers wait there. */
export interface Portal {
  realm: Realm;
  seed: number;
  twist?: Twist;
}

export const isRisky = ({ twist }: Portal): boolean => twist !== undefined && twist !== 'gold';

/** The hint above a portal, before he flies in. */
export const hintOf = ({ realm, twist }: Portal): string => (twist ? TWIST_NAMES[twist] : REALM_NAMES[realm]);

const { first, rest, gold, glitch } = TUNING.warp;

/** Decides when portals open, and where they lead. It has dice of its own, so it never changes the rest of the course. */
export class Portals {
  private readonly dice: () => number;
  /** The number of the obstacle after which the next ones open. */
  private next: number;
  private bag: Realm[] = [];
  private last: Realm | null = null;
  private risks: Twist[] = [];

  constructor(seed: number) {
    this.dice = seeded(seed);
    this.next = this.between(first);
  }

  private between({ least, most }: { least: number; most: number }): number {
    return least + Math.floor(this.dice() * (most - least + 1));
  }

  /** True if portals open after the obstacle with this number, counted from 1. */
  due(made: number): boolean {
    if (made < this.next) return false;
    this.next = made + this.between(rest);
    return true;
  }

  /** Every world turns up once, in a random order, before any comes again. Never the same one twice in a row. */
  private realm(): Realm {
    if (this.bag.length === 0) this.bag = [...REALMS];
    const choices = this.bag.filter((realm) => realm !== this.last);
    const realm = choices[Math.floor(this.dice() * choices.length)];
    this.bag = this.bag.filter((other) => other !== realm);
    this.last = realm;
    return realm;
  }

  /** Two portals, left and right: one safe and one risky. */
  open(): [Portal, Portal] {
    const { dice } = this;
    const seed = () => Math.floor(dice() * 2 ** 32);
    const safe: Portal = { realm: this.realm(), seed: seed(), twist: dice() < gold ? 'gold' : undefined };
    if (this.risks.length === 0) this.risks = [...RISKS];
    const rare = dice() < glitch;
    const twist = rare ? 'glitch' : this.risks.splice(Math.floor(dice() * this.risks.length), 1)[0];
    const risky: Portal = { realm: twist === 'glitch' ? 'glitch' : twist === 'time' ? 'past' : this.realm(), seed: seed(), twist };
    return dice() < 0.5 ? [safe, risky] : [risky, safe];
  }
}
