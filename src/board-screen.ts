import { type Entry, type Fast, NAME_HELP, bestFlights, bestToday, boardConnected, cleanName, fastestRushes, isMissing, renamePlayer, renameRusher, submitFlight } from './board.ts';
import { clock } from './clock.ts';
import { BOSSES } from './flight/bosses.ts';
import { hoursLeft, today } from './flight/daily.ts';
import type { Kit } from './flight/equipment.ts';
import { loadName, loadOnBoards, markOnBoard, playerId, saveName } from './saves.ts';
import { arrowKeys, wingsName } from './workshop-screen.ts';

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

/** 1st, 2nd, 3rd, 4th, 11th, 21st... */
export function ordinal(place: number): string {
  const lastTwo = place % 100;
  const ending = lastTwo >= 11 && lastTwo <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][place % 10] ?? 'th');
  return `${place}${ending}`;
}

export interface Result {
  points: number;
  metres: number;
  seconds: number;
  kit: Kit;
  /** The day of a daily flight, or null. */
  day: string | null;
  /** True for a boss rush. It only goes on the board if he beat them all. */
  rush: boolean;
}

export type BoardKind = 'all' | 'today' | 'rush';

/** How the daily flight works, and how long today's lasts. */
function dailyNote(): string {
  const hours = hoursLeft();
  return `The same course and the same gear for everyone. A new one in ${hours} ${hours === 1 ? 'hour' : 'hours'}.`;
}

/** The leaderboard, and the form that saves a flight to it. Who has a name doesn't need the form: their flights save themselves. */
export class BoardScreen {
  private readonly form = find<HTMLFormElement>('#save');
  private readonly input = find<HTMLInputElement>('#nickname');
  private readonly button = this.form.querySelector('button')!;
  private readonly note = find('#save-note');
  private readonly onRush: () => void;
  private result: Result | null = null;
  /** Counts requests, so a slow old answer can't replace a newer one. */
  private asked = 0;
  /** Which board it shows. */
  kind: BoardKind = 'all';

  /** `onRush` runs when the board of the boss rush opens. */
  constructor(onRush: () => void) {
    this.onRush = onRush;
    this.form.hidden = !boardConnected;
    this.input.value = loadName();
    this.form.addEventListener('submit', (event) => {
      event.preventDefault();
      void this.save();
    });
    const boards = find('#boards');
    for (const tab of boards.querySelectorAll('button')) tab.addEventListener('click', () => void this.open(tab.dataset.board as BoardKind));
    arrowKeys(boards, (tab) => void this.open(tab.dataset.board as BoardKind));
  }

  /** Saves the flight that just ended, or asks for a name first. Without a `result` there is nothing to save. */
  offer(result: Result | null): void {
    this.result = result;
    this.note.textContent = '';
    this.form.hidden = !boardConnected || !result || result.metres < 1;
    this.button.disabled = false;
    this.button.textContent = 'Save';
    this.input.value = loadName();
    const known = cleanName(this.input.value) !== null;
    this.askName(!known);
    if (known && !this.form.hidden) void this.save();
  }

  /** Shows the whole form, or only what became of the flight. */
  private askName(needed: boolean): void {
    this.input.hidden = !needed;
    this.button.hidden = !needed;
  }

  /** Changes the name of this player, also where it is on the leaderboard already. */
  async rename(name: string, kit: Kit): Promise<void> {
    const { all, day, rush } = loadOnBoards();
    const now = today();
    if (boardConnected) {
      await Promise.all([
        all ? renamePlayer(playerId(), name, kit, null) : null,
        day === now ? renamePlayer(playerId(), name, kit, day) : null,
        rush ? renameRusher(playerId(), name, kit) : null,
      ]);
    }
    saveName(name);
  }

  private async save(): Promise<void> {
    const { result } = this;
    if (!result || this.button.disabled) return;
    const name = cleanName(this.input.value);
    if (!name) {
      this.note.textContent = NAME_HELP;
      this.input.focus();
      return;
    }
    this.input.value = name;
    this.input.blur();
    this.button.disabled = true;
    this.note.textContent = 'Saving…';
    try {
      const place = await submitFlight({ player: playerId(), name, ...result });
      saveName(name);
      markOnBoard(result.rush ? { rush: true } : result.day ? { day: result.day } : { all: true });
      if (this.result !== result) return;
      this.askName(false);
      this.note.textContent = `Saved as ${name}. Your best ${result.rush ? 'time' : `flight${result.day ? ' today' : ''}`} is ${ordinal(place)}.`;
    } catch (error) {
      if (this.result !== result) return;
      this.button.disabled = false;
      this.button.hidden = false;
      this.button.textContent = 'Try again';
      const reason = error instanceof Error ? error.message : '';
      this.note.textContent = (result.day || result.rush) && isMissing(error) ? `The ${result.rush ? 'Boss Rush' : 'daily'} leaderboard isn’t ready yet.`
        : reason.includes('day_over') ? 'That day is over. Try today’s flight!'
        : reason.includes('too_busy')
        ? 'The leaderboard is busy. Try again in a minute.'
        : reason.includes('bad_name') ? this.badName() : 'Could not save. Check your connection and try again.';
    }
  }

  private badName(): string {
    this.askName(true);
    return NAME_HELP;
  }

  /** Loads the best flights, of all time or of today, or the fastest boss rushes. */
  async open(kind: BoardKind = 'all'): Promise<void> {
    this.kind = kind;
    const daily = kind === 'today';
    const rush = kind === 'rush';
    for (const tab of find('#boards').querySelectorAll('button')) {
      const chosen = tab.dataset.board === kind;
      tab.setAttribute('aria-selected', String(chosen));
      tab.tabIndex = chosen ? 0 : -1;
    }
    const day = today();
    const name = loadName();
    find('#playing-as').textContent = name ? `Playing as ${name} · Edit` : 'Choose your name';
    find('#playing-as').hidden = !boardConnected;
    find('#rush-faces').hidden = find('#rush-best').hidden = !rush;
    find('#daily-note').hidden = kind === 'all';
    find('#daily-note').textContent = daily ? dailyNote() : rush ? RUSH_NOTE : '';
    find('#board-fly').textContent = daily ? 'Fly today' : rush ? 'Start' : 'Fly';

    if (rush) this.onRush();

    const list = find('#flights');
    const note = find('#board-note');
    list.replaceChildren();
    if (!boardConnected) {
      note.textContent = 'The leaderboard isn’t connected yet.';
      return;
    }
    const asked = ++this.asked;
    note.textContent = 'Loading…';
    try {
      const lines = rush ? (await fastestRushes()).map(rushRow) : (await (daily ? bestToday(day) : bestFlights())).map(row);
      if (asked !== this.asked) return;
      note.textContent = lines.length > 0 ? '' : rush ? 'Nobody has beaten them all yet. Be the first!' : `No flights ${daily ? 'today' : 'yet'}. Be the first!`;
      list.replaceChildren(...lines);
    } catch (error) {
      if (asked === this.asked) note.textContent = kind !== 'all' && isMissing(error) ? `The ${rush ? 'Boss Rush' : 'daily'} leaderboard isn’t ready yet, but you can fly.` : 'Could not load the leaderboard. Check your connection and try again.';
    }
  }
}

const RUSH_NOTE = `All ${BOSSES.length} bosses in a row, with five hearts. The fastest time wins.`;

const row = ({ name, points, metres, wings }: Entry) => line(name, `${wings ? `${wingsName(wings)}, ` : ''}${metres.toLocaleString('en')} m`, points.toLocaleString('en'));
const rushRow = ({ name, seconds, wings }: Fast) => line(name, wingsName(wings), clock(Number(seconds)));

function line(name: string, about: string, score: string): HTMLElement {
  const line = document.createElement('li');
  for (const [tag, text] of [['strong', name], ['span', about], ['b', score]]) {
    const part = document.createElement(tag);
    part.textContent = text;
    line.append(part);
  }
  return line;
}
