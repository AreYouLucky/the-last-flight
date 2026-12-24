import { type Looks, PARTS, type Part, WARES, type Wardrobe, wareIn } from './flight/looks.ts';
import { arrowKeys, make, radios } from './workshop-screen.ts';

const NAMES: Record<Part, string> = { hat: 'Hats', feathers: 'Feathers', trail: 'Trails' };

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

/** Where coins buy looks. Everything can be tried on first. */
export class ShopScreen {
  part: Part = 'hat';
  private trying: string;
  private readonly wardrobe: Wardrobe;
  private readonly onTry: (looks: Looks) => void;
  private readonly onBuy: (bought: boolean) => void;

  /** `onTry` runs when he should look different, `onBuy` after something was `bought` or put on. */
  constructor(wardrobe: Wardrobe, onTry: (looks: Looks) => void, onBuy: (bought: boolean) => void) {
    this.wardrobe = wardrobe;
    this.onTry = onTry;
    this.onBuy = onBuy;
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
    find('#wares').replaceChildren(radios(NAMES[part], WARES[part].map(({ id, name, price, colors }) => {
      const button = make('button', 'item ware');
      const label = make('strong', '', name);
      const owned = wardrobe.has(part, id);
      button.append(label, make('span', owned ? '' : 'price', owned ? 'Yours' : price.toLocaleString('en')));
      if (colors.length > 0) {
        const dots = make('i', 'dots');
        dots.append(...(part === 'feathers' ? colors.filter((_, i) => i !== 1) : colors).slice(0, 4).map((color) => {
          const dot = make('b');
          dot.style.background = `#${color.toString(16).padStart(6, '0')}`;
          return dot;
        }));
        button.append(dots);
      }
      return { button, id, chosen: id === this.trying, pick: () => this.pick(id) };
    })));

    const { price } = wareIn(part, this.trying);
    const buy = find<HTMLButtonElement>('#buy');
    const missing = price - wardrobe.coins;
    buy.hidden = wardrobe.has(part, this.trying);
    buy.disabled = missing > 0;
    buy.textContent = missing > 0 ? `${missing.toLocaleString('en')} more ${missing === 1 ? 'coin' : 'coins'} needed` : `Buy for ${price.toLocaleString('en')} coins`;
  }
}
