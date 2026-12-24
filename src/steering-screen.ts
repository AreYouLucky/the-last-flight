import { SENSITIVITIES, STEERINGS, type Steering } from './steering.ts';
import { make, radios } from './workshop-screen.ts';

/** Where the player picks how to steer, and how sensitively: on its own screen and in the settings of the pause menu. */
export class SteeringScreen {
  private chosen: Steering;
  private readonly onChange: (steering: Steering) => Promise<string>;

  /** `onChange` finishes with what went wrong, or ''. */
  constructor(
    chosen: Steering, onChange: (steering: Steering) => Promise<string>,
    sensitivity: number, onSensitivity: (sensitivity: number) => void,
  ) {
    this.chosen = chosen;
    this.onChange = onChange;
    this.draw();
    const sliders = document.querySelectorAll<HTMLInputElement>('.sensitivity input');
    const set = (value: number) => {
      for (const slider of sliders) {
        slider.value = String(value);
        slider.ariaValueText = SENSITIVITIES[value];
        slider.parentElement!.querySelector('b')!.textContent = SENSITIVITIES[value];
      }
    };
    set(sensitivity);
    for (const slider of sliders) {
      slider.max = String(SENSITIVITIES.length - 1);
      slider.addEventListener('input', () => {
        set(Number(slider.value));
        onSensitivity(Number(slider.value));
      });
    }
  }

  private async pick(steering: Steering, place: HTMLElement): Promise<void> {
    this.chosen = steering;
    this.draw();
    place.querySelector<HTMLElement>(`[data-pick="${steering}"]`)?.focus();
    const problem = await this.onChange(steering);
    if (problem && this.chosen === steering) this.note(problem);
  }

  private note(text: string): void {
    for (const note of document.querySelectorAll('.steering-note')) note.textContent = text;
  }

  private draw(): void {
    for (const place of document.querySelectorAll<HTMLElement>('.steerings')) {
      place.replaceChildren(radios('Steering', STEERINGS.map(({ id, name }) => {
        const button = make('button', 'item');
        button.append(make('strong', '', name));
        return { button, id, chosen: id === this.chosen, pick: () => void this.pick(id, place) };
      })));
    }
    this.note(STEERINGS.find(({ id }) => id === this.chosen)!.about);
  }
}
