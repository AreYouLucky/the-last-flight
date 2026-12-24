/** Things to spend coins on. They only change how he looks, never how he flies. */

export type Part = 'hat' | 'feathers' | 'trail';

export interface Ware {
  id: string;
  name: string;
  /** In coins. The first of each kind is his from the start. */
  price: number;
  /** Feathers: the light and the darker colour. Trails: the colours of the sparks. */
  colors: readonly number[];
}

export const WARES: Record<Part, readonly Ware[]> = {
  hat: [
    { id: 'none', name: 'No hat', price: 0, colors: [] },
    { id: 'straw', name: 'Straw hat', price: 60, colors: [] },
    { id: 'party', name: 'Party hat', price: 100, colors: [] },
    { id: 'viking', name: 'Viking helmet', price: 200, colors: [] },
    { id: 'top', name: 'Top hat', price: 300, colors: [] },
    { id: 'crown', name: 'Crown', price: 600, colors: [] },
  ],
  feathers: [
    { id: 'white', name: 'White', price: 0, colors: [0xfffaf0, 0xe9dcc6] },
    { id: 'brown', name: 'Hazel', price: 60, colors: [0xb8743f, 0x8a5029] },
    { id: 'black', name: 'Raven', price: 100, colors: [0x3d4258, 0x282c3f] },
    { id: 'blue', name: 'Bluebird', price: 200, colors: [0x5fb0e8, 0x3f83c4] },
    { id: 'pink', name: 'Flamingo', price: 300, colors: [0xff9dbb, 0xe8708f] },
    { id: 'gold', name: 'Golden', price: 600, colors: [0xffd447, 0xe0a01c] },
  ],
  trail: [
    { id: 'classic', name: 'Classic', price: 0, colors: [0xff5a4a, 0xffd84d, 0x6fd3d6] },
    { id: 'embers', name: 'Embers', price: 60, colors: [0xff3b1f, 0xff8a1f, 0xffc23c] },
    { id: 'ocean', name: 'Ocean', price: 100, colors: [0x2f7fe0, 0x38d0e8, 0xe4fbff] },
    { id: 'meadow', name: 'Meadow', price: 200, colors: [0x4fc454, 0xc6ef5a, 0xfff27a] },
    { id: 'candy', name: 'Candy', price: 300, colors: [0xff5fa8, 0xffb3dc, 0xb27bff] },
    { id: 'stardust', name: 'Stardust', price: 600, colors: [0xffffff, 0xffe07a, 0xc9b6ff] },
  ],
};

export const PARTS = Object.keys(WARES) as Part[];

export type Looks = Record<Part, string>;
export const FIRST_LOOKS: Looks = { hat: 'none', feathers: 'white', trail: 'classic' };

export const wareIn = (part: Part, id: string): Ware => WARES[part].find((ware) => ware.id === id) ?? WARES[part][0];

const nameOf = (part: Part, id: string) => `${part}:${id}`;

/** His coins, what he bought with them, and what he has on. */
export class Wardrobe {
  coins = 0;
  readonly looks: Looks = { ...FIRST_LOOKS };
  private readonly owned = new Set<string>();

  /** Takes anything, such as an old or damaged save. */
  constructor(saved: unknown = null) {
    const { coins, owned, looks } = (typeof saved === 'object' && saved !== null ? saved : {}) as Record<string, unknown>;
    if (Number.isFinite(coins) && (coins as number) > 0) this.coins = Math.floor(coins as number);
    for (const name of Array.isArray(owned) ? owned : []) {
      if (PARTS.some((part) => WARES[part].some(({ id }) => nameOf(part, id) === name))) this.owned.add(name);
    }
    for (const part of PARTS) this.wear(part, String((looks as Partial<Looks> | undefined)?.[part]));
  }

  get state() {
    return { coins: this.coins, owned: [...this.owned], looks: this.looks };
  }

  has(part: Part, id: string): boolean {
    return wareIn(part, id).price === 0 || this.owned.has(nameOf(part, id));
  }

  /** Puts it on, if it is his. */
  wear(part: Part, id: string): void {
    const ware = wareIn(part, id);
    if (this.has(part, ware.id)) this.looks[part] = ware.id;
  }

  /** Pays for it and puts it on. False if he already has it, or can't afford it. */
  buy(part: Part, id: string): boolean {
    const ware = wareIn(part, id);
    if (this.has(part, ware.id) || ware.price > this.coins) return false;
    this.coins -= ware.price;
    this.owned.add(nameOf(part, ware.id));
    this.looks[part] = ware.id;
    return true;
  }
}
