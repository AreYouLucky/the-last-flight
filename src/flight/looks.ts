/** Things to spend coins on. They only change how he looks, never how he flies. */

export type Part = 'hat' | 'feathers' | 'trail';

/** How the third colour of his feathers, and any after it, are spread over him. */
export type Pattern = 'spots' | 'stripes' | 'fade' | 'stars' | 'bands';

export interface Ware {
  id: string;
  name: string;
  /**
   * In coins. The first of each kind is his from the start. A good flight brings about 100 coins, so
   * the cheapest take a few flights and the dearest well over a hundred.
   */
  price: number;
  /** Feathers: the light and the darker colour, then those of the pattern. Trails: the colours of the sparks. */
  colors: readonly number[];
  pattern?: Pattern;
  /** Not for sale: a present for coming back. See visits.ts. */
  gift?: boolean;
}

export const WARES: Record<Part, readonly Ware[]> = {
  hat: [
    { id: 'none', name: 'No hat', price: 0, colors: [] },
    { id: 'straw', name: 'Straw hat', price: 300, colors: [] },
    { id: 'party', name: 'Party hat', price: 500, colors: [] },
    { id: 'chef', name: 'Chef hat', price: 800, colors: [] },
    { id: 'cowboy', name: 'Cowboy hat', price: 1_200, colors: [] },
    { id: 'santa', name: 'Santa hat', price: 1_600, colors: [] },
    { id: 'pirate', name: 'Pirate hat', price: 2_200, colors: [] },
    { id: 'viking', name: 'Viking helmet', price: 3_000, colors: [] },
    { id: 'top', name: 'Top hat', price: 4_000, colors: [] },
    { id: 'wizard', name: 'Wizard hat', price: 5_200, colors: [] },
    { id: 'alien', name: 'Alien antennae', price: 6_800, colors: [] },
    { id: 'dragon', name: 'Dragon horns', price: 8_800, colors: [] },
    { id: 'halo', name: 'Halo', price: 11_500, colors: [] },
    { id: 'crown', name: 'Crown', price: 15_000, colors: [] },
  ],
  feathers: [
    { id: 'white', name: 'White', price: 0, colors: [0xfffaf0, 0xe9dcc6] },
    { id: 'brown', name: 'Hazel', price: 300, colors: [0xb8743f, 0x8a5029] },
    { id: 'black', name: 'Raven', price: 500, colors: [0x3d4258, 0x282c3f] },
    { id: 'mint', name: 'Mint', price: 800, colors: [0x9be8c4, 0x63c79c] },
    { id: 'blue', name: 'Bluebird', price: 1_200, colors: [0x5fb0e8, 0x3f83c4] },
    { id: 'pink', name: 'Flamingo', price: 1_700, colors: [0xff9dbb, 0xe8708f] },
    { id: 'violet', name: 'Violet', price: 2_300, colors: [0xa884f0, 0x7c58cc] },
    { id: 'cow', name: 'Moo', price: 3_200, colors: [0xfffaf0, 0xe9dcc6, 0x33303a], pattern: 'spots' },
    { id: 'tiger', name: 'Tiger', price: 4_400, colors: [0xff9d3b, 0xe87a1e, 0x2b1c18], pattern: 'stripes' },
    { id: 'frost', name: 'Frost', price: 5_800, colors: [0xf2fbff, 0xc4e6f8, 0x4fa6e6], pattern: 'fade' },
    { id: 'lava', name: 'Lava', price: 7_500, colors: [0x3a2226, 0x26161a, 0xff5a1f], pattern: 'fade' },
    { id: 'galaxy', name: 'Galaxy', price: 9_500, colors: [0x3b2a78, 0x271a56, 0xfff2b0], pattern: 'stars' },
    { id: 'rainbow', name: 'Rainbow', price: 12_000, colors: [0xff5f5f, 0xe04848, 0xffd447, 0x58c46a, 0x4f9be8, 0xa06ae8], pattern: 'bands' },
    { id: 'gold', name: 'Golden', price: 15_000, colors: [0xffd447, 0xe0a01c] },
    // The legendary bird of luck of the Maranao.
    { id: 'sarimanok', name: 'Sarimanok', price: 0, gift: true, colors: [0xd8203c, 0xa3142e, 0xffc12e, 0x0fa88c, 0x5b2fa8], pattern: 'bands' },
  ],
  trail: [
    { id: 'classic', name: 'Classic', price: 0, colors: [0xff5a4a, 0xffd84d, 0x6fd3d6] },
    { id: 'embers', name: 'Embers', price: 300, colors: [0xff3b1f, 0xff8a1f, 0xffc23c] },
    { id: 'ocean', name: 'Ocean', price: 500, colors: [0x2f7fe0, 0x38d0e8, 0xe4fbff] },
    { id: 'meadow', name: 'Meadow', price: 800, colors: [0x4fc454, 0xc6ef5a, 0xfff27a] },
    { id: 'candy', name: 'Candy', price: 1_200, colors: [0xff5fa8, 0xffb3dc, 0xb27bff] },
    { id: 'snow', name: 'Snow', price: 1_800, colors: [0xffffff, 0xcfeaff, 0x8fc6f0] },
    { id: 'toxic', name: 'Toxic', price: 2_600, colors: [0x9dff3a, 0x3fd12c, 0xd8ff9a] },
    { id: 'neon', name: 'Neon', price: 3_800, colors: [0xff2fd0, 0x2ff3ff, 0xf6ff3a] },
    { id: 'royal', name: 'Royal', price: 5_400, colors: [0x6a2fd0, 0xffcf3a, 0xc9a0ff] },
    { id: 'galaxy', name: 'Galaxy', price: 7_500, colors: [0x4a35c8, 0xff6ad5, 0x6ae0ff, 0xfff2b0] },
    { id: 'rainbow', name: 'Rainbow', price: 10_500, colors: [0xff4a4a, 0xff9d2f, 0xffe14a, 0x4fd463, 0x4f9bff, 0xb06aff] },
    { id: 'stardust', name: 'Stardust', price: 15_000, colors: [0xffffff, 0xffe07a, 0xc9b6ff] },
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
    const { price, gift } = wareIn(part, id);
    return (price === 0 && !gift) || this.owned.has(nameOf(part, id));
  }

  /** Puts it on, if it is his. */
  wear(part: Part, id: string): void {
    const ware = wareIn(part, id);
    if (this.has(part, ware.id)) this.looks[part] = ware.id;
  }

  /** It is his now, for nothing. */
  give(part: Part, id: string): void {
    this.owned.add(nameOf(part, wareIn(part, id).id));
  }

  /** Pays for it and puts it on. False if he already has it, or can't afford it. */
  buy(part: Part, id: string): boolean {
    const ware = wareIn(part, id);
    if (this.has(part, ware.id) || ware.gift || ware.price > this.coins) return false;
    this.coins -= ware.price;
    this.owned.add(nameOf(part, ware.id));
    this.looks[part] = ware.id;
    return true;
  }
}
