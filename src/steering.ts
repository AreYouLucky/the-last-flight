import { TUNING } from './config.ts';
import type { Direction, Flight } from './flight/flight.ts';

export const STEERINGS = [
  { id: 'follow', name: 'Swipe', about: 'Slide a finger anywhere to lead him. He stops when you stop.' },
  { id: 'joystick', name: 'Joystick', about: 'Slide a finger anywhere, and hold. The further you slide, the harder he turns.' },
  { id: 'tilt', name: 'Tilt', about: 'Lean the phone left or right. Tip the top edge up to climb, down to dive. Level resets it.' },
  { id: 'buttons', name: 'Buttons', about: 'Press the round direction buttons. Swiping works too.' },
] as const;
export type Steering = (typeof STEERINGS)[number]['id'];

const HINTS: Record<Steering, string> = {
  follow: 'Slide a finger anywhere to lead him. Fly through the gaps!',
  joystick: 'Slide and hold anywhere to steer. Fly through the gaps!',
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

/** Pixels a finger slides to lead him one metre. */
const PIXELS_PER_METRE = 18;
/** How hard he heads for the place he is led to, and how much he slows down on the way, so he stops there without passing it. */
const LEAD = { pull: 14, brake: 2 };
/** Seconds of wind that he is blown away from that place. Without this, no weather could trouble him. */
const BLOWN = 0.2;

/** What it takes to know how to steer him somewhere. */
type Body = Pick<Flight, 'x' | 'y' | 'vx' | 'vy' | 'gush' | 'handling' | 'conditions'> & { flipped?: boolean };

/** A finger anywhere on the screen, which leads him: he moves as far as the finger does, then stays there. */
export class Follow {
  /** See `reachOf`. */
  reach = 1;
  private id: number | null = null;
  private fingerX = 0;
  private fingerY = 0;
  /** Metres the finger asked for since he was last steered. */
  private asked = { x: 0, y: 0 };
  /** Where he is led to. Null until he is steered. */
  private place: { x: number; y: number } | null = null;

  /** Where the finger is, to show it there. */
  get start(): { x: number; y: number } | null {
    return this.id === null ? null : { x: this.fingerX, y: this.fingerY };
  }

  holds(id: number): boolean {
    return id === this.id;
  }

  press(id: number, x: number, y: number): void {
    if (this.id !== null) return;
    this.id = id;
    this.fingerX = x;
    this.fingerY = y;
  }

  move(id: number, x: number, y: number): void {
    if (id !== this.id) return;
    const metres = 1 / (PIXELS_PER_METRE * this.reach);
    this.asked.x += (x - this.fingerX) * metres;
    this.asked.y += (this.fingerY - y) * metres;
    this.fingerX = x;
    this.fingerY = y;
  }

  release(id: number): void {
    if (id === this.id) this.id = null;
  }

  stop(): void {
    this.id = null;
  }

  /** Forgets where he was led to: he levels out where he is. */
  level(): void {
    this.place = null;
    this.asked = { x: 0, y: 0 };
  }

  /** The way to steer to get him where he is led to. He never turns harder than with the other ways to steer. */
  steer(body: Body): Direction {
    const { bounds } = TUNING;
    const { handling, conditions } = body;
    const { sideSpeed, climbSpeed, settle, sink } = handling;
    const within = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
    // Without a place to go, it is where he would glide to a stop.
    const { x, y } = this.place ?? { x: body.x + body.vx / settle, y: body.y + body.vy / settle };
    this.place = {
      x: within(x + (body.flipped ? -this.asked.x : this.asked.x), -bounds.side, bounds.side),
      y: within(y + this.asked.y, bounds.low, bounds.high),
    };
    this.asked = { x: 0, y: 0 };

    const speedTo = (place: number, now: number, speed: number, wind: number) => (
      (place + wind * BLOWN - now) * LEAD.pull - speed * LEAD.brake);
    const side = speedTo(this.place.x, body.x, body.vx, conditions.push);
    // He sinks a little by himself, so staying level takes a little climbing.
    const rise = speedTo(this.place.y, body.y, body.vy, conditions.lift) + sink;
    return {
      x: within(side / sideSpeed, -1, 1),
      y: within(rise / (rise > 0 ? climbSpeed + sink : climbSpeed - sink), -1, 1),
    };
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
const ROLL = { still: 1.5, full: 20 };
const PITCH = { still: 1.5, full: 15 };

/** The difference between two directions, in degrees, the short way round. */
const turn = (degrees: number) => ((degrees + 540) % 360) - 180;

/** Steers by how the phone is held now, compared with how it was held at the start. */
export function tiltDirection(hold: Hold, rest: Hold, reach = 1): Direction {
  return {
    x: lean(hold.roll - rest.roll, ROLL.still, ROLL.full * reach),
    y: lean(turn(rest.pitch - hold.pitch), PITCH.still, PITCH.full * reach),
  };
}

/** How many times a second a still hand may change the angle, and how much more for each degree a second it turns. */
const STEADY = { slow: 1.5, faster: 0.05 };

/** Takes the shaking of a hand out of an angle. A quick lean still gets through at once. */
export class Steady {
  private angle: number | null = null;
  private speed = 0;

  /** `seconds` is the time since the angle before this one. */
  next(angle: number, seconds: number): number {
    // After a pause, such as another app on the screen, it starts afresh.
    if (this.angle === null || seconds > 0.5) {
      this.speed = 0;
      this.angle = angle;
      return angle;
    }
    if (seconds <= 0) return this.angle;
    const share = (often: number) => 1 - Math.exp(-2 * Math.PI * often * seconds);
    const away = turn(angle - this.angle);
    this.speed += (away / seconds - this.speed) * share(1);
    this.angle = turn(this.angle + away * share(STEADY.slow + STEADY.faster * Math.abs(this.speed)));
    return this.angle;
  }
}

/**
 * How hard he brakes when he flies faster than the phone asks for. Without this he slides on after
 * it is level. It leaves 1 / (1 + BRAKE) of the wind: enough to notice, but no longer what ends most flights.
 */
const BRAKE = 1.5;

/** The way to steer so his speed follows how far the phone leans, and he keeps his height while it is level. */
export function leanInto({ x, y }: Direction, { vx, vy, gush, handling }: Body): Direction {
  const { sideSpeed, climbSpeed, sink } = handling;
  const limit = (value: number) => Math.min(1, Math.max(-1, value));
  // A gush still throws him.
  const brake = gush > 0 ? 0 : BRAKE;
  const speedFor = (wanted: number, speed: number) => wanted - (speed - wanted) * brake;
  const side = speedFor(x * sideSpeed, vx);
  const rise = speedFor(y * climbSpeed, vy) + sink;
  return {
    x: limit(side / sideSpeed),
    y: limit(rise / (rise > 0 ? climbSpeed + sink : climbSpeed - sink)),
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
  private readonly roll = new Steady();
  private readonly pitch = new Steady();
  private readAt = 0;

  constructor() {
    // Turning the screen changes what level means.
    window.screen.orientation?.addEventListener('change', () => this.level());
  }

  /** True while the phone's sensor says how it is held. */
  get works(): boolean {
    return this.listening && this.hold !== null;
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

  private readonly read = ({ beta, gamma, timeStamp }: DeviceOrientationEvent): void => {
    if (beta === null || gamma === null) return;
    const { roll, pitch } = holdOf(beta, gamma, window.screen.orientation?.angle ?? 0);
    const seconds = (timeStamp - this.readAt) / 1000;
    this.readAt = timeStamp;
    this.hold = { roll: this.roll.next(roll, seconds), pitch: this.pitch.next(pitch, seconds) };
  };
}
