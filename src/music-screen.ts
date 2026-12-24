import { TRACKS, type Track } from './sound/tracks.ts';
import { make, radios } from './workshop-screen.ts';

const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;

/** Where the player picks the music. `onChange` finishes when the new track plays. */
export class MusicScreen {
  /** Null is the mix. */
  private chosen: Track | null;
  private readonly onChange: (track: Track | null) => Promise<void>;

  constructor(chosen: Track | null, onChange: (track: Track | null) => Promise<void>) {
    this.chosen = chosen;
    this.onChange = onChange;
    this.draw();
  }

  private async pick(track: Track | null): Promise<void> {
    this.chosen = track;
    this.draw();
    find(`#tracks [data-pick="${track?.id ?? 'mix'}"]`).focus();
    const note = find('#music-note');
    note.textContent = 'Loading…';
    let result = '';
    try {
      await this.onChange(track);
    } catch {
      result = 'Could not load this track. Check your connection and pick it again.';
    }
    if (this.chosen === track) note.textContent = result;
  }

  private draw(): void {
    find('#tracks').replaceChildren(radios('Music', [null, ...TRACKS].map((track) => {
      const button = make('button', 'item');
      const [name, about] = track ? [track.name, `${track.about}. By ${track.by}`] : ['Mix', 'Another track for every flight'];
      button.append(make('strong', '', name), make('span', '', about));
      return { button, id: track?.id ?? 'mix', chosen: track === this.chosen, pick: () => void this.pick(track) };
    })));
  }
}
