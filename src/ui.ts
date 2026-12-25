import { COFFEE_URL, GAME_TITLE, TUNING } from './config.ts';
import { BOSS_NAMES } from './flight/bosses.ts';
import { REALM_NAMES } from './flight/portals.ts';
import { epitaph } from './flight/deaths.ts';
import type { Direction, Flight, Happening } from './flight/flight.ts';
import { GIFT_NAMES, type Gift } from './flight/gifts.ts';
import { type Mission, type Missions, missionText } from './flight/missions.ts';
import { CARRIED, TIMED, type Timed, isPower } from './flight/pickups.ts';
import { type Conditions, type Sky, isWild } from './flight/weather.ts';
import { Follow, leanInto, reachOf, type Steering, Swipe, Tilt } from './steering.ts';

const SKY_NAMES: Record<Sky, string> = {
  clear: '', wind: 'Wind', rain: 'Rain', fog: 'Fog', storm: 'Storm', snow: 'Snow', sand: 'Sandstorm',
};

const GAINS: Record<Happening['kind'], string> = {
  coin: '', gush: 'Wind gush!', smash: 'Smash!', firework: 'Firework!', fire: '',
  push: 'Push all!', clone: 'Clones!', rebirth: '+1 heart', hurt: 'Ouch!', strike: '',
  swap: 'A clone takes over!', close: 'Close call!', debut: '', weather: '',
  won: '', place: '', home: '', stage: '', pop: '', freeze: '',
  slow: 'Slow motion!', magnet: 'Coin magnet!', golden: 'Double points!', tiny: 'Tiny chicken!', corn: 'Corn cannon!', sword: 'Sword!', shield: 'Shield!', slash: 'Slash!', guard: '', lantern: 'Lantern!',
  wound: 'Direct hit!', choose: '', gift: '', portal: '', warp: '', back: 'Welcome back!',
};

/** What makes him stronger. */
export const isStrong = (kind: Happening['kind']) => isPower(kind) || kind === 'firework';

/** What is shown while each power lasts. */
const LASTING: Record<Timed, string> = {
  slow: 'Slow', magnet: 'Magnet', golden: 'Double points', tiny: 'Tiny', corn: 'Corn', lantern: 'Lantern',
};

export type Screen = 'story' | 'title' | 'workshop' | 'board' | 'music' | 'steering' | 'more' | 'shop' | 'missions' | 'profile' | 'ending' | 'flying' | 'paused' | 'ready' | 'crashed' | 'over';

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

function write(selector: string, text: string): void {
  const element = find(selector);
  if (element.textContent !== text) element.textContent = text;
}

/** Plays an element's animation again from the start. */
function restart(element: HTMLElement): void {
  for (const animation of element.getAnimations()) {
    animation.cancel();
    animation.play();
  }
}

/** The words and buttons on top of the 3D picture. */
export const ui = {
  app: find('#app'),
  canvas: find<HTMLCanvasElement>('#view'),
  replay: find<HTMLButtonElement>('#replay'),
  skip: find<HTMLButtonElement>('#skip'),
  picture: find<HTMLCanvasElement>('#picture'),
  share: find<HTMLButtonElement>('#share'),
  fire: find<HTMLButtonElement>('#fire'),
  level: find<HTMLButtonElement>('#level'),
  sound: find<HTMLButtonElement>('#sound'),
  full: find<HTMLButtonElement>('#full'),
  resume: find<HTMLButtonElement>('#resume'),
  menuFull: find<HTMLButtonElement>('#menu-full'),
  carried: { sword: find<HTMLButtonElement>('#sword'), shield: find<HTMLButtonElement>('#shield') },

  setup(): void {
    document.title = GAME_TITLE;
    find('#name').textContent = GAME_TITLE;
    for (const link of document.querySelectorAll<HTMLAnchorElement>('.coffee')) {
      if (COFFEE_URL) link.href = COFFEE_URL;
      else link.remove();
    }
  },
  show(screen: Screen): void {
    this.app.dataset.screen = screen;
    if (screen !== 'crashed') write('#gain', '');
    write('#alert', '');
    write('#power', '');
    find('#sky').removeAttribute('data-new');
    find('#finished').replaceChildren();
    write('#count', '');
  },
  caption(text: string): void {
    const caption = find('#caption');
    if (caption.textContent === text) return;
    caption.textContent = text;
    restart(caption);
  },
  /** Names the weather, and which way the wind pushes. */
  sky({ sky, push }: Conditions): void {
    const windy = Math.abs(push) > 1.2;
    const text = SKY_NAMES[sky] + (windy ? (push > 0 ? ', pushing right' : ', pushing left') : '');
    const label = find('#sky');
    if (label.hasAttribute('data-new')) return;
    if (label.textContent !== (SKY_NAMES[sky] && text)) label.textContent = SKY_NAMES[sky] && text;
  },
  /** Calls out a new danger, or something `good`. */
  alert(text: string, good = false): void {
    write('#alert', text);
    find('#alert').toggleAttribute('data-good', good);
    restart(find('#alert'));
  },
  /** Calls out a change in the weather, in its own label. After a moment `sky` goes on there. */
  weather(sky: Sky): void {
    const label = find('#sky');
    label.toggleAttribute('data-new', sky !== 'clear');
    if (sky === 'clear') return;
    label.textContent = `${SKY_NAMES[sky]}!${isWild(sky) ? ` Coins ×${TUNING.wildCoins}` : ''}`;
    label.onanimationend = () => label.removeAttribute('data-new');
    restart(label);
  },
  /** The three missions, on every screen that lists them. */
  missions(missions: Missions): void {
    for (const list of document.querySelectorAll('.goals')) {
      list.replaceChildren(...missions.active.map((mission) => {
        const line = document.createElement('li');
        const text = document.createElement('span');
        text.textContent = missionText(mission);
        const progress = document.createElement('b');
        progress.textContent = `${mission.have.toLocaleString('en')} / ${mission.need.toLocaleString('en')}`;
        line.style.setProperty('--done', `${(mission.have / mission.need) * 100}%`);
        line.append(text, progress);
        return line;
      }));
    }
    const { total, reward } = missions;
    write('#missions-note', `${total === 0 ? '' : `${total} done. `}The next one earns ${reward} coins for the shop.`);
  },
  /** A small badge for a finished mission. Which one it was is on the score screen. */
  finished(mission: Mission, reward: number): void {
    const badge = find('#finished');
    badge.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-board" /></svg><b></b><span></span>';
    badge.querySelector('b')!.textContent = `+${reward}`;
    badge.querySelector('span')!.textContent = ` coins. Mission done: ${missionText(mission)}`;
    restart(badge);
  },
  /** What is shown at the start of a flight: how to steer if that is new, or else his missions. */
  takeOff(hint: string): void {
    write('#hint', hint);
    find('#goals').hidden = hint !== '';
    restart(find('#hint'));
    restart(find('#goals'));
  },
  get settingsOpen(): boolean {
    return !find('#settings').hidden;
  },
  /** Shows the settings in the pause menu, or the menu itself. */
  settings(open: boolean): void {
    find('#menu').hidden = open;
    find('#settings').hidden = !open;
    write('#paused-title', open ? 'Settings' : 'Paused');
    find(open ? '#settings-back' : '#resume').focus();
  },
  /** After a pause they would only be in the way. */
  clearTakeOff(): void {
    write('#hint', '');
    find('#goals').hidden = true;
  },
  /** The ending can be watched again once he has been there. */
  endingSeen(seen: boolean): void {
    find('#to-ending').hidden = !seen;
  },
  /** Shows the countdown. True if the number is new. */
  count(number: number): boolean {
    if (find('#count').textContent === String(number)) return false;
    write('#count', String(number));
    restart(find('#count'));
    return true;
  },
  /** Coins of a flight, and the missions he finished in it. */
  earned(coins: number, purse: number, completed: string[]): void {
    write('#completed', completed.length === 0 ? '' : `${completed.length === 1 ? 'Mission' : 'Missions'} done: ${completed.join(' · ')}`);
    write('#earned', `+${coins.toLocaleString('en')} ${coins === 1 ? 'coin' : 'coins'}, ${purse.toLocaleString('en')} in all`);
  },
  /** The numbers at the top, and the firework button. */
  score({ points, metres, fireworks, boost, clones, sides, hearts, carries, shield, boss, frozen, worth, powers, combo, times, missed, gates, gate, warp, away }: Flight): void {
    // From the second close call on. It fades with each obstacle he passes without one.
    write('#combo', combo > 1 ? `Combo ×${times}` : '');
    write('#warp', warp ? `${REALM_NAMES[warp.realm]}, ${Math.max(1, Math.ceil(away))} s` : '');
    find('#combo').style.setProperty('--left', String(1 - missed / TUNING.combo.misses));
    for (const power of TIMED) write(`#${power}`, powers[power] > 0 ? `${LASTING[power]}, ${Math.ceil(powers[power])} s` : '');
    this.app.toggleAttribute('data-slow', powers.slow > 0);
    write('#points', points.toLocaleString('en'));
    write('#metres', `${metres.toLocaleString('en')} m${worth > 1 ? ` · Points ×${worth}` : ''}`);
    write('#fireworks', String(fireworks));
    write('#clones', clones > 0 ? `${sides.length} ${sides.length === 1 ? 'clone' : 'clones'}, ${Math.ceil(clones)} s` : '');
    write('#boss', boss ? `${boss.kind === 'eagle' && boss.count > 1 ? 'Eagles' : BOSS_NAMES[boss.kind].name}: ${boss.left} to go` : '');
    this.app.toggleAttribute('data-furious', boss?.furious ?? false);
    this.app.toggleAttribute('data-frozen', frozen > 0);
    const row = find('#hearts');
    if (row.childElementCount !== hearts) {
      row.replaceChildren(...Array.from({ length: hearts }, () => document.createElement('i')));
      row.ariaLabel = `${hearts} ${hearts === 1 ? 'heart' : 'hearts'}`;
      restart(row);
    }
    this.choice(gates?.gates, gate);
    write('#guard', shield > 0 ? `Shield, ${Math.ceil(shield)} s` : '');
    for (const kind of CARRIED) {
      // Only there when he has one, so it isn't in the way.
      const button = this.carried[kind];
      button.hidden = carries[kind] === 0;
      write(`#${kind}s`, carries[kind] > 1 ? String(carries[kind]) : '');
    }
    find<HTMLButtonElement>('#fire').dataset.state = boost > 0 ? 'burning' : fireworks > 0 ? 'ready' : 'empty';
  },
  /** Fades from white and a colour, on his way to another world or back. */
  flash(color: number): void {
    const flash = find('#flash');
    flash.style.setProperty('--flash', `#${color.toString(16).padStart(6, '0')}`);
    flash.toggleAttribute('data-on', true);
    restart(flash);
  },
  /** What is in the three gates in front of him, with the one he is heading for lit up. */
  choice(gifts: Gift[] | undefined, heading: number): void {
    const row = find('#choice');
    row.hidden = !gifts;
    gifts?.forEach((gift, i) => {
      const chip = row.querySelectorAll('p')[i];
      if (chip.textContent !== GIFT_NAMES[gift]) chip.textContent = GIFT_NAMES[gift];
      chip.toggleAttribute('data-chosen', i === heading);
    });
  },
  /** Briefly shows what he just got. */
  /** A big label for what he took from a gate. */
  gift(text: string): void {
    find('#power').dataset.kind = 'gift';
    write('#power', text);
    restart(find('#power'));
  },
  gain({ kind, points, times = 1 }: Happening): void {
    const text = [points > 0 ? `+${points}` : '', times > 1 ? `Close call ×${times}!` : GAINS[kind]].join(' ').trim();
    if (!text) return;
    // A power gets a banner of its own, that the next coin can't replace.
    const place = isStrong(kind) ? '#power' : '#gain';
    if (isStrong(kind)) find(place).dataset.kind = kind;
    write(place, text);
    restart(find(place));
  },
  /** The end of a flight. `best` is the most points so far, this flight included. */
  result({ points, metres, crashed, cause, daily }: Flight, best: number, isBest: boolean): void {
    write('#result', points.toLocaleString('en'));
    write('#tally', `points · ${metres.toLocaleString('en')} m${isBest || best === 0 ? '' : ` · Best${daily ? ' today' : ''} ${best.toLocaleString('en')}`}`);
    write('#verdict', isBest ? (daily ? 'Your best flight today!' : 'Your best flight yet!') : crashed ? '' : 'He turned round and flew home.');
    find('#death').hidden = cause === null;
    if (!cause) return;
    const { title, joke } = epitaph(cause);
    write('#cause', title);
    write('#joke', joke);
    this.share.lastChild!.textContent = 'Share';
  },
};

const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1],
  KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, 1], KeyS: [0, -1],
};

/** Every way to steer: swiping, tilting, the direction buttons and the keyboard. */
export class Controls {
  private readonly keys = new Set<string>();
  private readonly pad = find('#pad');
  private readonly stick = find('#stick');
  private readonly swipe = new Swipe();
  private readonly follow = new Follow();
  private readonly tilt = new Tilt();
  private touch: { id: number; x: number; y: number } | null = null;

  /** `onDirection` runs on each new direction press, `onConfirm` on Space or Enter. */
  constructor(onDirection: () => void, onConfirm: () => void) {
    window.addEventListener('keydown', (event) => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code in KEYS && !(event.target as HTMLElement).closest?.('[role=tablist], [role=radiogroup]')) {
        event.preventDefault();
        this.keys.add(event.code);
        this.paint();
        if (!event.repeat) onDirection();
      } else if ((event.code === 'Space' || event.code === 'Enter') && !(event.target as HTMLElement).closest?.('button, a')) {
        event.preventDefault();
        if (!event.repeat) onConfirm();
      }
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
      this.paint();
    });
    window.addEventListener('blur', () => this.release());

    this.pad.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (this.touch) return;
      this.touch = { id: event.pointerId, x: 0, y: 0 };
      this.aim(event);
      onDirection();
      // Keeps hold of the thumb when it slides off the buttons.
      try {
        this.pad.setPointerCapture(event.pointerId);
      } catch {
        // The press has already ended.
      }
    });
    this.pad.addEventListener('pointermove', (event) => {
      if (event.pointerId === this.touch?.id) this.aim(event);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      this.pad.addEventListener(type, (event) => {
        if (event.pointerId !== this.touch?.id) return;
        this.touch = null;
        this.paint();
      });
    }
    this.pad.addEventListener('contextmenu', (event) => event.preventDefault());

    ui.app.addEventListener('pointerdown', (event) => {
      const { screen } = ui.app.dataset;
      if (event.pointerType === 'mouse' || (screen !== 'flying' && screen !== 'ready')) return;
      if ((event.target as HTMLElement).closest('button, a, #pad')) return;
      this.finger.press(event.pointerId, event.clientX, event.clientY, performance.now());
      this.paintStick(event);
    });
    window.addEventListener('pointermove', (event) => {
      this.finger.move(event.pointerId, event.clientX, event.clientY);
      this.paintStick(event);
    });
    for (const type of ['pointerup', 'pointercancel'] as const) {
      window.addEventListener(type, (event) => {
        this.finger.release(event.pointerId, performance.now());
        this.paintStick(event);
      });
    }
  }

  /** Changes how to steer. Call it from a tap. Finishes with what went wrong, or ''. */
  async use(steering: Steering): Promise<string> {
    if (steering !== ui.app.dataset.steering) this.release();
    ui.app.dataset.steering = steering;
    if (steering === 'tilt') return this.tilt.start();
    this.tilt.stop();
    return '';
  }

  /** How little it takes to turn fully by swiping or tilting. */
  set sensitivity(sensitivity: number) {
    const reach = reachOf(sensitivity);
    this.swipe.reach = reach;
    this.follow.reach = reach;
    this.tilt.reach = reach;
    // The ring shows how far a full turn is.
    this.stick.style.setProperty('--full', `${this.swipe.full}px`);
  }

  /** At take-off: however the phone is held now is level flight, and so is where he is. */
  level(): void {
    this.tilt.level();
    this.follow.level();
  }

  /** What a finger on the screen does. */
  private get finger(): Swipe | Follow {
    return ui.app.dataset.steering === 'follow' ? this.follow : this.swipe;
  }

  /** How to steer him now. */
  steer(flight: Flight): Direction {
    if (this.finger === this.follow && !this.touch && this.keys.size === 0) return this.follow.steer(flight);
    this.follow.level();
    const { direction } = this;
    return this.tilts ? leanInto(direction, flight) : direction;
  }

  /** True while nothing but the phone's tilt steers him. */
  private get tilts(): boolean {
    const { x, y } = this.swipe.direction(performance.now());
    return this.tilt.works && !this.touch && this.keys.size === 0 && !this.swipe.start && x === 0 && y === 0;
  }

  /** The wind threw him, or a clone took his place: he isn't led back to where he was. */
  carried(): void {
    this.follow.level();
  }

  get direction(): Direction {
    let { x, y } = this.tilt.direction;
    const swiped = this.swipe.direction(performance.now());
    // A finger on the screen counts for more than how the phone is held.
    if (this.swipe.start || swiped.x !== 0 || swiped.y !== 0) ({ x, y } = swiped);
    if (this.touch) ({ x, y } = this.touch);
    for (const code of this.keys) {
      x += KEYS[code][0];
      y += KEYS[code][1];
    }
    const limit = (value: number) => Math.min(1, Math.max(-1, value));
    return { x: limit(x), y: limit(y) };
  }

  /** Turns the thumb's place on the pad into one of eight directions. */
  private aim(event: PointerEvent): void {
    if (!this.touch) return;
    const { left, top, width, height } = this.pad.getBoundingClientRect();
    const x = (event.clientX - left) / width - 0.5;
    const y = 0.5 - (event.clientY - top) / height;
    const away = Math.hypot(x, y);
    // 0.38 splits the circle evenly into eight.
    const lean = (value: number) => (away < 0.07 || Math.abs(value) / away < 0.38 ? 0 : Math.sign(value));
    this.touch.x = lean(x);
    this.touch.y = lean(y);
    this.paint();
  }

  private release(): void {
    this.keys.clear();
    this.touch = null;
    this.swipe.stop();
    this.follow.stop();
    this.stick.hidden = true;
    this.paint();
  }

  private paint(): void {
    const { x, y } = this.direction;
    this.pad.dataset.x = String(Math.sign(x));
    this.pad.dataset.y = String(Math.sign(y));
  }

  /** A faint ring where the finger landed, with a dot under the finger. */
  private paintStick(finger: PointerEvent): void {
    const { start } = this.finger;
    this.stick.hidden = !start;
    if (!start) return;
    // Another finger, such as the one on the firework button, doesn't count.
    if (!this.finger.holds(finger.pointerId)) return;
    this.stick.style.translate = `${start.x}px ${start.y}px`;
    this.stick.style.setProperty('--dx', `${finger.clientX - start.x}px`);
    this.stick.style.setProperty('--dy', `${finger.clientY - start.y}px`);
  }
}
