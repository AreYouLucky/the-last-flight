import {
  CANVAS_COLORS, EQUIPMENT, type Kit, type Slot, TRIM_COLORS, itemIn, scoresOf,
} from './flight/equipment.ts';

type Tab = Slot | 'colours';

const TABS: Record<Tab, string> = { wings: 'Wings', engine: 'Engine', tail: 'Tail', head: 'Head', colours: 'Colours' };

const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;

export function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

/** Where the player picks his equipment. Calls `onChange` with the new kit after every pick. */
export class WorkshopScreen {
  private tab: Tab = 'wings';
  private kit: Kit;
  private readonly onChange: (kit: Kit) => void;

  constructor(kit: Kit, onChange: (kit: Kit) => void) {
    this.kit = kit;
    this.onChange = onChange;

    for (const tab of Object.keys(TABS) as Tab[]) {
      const button = make('button', 'tab', TABS[tab]);
      button.type = 'button';
      button.role = 'tab';
      button.dataset.tab = tab;
      button.setAttribute('aria-controls', 'items');
      button.addEventListener('click', () => this.open(tab));
      find('#slots').append(button);
    }
    arrowKeys(find('#slots'), (button) => this.open(button.dataset.tab as Tab));
    this.open('wings');
  }

  private open(tab: Tab): void {
    this.tab = tab;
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
    this.drawScores();
  }

  private list(slot: Slot): HTMLElement {
    return radios(TABS[slot], EQUIPMENT[slot].map((item) => {
      const button = make('button', 'item');
      button.append(make('strong', '', item.name), make('span', '', item.about));
      return { button, id: item.id, chosen: this.kit[slot] === item.id, pick: () => this.pick({ [slot]: item.id }) };
    }));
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

  private drawScores(): void {
    find('#scores').replaceChildren(...scoresOf(this.kit).map(({ name, score }) => {
      const row = make('div');
      const bar = make('dd');
      const difference = Math.round((score - 0.5) * 20);
      bar.style.setProperty('--score', `${score * 100}%`);
      bar.setAttribute('aria-label', difference === 0 ? 'normal' : `${Math.abs(difference)} ${difference > 0 ? 'better' : 'worse'} than normal`);
      row.append(make('dt', '', name), bar);
      return row;
    }));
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
