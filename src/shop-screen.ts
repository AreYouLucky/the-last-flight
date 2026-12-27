import { type Looks, PARTS, type Part, WARES, type Wardrobe, wareIn } from './flight/looks.ts';
import { WEEK } from './flight/visits.ts';
import { arrowKeys, make, radios } from './workshop-screen.ts';

const NAMES: Record<Part, string> = { hat: 'Hats', feathers: 'Feathers', trail: 'Trails' };

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

/** Where coins buy looks. Everything can be tried on first. */
export class ShopScreen {
  part: Part = 'hat';
  /** How many days in a row he came back, for what isn't for sale. */
  inARow = 0;
  private trying: string;
  private readonly wardrobe: Wardrobe;
  private readonly onTry: (looks: Looks) => void;
  private readonly onBuy: (bought: boolean) => void;
  private readonly picture: (part: Exclude<Part, 'trail'>, looks: Looks) => string;
  private readonly later: (take: () => void) => void;
  /** Goes up when the cards are drawn again, so pictures for the old ones are not taken any more. */
  private drawn = 0;

  /** `onTry` runs when he should look different, `onBuy` after something was `bought` or put on. `picture` makes the picture of a hat or of feathers, and `later` waits until there is time for it. */
  constructor(wardrobe: Wardrobe, onTry: (looks: Looks) => void, onBuy: (bought: boolean) => void, picture: (part: Exclude<Part, 'trail'>, looks: Looks) => string, later: (take: () => void) => void) {
    this.wardrobe = wardrobe;
    this.onTry = onTry;
    this.onBuy = onBuy;
    this.picture = picture;
    this.later = later;
    this.trying = wardrobe.looks.hat;
    for (const part of PARTS) {
      const button = make('button', 'tab', NAMES[part]);
      button.type = 'button';
      button.role = 'tab';
      button.dataset.tab = part;
      button.setAttribute('aria-controls', 'wares');
      button.addEventListener('click', () => this.open(part));
      find('#counters').append(button);
    }
    arrowKeys(find('#counters'), (button) => this.open(button.dataset.tab as Part));
    find('#buy').addEventListener('click', () => {
      if (!this.wardrobe.buy(this.part, this.trying)) return;
      this.onBuy(true);
      this.draw();
    });
  }

  /** What he has on right now, with the thing he is trying. */
  get looks(): Looks {
    return { ...this.wardrobe.looks, [this.part]: this.trying };
  }

  open(part: Part = this.part): void {
    this.part = part;
    this.trying = this.wardrobe.looks[part];
    for (const button of find('#counters').querySelectorAll('button')) {
      const chosen = button.dataset.tab === part;
      button.setAttribute('aria-selected', String(chosen));
      button.tabIndex = chosen ? 0 : -1;
    }
    this.draw();
    find(`#wares [data-pick="${this.trying}"]`).scrollIntoView({ block: 'nearest' });
    this.onTry(this.looks);
  }

  private pick(id: string): void {
    this.trying = id;
    if (this.wardrobe.has(this.part, id)) {
      this.wardrobe.wear(this.part, id);
      this.onBuy(false);
    }
    this.draw();
    this.onTry(this.looks);
    find(`#wares [data-pick="${id}"]`).focus();
  }

  private draw(): void {
    const { part, wardrobe } = this;
    find('#purse').textContent = wardrobe.coins.toLocaleString('en');
    const wares = find('#wares');
    const { scrollTop } = wares;
    const missingPictures: (() => void)[] = [];
    wares.replaceChildren(radios(NAMES[part], WARES[part].map(({ id, name, price, colors, gift }) => {
      const button = make('button', 'card');
      const owned = wardrobe.has(part, id);
      const picture = make('i', 'picture');
      if (part === 'trail') picture.append(...sparks(colors));
      else missingPictures.push(() => { picture.style.backgroundImage = `url(${this.picture(part, { ...wardrobe.looks, [part]: id })})`; });
      const worn = wardrobe.looks[part] === id;
      button.append(picture, make('strong', '', name), make('span', owned || gift ? 'owned' : 'price', worn ? 'Wearing' : owned ? 'Yours' : gift ? 'Daily gift' : price.toLocaleString('en')));
      button.toggleAttribute('data-worn', worn);
      return { button, id, chosen: id === this.trying, pick: () => this.pick(id) };
    })));
    wares.scrollTop = scrollTop;
    // One in each frame, so the shop opens at once.
    const drawn = ++this.drawn;
    for (const picture of missingPictures) this.later(() => { if (drawn === this.drawn) picture(); });

    const { price, gift } = wareIn(part, this.trying);
    const buy = find<HTMLButtonElement>('#buy');
    const missing = price - wardrobe.coins;
    const owned = wardrobe.has(part, this.trying);
    buy.disabled = owned || missing > 0 || gift === true;
    buy.textContent = owned ? 'He is wearing it' : gift ? `Play ${WEEK} days in a row: ${this.inARow} of ${WEEK}` : missing > 0 ? `${missing.toLocaleString('en')} more ${missing === 1 ? 'coin' : 'coins'} needed` : `Buy for ${price.toLocaleString('en')} coins`;
  }
}

/** Sparks in the colours of a trail. */
const sparks = (colors: readonly number[]) => Array.from({ length: 11 }, (_, i) => {
  const spark = make('b');
  const [angle, far] = [i * 2.4, 12 + ((i * 7) % 11) * 2.4];
  spark.style.cssText = `left:${50 + Math.cos(angle) * far}%;top:${50 + Math.sin(angle) * far}%;--size:${7 + (i % 3) * 4}px;background:#${(colors[i % colors.length] ?? 0xffd447).toString(16).padStart(6, '0')}`;
  return spark;
});
