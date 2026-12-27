import { TUNING } from './config.ts';
import {
  CANVAS_COLORS, EQUIPMENT, type Item, type Kit, type Slot, TRIM_COLORS, costOf, heartsOf, improve, itemIn, levelOf, scoresOf,
} from './flight/equipment.ts';

type Tab = Slot | 'colours';

const TABS: Record<Tab, string> = { wings: 'Wings', engine: 'Engine', tail: 'Tail', head: 'Head', armor: 'Armor', part: 'Rare', colours: 'Paint' };

const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;

export function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

/** Where the player picks his equipment, and makes it better with coins. */
export class WorkshopScreen {
  private tab: Tab = 'wings';
  private kit: Kit;
  /** Armor or a rare part he looks at, but doesn't have yet. */
  private trying: string | null = null;
  private readonly purse: { coins: number };
  private readonly onChange: (kit: Kit) => void;
  private readonly onTry: (kit: Kit) => void;
  private readonly picture: (slot: Slot, kit: Kit) => string;
  private readonly onBuy: () => void;

  /** `onChange` gets the new kit after every pick, `onTry` a kit that is only for show. `picture` makes the picture of an item, and `onBuy` runs after he spent coins. */
  constructor(kit: Kit, purse: { coins: number }, onChange: (kit: Kit) => void, onTry: (kit: Kit) => void, picture: (slot: Slot, kit: Kit) => string, onBuy: () => void) {
    this.kit = kit;
    this.purse = purse;
    this.onChange = onChange;
    this.onTry = onTry;
    this.picture = picture;
    this.onBuy = onBuy;
    find('#upgrade').addEventListener('click', () => this.upgrade());

    for (const tab of Object.keys(TABS) as Tab[]) {
      const button = make('button', 'tab');
      button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#slot-${tab}" /></svg>${TABS[tab]}`;
      button.type = 'button';
      button.role = 'tab';
      button.dataset.tab = tab;
      button.setAttribute('aria-controls', 'items');
      button.addEventListener('click', () => this.open(tab));
      find('#slots').append(button);
    }
    arrowKeys(find('#slots'), (button) => this.open(button.dataset.tab as Tab));
  }

  /** Call it when the screen appears: he may have more coins now. */
  refresh(kit: Kit): void {
    this.kit = kit;
    this.trying = null;
    this.open(this.tab);
  }

  /** The item that the upgrade button is about. */
  private get chosen(): Item | null {
    return this.tab === 'colours' ? null : itemIn(this.tab, this.trying ?? this.kit[this.tab]);
  }

  private upgrade(): void {
    const { chosen: item, kit, purse } = this;
    const cost = item && costOf(kit, item);
    if (!item || !cost || cost > purse.coins) return;
    purse.coins -= cost;
    this.kit = improve(kit, item);
    if (this.trying) this.kit = { ...this.kit, armor: this.trying };
    this.trying = null;
    this.draw();
    this.onChange(this.kit);
    this.onBuy();
  }

  private open(tab: Tab): void {
    this.tab = tab;
    if (this.trying) {
      this.trying = null;
      this.onTry(this.kit);
    }
    for (const button of find('#slots').querySelectorAll<HTMLButtonElement>('button')) {
      const chosen = button.dataset.tab === tab;
      button.setAttribute('aria-selected', String(chosen));
      button.tabIndex = chosen ? 0 : -1;
    }
    this.draw();
  }

  private pick(change: Partial<Kit>): void {
    this.kit = { ...this.kit, ...change };
    this.draw();
    this.onChange(this.kit);
  }

  private draw(): void {
    const items = find('#items');
    // Keeps the keyboard's place when the list is drawn again.
    const focused = (document.activeElement as HTMLElement | null)?.dataset.pick;
    items.replaceChildren(
      ...(this.tab === 'colours'
        ? [this.colours('Canvas', 'canvas', CANVAS_COLORS), this.colours('Trim', 'trim', TRIM_COLORS)]
        : [this.list(this.tab)]),
    );
    if (focused) items.querySelector<HTMLElement>(`[data-pick="${focused}"]`)?.focus();
    this.drawDetails();
    this.drawScores();
  }

  /** What the chosen item does, and the button that buys it or makes it better. */
  private drawDetails(): void {
    const { chosen, kit, purse: { coins } } = this;
    find('#funds').textContent = coins.toLocaleString('en');
    find('#details').hidden = !chosen;
    if (!chosen) return;
    const level = levelOf(kit, chosen);
    const cost = costOf(kit, chosen);
    const missing = (cost ?? 0) - coins;
    const text = find('#details-text');
    text.replaceChildren(make('strong', '', chosen.name), chosen.about);
    if (chosen.found && level === 0) text.append(make('em', '', 'Win it in an ambush behind a portal.'));
    else if (missing > 0) text.append(make('em', 'missing', `${missing.toLocaleString('en')} more ${missing === 1 ? 'coin' : 'coins'} needed`));
    else if (cost !== null) text.append(make('em', '', level === 0 ? `+${chosen.hearts} ${chosen.hearts === 1 ? 'heart' : 'hearts'}` : `Next: ${chosen.upgrade[0].toLowerCase()}${chosen.upgrade.slice(1)}`));

    const button = find('#upgrade') as HTMLButtonElement;
    button.hidden = chosen.upgrade === '';
    button.disabled = cost === null || missing > 0;
    button.replaceChildren(make('strong', '', cost === null ? 'Best level' : level === 0 ? 'Buy' : `Level ${level + 1}`), ...(cost === null ? [] : [make('b', 'price', cost.toLocaleString('en'))]));
  }

  private list(slot: Slot): HTMLElement {
    const items = EQUIPMENT[slot];
    const group = radios(TABS[slot], items.map((item) => {
      const button = make('button', 'card');
      const level = levelOf(this.kit, item);
      const picture = make('i', 'picture');
      const image = this.picture(slot, { ...this.kit, [slot]: item.id });
      if (image) picture.style.backgroundImage = `url(${image})`;
      else picture.classList.add('nothing');
      button.append(picture, make('strong', '', item.name));
      if (level === 0 && item.found) {
        const lock = make('b', 'lock');
        lock.role = 'img';
        lock.ariaLabel = 'Not found yet';
        picture.append(lock);
      } else if (level === 0) button.append(make('span', 'price', item.price!.toLocaleString('en')));
      else if (item.upgrade !== '') {
        const dots = make('span', 'level');
        dots.role = 'img';
        dots.ariaLabel = `Level ${level}`;
        dots.append(...Array.from({ length: TUNING.upgrades.most }, (_, i) => make('b', i < level ? 'on' : '')));
        button.append(dots);
      }
      button.toggleAttribute('data-locked', level === 0);
      button.toggleAttribute('data-worn', this.kit[slot] === item.id);
      return {
        button, id: item.id, chosen: this.chosen === item,
        pick: () => {
          this.trying = level === 0 ? item.id : null;
          if (level > 0) this.pick({ [slot]: item.id });
          else {
            this.draw();
            this.onTry({ ...this.kit, [slot]: item.id });
          }
        },
      };
    }));
    group.style.setProperty('--across', String(items.length === 4 ? 4 : 3));
    return group;
  }

  private colours(name: string, part: 'canvas' | 'trim', colors: readonly number[]): HTMLElement {
    const row = make('div', 'colours');
    row.append(make('strong', '', name), radios(`${name} colour`, colors.map((color, i) => {
      const button = make('button', 'swatch');
      button.style.setProperty('--color', `#${color.toString(16).padStart(6, '0')}`);
      button.setAttribute('aria-label', `${name} colour ${i + 1}`);
      return { button, id: `${part}${i}`, chosen: this.kit[part] === i, pick: () => this.pick({ [part]: i }) };
    })));
    return row;
  }

  /** What he would fly with after the button is pressed, or with the thing he only looks at. */
  private get next(): Kit {
    const { chosen, kit, tab } = this;
    if (!chosen || tab === 'colours') return kit;
    if (this.trying) return { ...(chosen.price ? improve(kit, chosen) : kit), [tab]: this.trying };
    return costOf(kit, chosen) === null ? kit : improve(kit, chosen);
  }

  /** How he flies now. The end of each bar shows what would change: green is better, and red is worse. */
  private drawScores(): void {
    const { kit, next } = this;
    const then = scoresOf(next);
    const rows = scoresOf(kit).map(({ name, score }, i) => {
      const row = make('div');
      const bar = make('dd');
      const change = then[i].score - score;
      bar.style.setProperty('--score', `${Math.min(score, then[i].score) * 100}%`);
      bar.style.setProperty('--next', `${Math.max(score, then[i].score) * 100}%`);
      if (Math.abs(change) > 0.004) bar.dataset.change = change > 0 ? 'better' : 'worse';
      const difference = Math.round((score - 0.5) * 20);
      bar.setAttribute('aria-label', difference === 0 ? 'normal' : `${Math.abs(difference)} ${difference > 0 ? 'better' : 'worse'} than normal`);
      row.append(make('dt', '', name), bar);
      return row;
    });
    const hearts = make('div', 'lives');
    const more = heartsOf(next) - heartsOf(kit);
    const count = make('dd', '', String(TUNING.hearts.first + heartsOf(kit)));
    if (more !== 0) count.append(make('em', more > 0 ? '' : 'missing', `${more > 0 ? '+' : '−'}${Math.abs(more)}`));
    hearts.append(make('dt', '', 'Hearts'), count);
    find('#scores').replaceChildren(...rows, hearts);
  }
}

interface Choice {
  button: HTMLButtonElement;
  id: string;
  chosen: boolean;
  pick: () => void;
}

export function radios(label: string, choices: Choice[]): HTMLElement {
  const group = make('div', 'choices');
  group.role = 'radiogroup';
  group.setAttribute('aria-label', label);
  for (const { button, id, chosen, pick } of choices) {
    button.type = 'button';
    button.role = 'radio';
    button.dataset.pick = id;
    button.ariaChecked = String(chosen);
    button.tabIndex = chosen ? 0 : -1;
    button.addEventListener('click', pick);
    group.append(button);
  }
  arrowKeys(group, (button) => button.click());
  return group;
}

/** Lets the arrow keys move between the buttons of a group. */
export function arrowKeys(group: HTMLElement, choose: (button: HTMLButtonElement) => void): void {
  group.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const buttons = [...group.querySelectorAll('button')];
    const next = buttons[(buttons.indexOf(event.target as HTMLButtonElement) + step + buttons.length) % buttons.length];
    next.focus();
    choose(next);
  });
}

export const wingsName = (id: string) => itemIn('wings', id).name;
