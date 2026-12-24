import type { Direction } from './flight/flight.ts';

export const STEERINGS = [
  { id: 'swipe', name: 'Swipe', about: 'Slide a finger anywhere on the screen. The further you slide, the harder he turns.' },
  { id: 'tilt', name: 'Tilt', about: 'Lean the phone left or right. Tip the top edge up to climb, down to dive.' },
  { id: 'buttons', name: 'Buttons', about: 'Press the round direction buttons. Swiping works too.' },
] as const;
export type Steering = (typeof STEERINGS)[number]['id'];

const HINTS: Record<Steering, string> = {
  swipe: 'Swipe and hold anywhere to steer. Fly through the gaps!',
  tilt: 'Tilt your phone to steer. Fly through the gaps!',
  buttons: 'Hold a direction to steer. Fly through the gaps!',
};
export const hintFor = (steering: Steering) => HINTS[steering];

/** How far to slide or lean for a full turn, compared with normal. The most sensitive needs the least. */
const REACHES = [1.7, 1.3, 1, 0.75, 0.55];
export const SENSITIVITIES = ['Very low', 'Low', 'Normal', 'High', 'Very high'] as const;
/** A place in `SENSITIVITIES`. */
export const NORMAL = 2;
export const reachOf = (sensitivity: number) => REACHES[sensitivity] ?? 1;

/** Steers more the further `value` goes: nothing up to `still`, everything from `full` on. */
export function lean(value: number, still: number, full: number): number {
  const amount = Math.min(1, Math.max(0, (Math.abs(value) - still) / (full - still)));
  return amount === 0 ? 0 : Math.sign(value) * amount;
}

/** Pixels a finger moves before he turns at all, and before he turns fully. */
const SWIPE = { still: 7, full: 52 };
/** A swipe let go within this many milliseconds is a flick, which carries on a little. */
const FLICK = { within: 260, carriesOn: 260 };

/** A finger anywhere on the screen, as a joystick that starts where the finger lands. */
export class Swipe {
  /** See `reachOf`. */
  reach = 1;
  private id: number | null = null;
  private startX = 0;
  private startY = 0;
  private since = 0;
  private until = 0;
  private aimed: Direction = { x: 0, y: 0 };

  /** Pixels from where the finger landed to a full turn. */
  get full(): number {
    return SWIPE.full * this.reach;
  }

  /** Where the finger landed, to show it there. */
  get start(): { x: number; y: number } | null {
    return this.id === null ? null : { x: this.startX, y: this.startY };
  }

  holds(id: number): boolean {
    return id === this.id;
  }

  press(id: number, x: number, y: number, now: number): void {
    if (this.id !== null) return;
    this.id = id;
    this.startX = x;
    this.startY = y;
    this.since = now;
    this.aimed = { x: 0, y: 0 };
  }

  move(id: number, x: number, y: number): void {
    if (id !== this.id) return;
    // The start is dragged along, so turning back works at once after a long slide.
    const { still } = SWIPE;
    const { full } = this;
    this.startX = Math.min(x + full, Math.max(x - full, this.startX));
    this.startY = Math.min(y + full, Math.max(y - full, this.startY));
    this.aimed = { x: lean(x - this.startX, still, full), y: lean(this.startY - y, still, full) };
  }

  release(id: number, now: number): void {
    if (id !== this.id) return;
    this.id = null;
    this.until = now - this.since < FLICK.within ? now + FLICK.carriesOn : 0;
  }

  stop(): void {
    this.id = null;
    this.until = 0;
  }

  direction(now: number): Direction {
    return this.id !== null || now < this.until ? this.aimed : { x: 0, y: 0 };
  }
}

/** How a phone is held, in degrees: its lean to the right, and how far its top is tipped back. */
export interface Hold {
  roll: number;
  pitch: number;
}

/** Reads the hold from the motion sensor's angles. `turned` is how far the screen is rotated. */
export function holdOf(beta: number, gamma: number, turned: number): Hold {
  const rad = Math.PI / 180;
  const [b, g, t] = [beta * rad, gamma * rad, turned * rad];
  // Which way is up, seen from the phone, then from the screen on it.
  const phoneX = -Math.cos(b) * Math.sin(g);
  const phoneY = Math.sin(b);
  const out = Math.cos(b) * Math.cos(g);
  const right = phoneX * Math.cos(t) - phoneY * Math.sin(t);
  const up = phoneX * Math.sin(t) + phoneY * Math.cos(t);
  return { roll: Math.asin(Math.min(1, Math.max(-1, -right))) / rad, pitch: Math.atan2(out, up) / rad };
}

/** Degrees of leaning before he turns at all, and before he turns fully. */
const ROLL = { still: 2.5, full: 20 };
const PITCH = { still: 2.5, full: 15 };

/** Steers by how the phone is held now, compared with how it was held at the start. */
export function tiltDirection(hold: Hold, rest: Hold, reach = 1): Direction {
  const turn = (degrees: number) => ((degrees + 540) % 360) - 180;
  return {
    x: lean(hold.roll - rest.roll, ROLL.still, ROLL.full * reach),
    y: lean(turn(rest.pitch - hold.pitch), PITCH.still, PITCH.full * reach),
  };
}

type AskFirst = { requestPermission?: () => Promise<'granted' | 'denied'> };
/** How long to wait for the sensor before deciding there is none. */
const PATIENCE = 1200;

/** The phone's motion sensor. */
export class Tilt {
  /** See `reachOf`. */
  reach = 1;
  private hold: Hold | null = null;
  private rest: Hold | null = null;
  private listening = false;

  constructor() {
    // Turning the screen changes what level means.
    window.screen.orientation?.addEventListener('change', () => this.level());
  }

  get direction(): Direction {
    if (!this.listening || !this.hold) return { x: 0, y: 0 };
    this.rest ??= this.hold;
    return tiltDirection(this.hold, this.rest, this.reach);
  }

  /** However the phone is held now is level flight. */
  level(): void {
    this.rest = null;
  }

  /** Has to be called from a tap: iPhones ask the player first. Says what went wrong, or ''. */
  async start(): Promise<string> {
    if (!window.isSecureContext) return 'Tilt needs a secure (https) address, so it works in the online game. Swiping works here.';
    if (!('DeviceOrientationEvent' in window)) return 'This device has no motion sensor. You can steer by swiping.';
    try {
      const answer = await (DeviceOrientationEvent as unknown as AskFirst).requestPermission?.();
      if (answer === 'denied') return 'Your phone blocked the motion sensor. You can steer by swiping.';
    } catch {
      return 'Tap Tilt again to allow the motion sensor.';
    }
    if (!this.listening) {
      this.listening = true;
      window.addEventListener('deviceorientation', this.read);
    }
    for (let waited = 0; !this.hold && waited < PATIENCE; waited += 100) await new Promise((done) => setTimeout(done, 100));
    return this.hold || !this.listening ? '' : 'No motion sensor found. You can steer by swiping.';
  }

  stop(): void {
    this.listening = false;
    this.hold = null;
    this.rest = null;
    window.removeEventListener('deviceorientation', this.read);
  }

  private readonly read = ({ beta, gamma }: DeviceOrientationEvent): void => {
    if (beta === null || gamma === null) return;
    this.hold = holdOf(beta, gamma, window.screen.orientation?.angle ?? 0);
  };
}
