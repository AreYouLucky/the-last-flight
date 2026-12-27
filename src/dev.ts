import { STAGES } from './config.ts';
import { BOSSES, BOSS_NAMES } from './flight/bosses.ts';
import type { Flight } from './flight/flight.ts';
import { POWERS, POWER_NAMES } from './flight/pickups.ts';
import { REALMS, REALM_NAMES, TWISTS, TWIST_NAMES } from './flight/portals.ts';

/** What the menu needs from the game. */
export interface Game {
  /** The flight he is on, or a new one if he is on the ground. */
  flying(): Flight;
}

/** A menu to start any boss, power or portal. main.ts only loads it during development: it isn't in the live game. */
export function addDevMenu({ flying }: Game): void {
  const style = document.createElement('style');
  style.textContent = `
    #dev { position: fixed; left: 0; top: 50%; z-index: 99; translate: 0 -50%; display: flex; align-items: center; font: 13px/1.2 system-ui, sans-serif; color: #fff; }
    #dev > button { writing-mode: vertical-rl; padding: 10px 3px; opacity: 0.55; }
    #dev button { min-width: 0; min-height: 0; border: 0; border-radius: 4px; background: #2b1c12; color: #fff; font: inherit; box-shadow: none; }
    #dev div { display: none; width: 268px; max-height: 80vh; overflow-y: auto; padding: 8px; background: rgb(20 12 6 / 0.92); border-radius: 0 6px 6px 0; }
    #dev[data-open] div { display: block; }
    #dev h3 { margin: 8px 0 4px; font: 600 13px system-ui, sans-serif; }
    #dev div button { margin: 2px; padding: 5px 7px; background: #6a4a30; }
  `;
  const menu = document.createElement('aside');
  menu.id = 'dev';
  const panel = document.createElement('div');
  const tab = document.createElement('button');
  tab.textContent = 'Dev';
  tab.addEventListener('click', () => {
    menu.toggleAttribute('data-open');
    tab.blur();
  });
  // Presses in here are not for steering.
  menu.addEventListener('pointerdown', (event) => event.stopPropagation());

  const group = <T>(title: string, items: readonly T[], name: (item: T) => string, run: (item: T, flight: Flight) => void) => {
    panel.append(Object.assign(document.createElement('h3'), { textContent: title }), ...items.map((item) => {
      const button = document.createElement('button');
      button.textContent = name(item);
      button.addEventListener('click', () => {
        run(item, flying());
        button.blur();
      });
      return button;
    }));
  };
  group('Bosses', BOSSES, (kind) => BOSS_NAMES[kind].name, (kind, flight) => flight.summon(kind));
  group('Portals', REALMS, (realm) => REALM_NAMES[realm], (realm, flight) => flight.openPortal({ realm, seed: Math.floor(Math.random() * 1e9) }));
  group('Special portals', TWISTS, (twist) => TWIST_NAMES[twist], (twist, flight) => flight.openPortal({
    realm: twist === 'glitch' ? 'glitch' : twist === 'time' ? 'past' : REALMS[Math.floor(Math.random() * REALMS.length)], seed: Math.floor(Math.random() * 1e9), twist,
  }));
  group('Power-ups', POWERS, (kind) => POWER_NAMES[kind].replace('!', ''), (kind, flight) => flight.grant(kind));
  group('Points', STAGES, ({ from }) => String(from), ({ from }, flight) => { flight.bonus = Math.max(flight.bonus, from); });
  group('Help', ['99 hearts', '3 fireworks'], (text) => text, (text, flight) => {
    if (text === '3 fireworks') flight.fireworks = 3;
    else flight.hearts = 99;
  });
  menu.append(panel, tab);
  document.head.append(style);
  document.body.append(menu);
}
