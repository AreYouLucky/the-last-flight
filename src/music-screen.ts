import { TRACKS, type Track } from './sound/tracks.ts';
import { make, radios } from './workshop-screen.ts';

const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;

/** Where the player picks the music. `onChange` finishes when the new track plays. */
export class MusicScreen {
  private chosen: Track;
  private readonly onChange: (track: Track) => Promise<void>;

  constructor(chosen: Track, onChange: (track: Track) => Promise<void>) {
    this.chosen = chosen;
    this.onChange = onChange;
    this.draw();
  }

  private async pick(track: Track): Promise<void> {
    this.chosen = track;
    this.draw();
    find(`#tracks [data-pick="${track.id}"]`).focus();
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
    find('#tracks').replaceChildren(radios('Music', TRACKS.map((track) => {
      const button = make('button', 'item');
      button.append(make('strong', '', track.name), make('span', '', `${track.about}. By ${track.by}`));
      return { button, id: track.id, chosen: track === this.chosen, pick: () => void this.pick(track) };
    })));
  }
}
