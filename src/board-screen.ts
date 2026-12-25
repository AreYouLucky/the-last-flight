import { type Entry, NAME_HELP, bestFlights, bestToday, boardConnected, cleanName, isMissing, renamePlayer, submitFlight } from './board.ts';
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
}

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
  private result: Result | null = null;
  /** Counts requests, so a slow old answer can't replace a newer one. */
  private asked = 0;
  /** True while it shows today's flights. */
  daily = false;

  constructor() {
    this.form.hidden = !boardConnected;
    this.input.value = loadName();
    this.form.addEventListener('submit', (event) => {
      event.preventDefault();
      void this.save();
    });
    const boards = find('#boards');
    for (const tab of boards.querySelectorAll('button')) tab.addEventListener('click', () => void this.open(tab.dataset.board === 'today'));
    arrowKeys(boards, (tab) => void this.open(tab.dataset.board === 'today'));
  }

  /** Saves the flight that just ended, or asks for a name first. */
  offer(result: Result): void {
    this.result = result;
    this.note.textContent = '';
    this.form.hidden = !boardConnected || result.metres < 1;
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
    const { all, day } = loadOnBoards();
    const now = today();
    if (boardConnected) {
      await Promise.all([
        all ? renamePlayer(playerId(), name, kit, null) : null,
        day === now ? renamePlayer(playerId(), name, kit, day) : null,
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
      markOnBoard(result.day);
      if (this.result !== result) return;
      this.askName(false);
      this.note.textContent = `Saved as ${name}. Your best flight${result.day ? ' today' : ''} is ${ordinal(place)}.`;
    } catch (error) {
      if (this.result !== result) return;
      this.button.disabled = false;
      this.button.hidden = false;
      this.button.textContent = 'Try again';
      const reason = error instanceof Error ? error.message : '';
      this.note.textContent = result.day && isMissing(error) ? 'The daily leaderboard isn’t ready yet.'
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

  /** Loads the best flights, of all time or of today. */
  async open(daily = false): Promise<void> {
    this.daily = daily;
    for (const tab of find('#boards').querySelectorAll('button')) {
      const chosen = (tab.dataset.board === 'today') === daily;
      tab.setAttribute('aria-selected', String(chosen));
      tab.tabIndex = chosen ? 0 : -1;
    }
    const day = today();
    const name = loadName();
    find('#playing-as').textContent = name ? `Playing as ${name} · Edit` : 'Choose your name';
    find('#playing-as').hidden = !boardConnected;
    find('#daily-note').hidden = !daily;
    find('#daily-note').textContent = daily ? dailyNote() : '';
    find('#board-fly').textContent = daily ? 'Fly today' : 'Fly';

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
      const entries = await (daily ? bestToday(day) : bestFlights());
      if (asked !== this.asked) return;
      note.textContent = entries.length === 0 ? `No flights ${daily ? 'today' : 'yet'}. Be the first!` : '';
      list.replaceChildren(...entries.map(row));
    } catch (error) {
      if (asked === this.asked) note.textContent = daily && isMissing(error) ? 'The daily leaderboard isn’t ready yet, but you can fly.' : 'Could not load the leaderboard. Check your connection and try again.';
    }
  }
}

function row({ name, points, metres, wings }: Entry): HTMLElement {
  const line = document.createElement('li');
  for (const [tag, text] of [['strong', name], ['span', `${wings ? `${wingsName(wings)}, ` : ''}${metres.toLocaleString('en')} m`], ['b', points.toLocaleString('en')]]) {
    const part = document.createElement(tag);
    part.textContent = text;
    line.append(part);
  }
  return line;
}
