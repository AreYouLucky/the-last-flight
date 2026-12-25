import { NAME_HELP, boardConnected, cleanName } from './board.ts';
import { loadName, saveName } from './saves.ts';

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

/** Where the player picks or changes the name on the leaderboard. */
export class ProfileScreen {
  private readonly input = find<HTMLInputElement>('#profile-name');
  private readonly button = find<HTMLButtonElement>('#rename button');
  private readonly note = find('#rename-note');
  private readonly onRename: (name: string) => Promise<void>;
  /** Whether Back leads to the leaderboard. */
  fromBoard = false;

  constructor(onRename: (name: string) => Promise<void>) {
    this.onRename = onRename;
    find('#rename').addEventListener('submit', (event) => {
      event.preventDefault();
      void this.save();
    });
  }

  open(best: number, coins: number, fromBoard: boolean): void {
    this.fromBoard = fromBoard;
    this.input.value = loadName();
    this.note.textContent = !boardConnected ? '' : this.input.value ? 'Your flights save themselves.' : 'With a name, your flights save themselves.';
    find('#record').replaceChildren(...[['Best flight', `${best.toLocaleString('en')} points`], ['Coins', coins.toLocaleString('en')]].flatMap((line) => (
      line.map((text, i) => Object.assign(document.createElement(i ? 'dd' : 'dt'), { textContent: text }))
    )));
  }

  private async save(): Promise<void> {
    if (this.button.disabled) return;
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
      await this.onRename(name);
      this.note.textContent = `Saved. You play as ${name}.`;
    } catch (error) {
      console.warn(error);
      // The next flight he saves brings the new name along.
      saveName(name);
      this.note.textContent = `You play as ${name}. The leaderboard shows it after your next flight.`;
    }
    this.button.disabled = false;
  }
}
