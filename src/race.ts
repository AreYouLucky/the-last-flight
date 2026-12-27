import { cleanName } from './board.ts';
import { type Kit, SLOTS, readKit } from './flight/equipment.ts';
import type { Flight } from './flight/flight.ts';
import { type Power, isPower } from './flight/pickups.ts';
import type { Plan, Tape } from './flight/tape.ts';

/** Where someone was at one moment of their flight. */
export interface Spot {
  /** Distance from the cliff. */
  at: number;
  x: number;
  y: number;
  points: number;
  /** In another world: there is nothing to see of them. */
  away: boolean;
}

/** A flight to race against: the course, what he wore, and where he was all the time. */
export interface Race {
  name: string;
  kit: Kit;
  points: number;
  metres: number;
  seed: number;
  tape: Tape;
  track: Spot[];
}

/** Powers that are no longer in the game, and what an old link means by them now: the rival copies both in the same way. */
const RETIRED = new Map<unknown, Power>([['boots', 'hook']]);

/** Seconds between two spots, and how many are kept: more than twenty minutes. */
const EVERY = 0.4;
const MOST_SPOTS = 3500;
const MOST_OBSTACLES = 6000;
/** The database takes no longer ones. */
const LONGEST = 60_000;
/** Goes up when an old link can't be read any more. */
const VERSION = 1;
/** Shorter flights are no race. */
const SHORTEST = 5;

/** Writes down a flight while it goes on. */
export class Recorder {
  readonly track: Spot[] = [];

  note({ time, at, x, y, points, warp }: Flight): void {
    if (this.track.length < MOST_SPOTS && time >= this.track.length * EVERY) this.track.push({ at, x, y, points, away: warp !== null });
  }
}

/** The finished flight as a race, or null if there is nothing to race against. */
export const raceFrom = (flight: Flight, { track }: Recorder, kit: Kit, name: string): Race | null =>
  // Friends don't have to sit through his lesson.
  flight.lesson || flight.time < SHORTEST || track.length < 2 || flight.points < 1 ? null
    : { name, kit, points: flight.points, metres: flight.metres, seed: flight.seed, tape: flight.tape, track };

export const planOf = ({ seed, tape }: Race): Plan => ({ seed, tape });

/** Only what he wears, so the link stays short. */
function worn(kit: Kit): Kit {
  const ids: string[] = SLOTS.map((slot) => kit[slot]);
  return { ...kit, levels: Object.fromEntries(Object.entries(kit.levels).filter(([id]) => ids.includes(id))) };
}

/** Whole numbers, small ones in one byte. */
class Writer {
  readonly bytes: number[] = [];

  count(value: number): void {
    let left = Math.max(0, Math.round(value));
    for (; left > 127; left = Math.floor(left / 128)) this.bytes.push((left % 128) + 128);
    this.bytes.push(left);
  }

  /** May be below zero too. */
  step(value: number): void {
    const whole = Math.round(value);
    this.count(whole < 0 ? -whole * 2 - 1 : whole * 2);
  }

  text(text: string): void {
    const bytes = new TextEncoder().encode(text);
    this.count(bytes.length);
    this.bytes.push(...bytes);
  }
}

class Reader {
  private readonly bytes: Uint8Array;
  private next = 0;

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
  }

  count(most = Number.MAX_SAFE_INTEGER): number {
    let [value, times] = [0, 1];
    for (;;) {
      const byte = this.bytes[this.next++];
      if (byte === undefined || times > 2 ** 49) throw new Error('cut off');
      value += (byte % 128) * times;
      if (byte < 128) break;
      times *= 128;
    }
    if (value > most) throw new Error('too much');
    return value;
  }

  step(): number {
    const value = this.count();
    return value % 2 ? -(value + 1) / 2 : value / 2;
  }

  text(): string {
    const length = this.count(5000);
    this.next += length;
    return new TextDecoder().decode(this.bytes.slice(this.next - length, this.next));
  }
}

/** Packs a race into letters that can go in a link, or null if it was too long a flight. */
export function pack(race: Race): string | null {
  const { scores, marks, powers } = race.tape;
  const kinds = [...new Set(Object.values(powers))];
  const out = new Writer();
  out.count(VERSION);
  out.text(JSON.stringify({ name: race.name, kit: worn(race.kit), kinds }));
  for (const value of [race.points, race.metres, race.seed, scores.length]) out.count(value);
  let [score, mark, last] = [0, 0, 0];
  for (let i = 0; i < scores.length; i++) {
    out.step((scores[i] ?? score) - score);
    score = scores[i] ?? score;
    // Attacks that never came have no place of their own.
    out.count(marks[i] === undefined ? 0 : marks[i] - mark + 1);
    mark = marks[i] ?? mark;
  }
  const taken = Object.entries(powers);
  out.count(taken.length);
  for (const [made, power] of taken) {
    out.count(Number(made) - last);
    out.count(kinds.indexOf(power));
    last = Number(made);
  }
  out.count(race.track.length);
  let before = [0, 0, 0, 0];
  for (const { at, x, y, points, away } of race.track) {
    const now = [at * 10, x * 20, y * 20, points].map(Math.round);
    now.slice(0, 3).forEach((value, i) => out.step(value - before[i]));
    out.step((now[3] - before[3]) * 2 + Number(away));
    before = now;
  }
  let raw = '';
  for (const byte of out.bytes) raw += String.fromCharCode(byte);
  const packed = btoa(raw).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  return packed.length > LONGEST ? null : packed;
}

/** Reads a race from a link. Anyone can write one, so nothing in it is trusted: null if anything is wrong. */
export function unpack(packed: string): Race | null {
  try {
    if (packed.length > LONGEST) return null;
    const input = new Reader(Uint8Array.from(atob(packed.replaceAll('-', '+').replaceAll('_', '/')), (letter) => letter.charCodeAt(0)));
    if (input.count() !== VERSION) return null;
    const head = JSON.parse(input.text()) as { name?: unknown; kit?: unknown; kinds?: unknown };
    const name = cleanName(String(head.name));
    const kinds: unknown[] = Array.isArray(head.kinds) ? head.kinds.map((kind) => RETIRED.get(kind) ?? kind) : [];
    if (!name || !kinds.every((kind): kind is Power => typeof kind === 'string' && isPower(kind))) return null;
    const [points, metres, seed] = [input.count(5_000_000), input.count(5_000_000), input.count(2 ** 32)];

    const tape: Tape = { scores: [], marks: [], powers: {} };
    const length = input.count(MOST_OBSTACLES);
    let [score, mark, made] = [0, 0, 0];
    for (let i = 0; i < length; i++) {
      tape.scores.push((score += input.step()));
      const further = input.count();
      if (further > 0) tape.marks[i] = mark += further - 1;
    }
    for (let left = input.count(MOST_OBSTACLES); left > 0; left--) {
      made += input.count(MOST_OBSTACLES);
      const kind = kinds[input.count()];
      if (!kind) return null;
      tape.powers[made] = kind as Power;
    }

    const now = [0, 0, 0, 0];
    const track: Spot[] = Array.from({ length: input.count(MOST_SPOTS) }, () => {
      for (let i = 0; i < 3; i++) now[i] += input.step();
      const gained = input.step();
      now[3] += Math.floor(gained / 2);
      return { at: now[0] / 10, x: now[1] / 20, y: now[2] / 20, points: now[3], away: gained % 2 !== 0 };
    });
    if (points < 1 || length < 1 || track.length < 2) return null;
    return { name, kit: readKit(head.kit), points, metres, seed, tape, track };
  } catch {
    return null;
  }
}

/** Shows where they were on the course that he flies now. */
export class Ghost {
  readonly race: Race;
  /** True once he has more points than they ever got. */
  beaten = false;

  constructor(race: Race) {
    this.race = race;
  }

  /** Where they were after so many seconds, or null once their flight was over. */
  spotAt(time: number): Spot | null {
    const { track } = this.race;
    const step = Math.max(0, time) / EVERY;
    const [from, to] = [track[Math.floor(step)], track[Math.floor(step) + 1]];
    if (!from || !to) return null;
    const share = step - Math.floor(step);
    const between = (a: number, b: number) => a + (b - a) * share;
    return { at: between(from.at, to.at), x: between(from.x, to.x), y: between(from.y, to.y), points: Math.floor(between(from.points, to.points)), away: from.away || to.away };
  }

  /** The points they had after so many seconds. */
  pointsAt(time: number): number {
    return this.spotAt(time)?.points ?? this.race.points;
  }

  /**
   * The same place on this course. A boss that one of them hurt makes the fight shorter,
   * so the obstacles after it are closer: a place is counted from the obstacles around it.
   */
  placeOn(marks: readonly (number | undefined)[], at: number): number {
    const theirs = this.race.tape.marks;
    let [low, mine] = [0, 0];
    for (let i = 0; i < Math.min(theirs.length, marks.length); i++) {
      const [there, here] = [theirs[i], marks[i]];
      if (there === undefined || here === undefined) continue;
      if (there >= at) return low === there ? here : at < 0 ? at : mine + ((at - low) / (there - low)) * (here - mine);
      [low, mine] = [there, here];
    }
    return mine + at - low;
  }
}

/** The link to a race: short if it is kept in the database, or else with the whole flight in it. */
export const linkTo = (base: string, { id, packed }: { id?: string; packed: string }): string => (id ? `${base}?race=${id}` : `${base}#race=${packed}`);

/** What a link asks for: the number of a race, or a race itself. */
export function raceIn(url: string): { id: string } | { packed: string } | null {
  const { searchParams, hash } = new URL(url);
  const id = searchParams.get('race');
  if (id && /^[a-z0-9]{6,20}$/.test(id)) return { id };
  const packed = /^#race=([\w-]{20,60000})$/.exec(hash)?.[1];
  return packed ? { packed } : null;
}
