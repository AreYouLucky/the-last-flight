import { CLIFF_HEIGHT, STAGES, STANDING_HEIGHT, TAKE_OFF, TUNING } from '../config.ts';
import { BOSSES, type Boss, STORM, copyOf } from './bosses.ts';
import { Course, type Flyer, type Obstacle, distanceToBar, flyerAt, roomToSpare, touched, touches } from './course.ts';
import { type Cause, causeOf } from './deaths.ts';
import { type Handling, type Kit, handlingOf, heartsOf, plainHandling } from './equipment.ts';
import {
  AILMENTS, type Carried, type Item, LASTING, type Lasting, type Pickup, POWER_NAMES, type Power, crack, isCarried, isItem, isKept, isTimed, reachFor,
} from './pickups.ts';
import { GIFT_NAMES, type Gift, type Gifts } from './gifts.ts';
import { LESSON, type Step } from './lesson.ts';
import { PLACE_NAMES, placeAt } from './places.ts';
import { type Portal, REALM_NAMES, type Realm, TWIST_NAMES, type Twist, isRisky } from './portals.ts';
import { type Past, behind } from './realms.ts';
import { seeded } from './random.ts';
import type { Plan, Tape } from './tape.ts';
import { type Conditions, Weather, darken, isWild } from './weather.ts';

/** Which way he is steered, from -1 to 1 on each axis. The buttons only give -1, 0 or 1. */
export interface Direction {
  x: number;
  y: number;
}

/** Obstacles are made this far ahead, before the haze clears enough to see them. */
const SIGHT = 260;
/** A new danger is announced this far ahead. */
const DEBUT = 130;
/** Long frames are split up, so he can't skip through a bar. */
const MAX_STEP = 1 / 60;

/** Something that just happened, for drawing it. `ahead` is how far in front of him. */
export interface Happening {
  kind: Pickup['kind'] | 'fire' | 'smash' | 'hurt' | 'swap' | 'strike' | 'close' | 'debut' | 'weather'
    | 'won' | 'place' | 'home' | 'stage' | 'pop' | 'freeze' | 'slash' | 'guard' | 'wound' | 'choose' | 'gift' | 'warp' | 'back'
    // The boss is about to attack, and a power is about to end.
    | 'warn' | 'ending'
    // The next attack flies back at the boss, and the eagle comes back with a storm.
    | 'sent' | 'storm' | 'gust'
    // Three portals without a hit, a horn, a rare wing part, and a leap with the portal gun.
    | 'chain' | 'horn' | 'part' | 'hop'
    // The next step of the lesson, and a bump that costs nothing there.
    | 'lesson' | 'bump'
    // What his powers do.
    | 'drop' | 'blast' | 'throw' | 'crow' | 'lure' | 'swing' | 'ignite' | 'release' | 'explode' | 'burn' | 'cracked' | 'hatched' | 'laid' | 'spilt' | 'turned'
    | (typeof AILMENTS)[number];
  points: number;
  x: number;
  y: number;
  ahead: number;
  /** The obstacle that broke, or struck. */
  obstacle?: Obstacle;
  /** What to call out: a new danger, place or stage. */
  note?: string;
  /** For a close call: how many times the points it is worth. */
  times?: number;
}

/** A cob from the corn cannon. Without a `target` it just flies ahead. */
export interface Cob {
  /** Seconds since it was shot, from (x, y). */
  age: number;
  x: number;
  y: number;
  target?: { flyer: Flyer; obstacle: Obstacle };
}

/** The other world he is in. What was around him waits there until he comes back. */
interface Warp {
  realm: Realm;
  twist?: Twist;
  /** How he flies in the real world. */
  handling: Handling;
  /** The distance at which he left, and at which he gets back. */
  from: number;
  until: number;
  /** Where he went through the portal, and where the way back is. */
  x: number;
  y: number;
  /** What he has yet to meet. */
  coming: Obstacle[];
  waiting: { obstacles: Obstacle[]; pickups: Pickup[]; boss: Flight['boss']; conditions: Conditions };
}

/** There is no weather in the other worlds. */
const NO_WEATHER = { sky: 'clear', push: 0, lift: 0, drag: 0, sink: 0, sight: 1, rain: 0, snow: 0, sand: 0, gloom: 0, mist: 0, night: 0, dread: 0 } as const;

/** What the corn cannon can hit. */
const ANIMALS: Flyer['look'][] = ['bird', 'bat', 'piranha', 'snake', 'yetimite', 'ghost', 'skull', 'angel', 'saucer'];
/** Bosses that come close. With a firework he rams them. */
const RAMS: Flyer['look'][] = ['eagle', 'balloon', 'king', 'rival'];

/** The boomerang feather, out and back again. */
export interface Boomerang {
  age: number;
  x: number;
  y: number;
}

/** One flight: where he is, how fast he goes and what he hits. Knows nothing about drawing. */
export class Flight {
  x = 0;
  y = CLIFF_HEIGHT + STANDING_HEIGHT;
  vx = 0;
  /** The jump off the cliff. */
  vy = 5;
  /** Distance from the cliff edge. */
  at = -TAKE_OFF;
  speed = 9;
  crashed = false;
  /** What he crashed into. */
  cause: Cause | null = null;
  /** Seconds since the jump. */
  time = 0;
  readonly obstacles: Obstacle[] = [];
  readonly pickups: Pickup[] = [];
  coins = 0;
  fireworks: number = TUNING.firework.first;
  /** Points on top of the distance. */
  bonus = 0;
  /** The number of the stage he is in. */
  stage = 0;
  /** What the metres were worth on top of one point each. */
  private extra = 0;
  /** Seconds left of the firework, of being safe, and of the last gush of wind. */
  boost = 0;
  safe = 0;
  gush = 0;
  /** Seconds left of his clones, and the sides they fly on: -1 is left, 1 is right. */
  clones = 0;
  sides: number[] = [];
  /** What he carries, and the seconds left of the shield he uses. */
  readonly carries: Record<Carried, number> = { sword: 0, shield: 0 };
  shield = 0;
  /** A hit costs one. Without any left he crashes. His armor adds some, and also to the most he can have. */
  hearts: number = TUNING.hearts.first;
  private readonly mostHearts: number;
  /** Seconds left of each of the other powers, and of what a bad balut does. */
  readonly powers = Object.fromEntries(LASTING.map((power) => [power, 0])) as Record<Lasting, number>;
  /** What the round button uses, the next one first. */
  readonly items: Item[] = [];
  /** An eggshell takes one hit. With a second hatch he comes back after a crash, once in a flight. */
  shell = false;
  hatch = false;
  private hatched = false;
  /** The egg bomb that falls, the feather he threw, the wooden chick that enemies chase, and the rope he swings on. */
  bomb: { age: number; x: number; y: number } | null = null;
  boomerang: Boomerang | null = null;
  decoy: { left: number; x: number; y: number } | null = null;
  swing: { left: number; x: number; y: number; at: number } | null = null;
  /** Seconds that he holds on to the overheated rocket, or null. */
  riding: number | null = null;
  /** The door that his portal gun opened, and for how many seconds. */
  door: { age: number; x: number; y: number } | null = null;
  readonly cobs: Cob[] = [];
  /** Close calls in a row, and the obstacles he passed since the last one. */
  combo = 0;
  missed = 0;
  /** True for the daily flight: the same course for everyone. */
  readonly daily: boolean;
  /** True for a boss rush: all bosses, one after another. */
  readonly rush: boolean;
  /** True if it starts with the lesson, and the step he is at. */
  readonly lesson: boolean;
  teaching: Step | null = null;
  private untilCob = 0;
  /** The boss that is after him, the attacks still to come, and how many eagles or saucers there are. */
  boss: { kind: Boss; left: number; count: number; pays: number; furious: boolean; storm: boolean; shell: boolean } | null = null;
  /** The last boss he beat, or that gave up, and how many there were. */
  beaten: Boss | null = null;
  wins = 0;
  /** True once every boss of a boss rush is beaten. */
  finished = false;
  /** He flew through a ring: the next attack goes back to the boss. It is on its way there for so many seconds. */
  mirror = false;
  fling: { age: number; look: Flyer['look']; count: number; x: number; y: number } | null = null;
  /** A gust of wind: which way, and the seconds left. */
  private blow = { way: 0, left: 0 };
  /** Seconds left of the light of a firework, and how dark the queen has made it. */
  private flare = 0;
  private shade = 0;
  /** True while the boss is about to attack, and while it can be hit: between two attacks, when it has to catch its breath. */
  warned = false;
  open = false;
  /** His weapon is on its way, and hits as soon as the boss is open. */
  private aimed = false;
  /** The world behind the last portal, while he is there. */
  warp: Warp | null = null;
  /** Metres he flew in other worlds. They are not part of `at`. */
  private warped = 0;
  /** Portals he took in a row without a hit, and the seconds left of what that earned him. */
  chain = 0;
  chained = 0;
  /** What he flew past in the last seconds, and where he was. */
  private readonly past: { obstacles: Obstacle[]; track: (Past['track'][number] & { time: number })[] } = { obstacles: [], track: [] };
  /** Seconds that he is still turned to stone. */
  frozen = 0;
  /** In space he flies differently. */
  handling: Handling;
  conditions: Conditions;
  private readonly happened: Happening[] = [];
  private readonly course: Course;
  private readonly weather: Weather;
  /** Distance of the last obstacle that was made. */
  private lastMade = 0;
  private place = placeAt(0).place;
  private isHome = false;

  /** With the seed of a `plan` the course and the weather are the same every time. */
  constructor(kit: Kit, random?: () => number, plan: Plan = {}) {
    this.handling = handlingOf(kit);
    this.daily = plan.mode === 'daily';
    this.rush = plan.mode === 'rush';
    this.lesson = plan.lesson ?? false;
    this.hearts = (this.rush ? TUNING.rush.hearts : TUNING.hearts.first) + heartsOf(kit);
    this.mostHearts = TUNING.hearts.most + heartsOf(kit);
    this.course = new Course(plainHandling(kit), random, plan);
    this.weather = new Weather(seeded(this.course.seed), this.lesson ? LESSON.metres : 0);
    this.conditions = this.weather.at(0, this.handling);
    this.lookAhead();
  }

  get metres(): number {
    return Math.max(0, Math.floor(this.at + this.warped - (this.lesson ? LESSON.metres : 0)));
  }

  /** With these two the same course can be flown again. */
  get seed(): number {
    return this.course.seed;
  }

  get tape(): Tape {
    return this.course.tape;
  }

  /** True while nothing counts yet, and nothing can hurt him. */
  get learning(): boolean {
    return this.lesson && this.at < LESSON.metres;
  }

  get points(): number {
    return this.learning ? 0 : this.metres + Math.floor(this.extra) + this.bonus;
  }

  /** Everything is worth this many times more. */
  get worth(): number {
    const { chain } = TUNING.warp;
    return STAGES[this.stage].worth * (this.powers.golden > 0 ? TUNING.golden.worth : 1)
      * (this.chained > 0 ? chain.worth : 1);
  }

  /** His size: 1, or less while he is tiny. */
  get size(): number {
    const { size, growing } = TUNING.tiny;
    return (1 - (1 - size) * Math.min(1, this.powers.tiny / growing)) * TUNING.gates.small ** this.gifts.small;
  }

  /** True while left is right. */
  get flipped(): boolean {
    return this.powers.dizzy > 0;
  }

  /** What he took from the gates in this flight. */
  get gifts(): Gifts {
    return this.course.gifts;
  }

  /** The gates he is about to fly through, if there are any. */
  get gates(): Obstacle | undefined {
    if (this.boss) return undefined;
    return this.obstacles.find(({ gates, at }) => gates && at > this.at && at - this.at <= TUNING.gates.metres);
  }

  /** Seconds until he is back in the real world. */
  get away(): number {
    if (!this.warp) return 0;
    return (this.warp.until - this.at) / (this.course.pace.speedAt(this.warp.from) * this.handling.speed);
  }

  /** The gate he would fly through now: 0 is the left one. */
  get gate(): number {
    return Math.min(2, Math.max(0, Math.round(this.x / TUNING.gates.aside) + 1));
  }

  /** What close calls are worth now: 1 to 5 times the points. */
  get times(): number {
    return Math.min(TUNING.combo.most, Math.max(1, this.combo));
  }

  /** How hot his rocket is, from 0 to 1. At 1 it explodes. */
  get heat(): number {
    return (this.riding ?? 0) / TUNING.rocket.seconds;
  }

  /** Lights a firework, if he has one and none is burning. */
  fire(): void {
    if (this.fireworks === 0 || this.boost > 0 || this.crashed || this.riding !== null) return;
    this.fireworks -= 1;
    this.boost = TUNING.firework.seconds;
    this.safe = this.boost + TUNING.firework.safeAfter;
    this.flare = TUNING.bosses.flare;
    this.report('fire', this.x, this.y, 0);
    this.strike();
  }

  /** Sends for a boss, now. Only for trying things out. */
  summon(kind: Boss): void {
    this.boss = null;
    const far = this.at + 40;
    this.obstacles.splice(0, this.obstacles.length, ...this.obstacles.filter(({ at, boss }) => at < far && !boss));
    this.pickups.splice(0, this.pickups.length, ...this.pickups.filter(({ at }) => at < far));
    this.course.summon(kind, this.at + 125);
    this.lookAhead();
  }

  /** Opens a portal in front of him. Only for trying things out. */
  openPortal(portal: Portal): void {
    this.pickups.push({ kind: 'portal', at: this.at + 60, x: this.x, y: this.y, to: { x: 0, y: 8 }, portal });
  }

  /** Uses something he carries, if he has it. */
  use(kind: Carried): void {
    if (this.carries[kind] === 0 || this.crashed || (kind === 'shield' && this.shield > 0)) return;
    this.carries[kind] -= 1;
    if (kind === 'shield') {
      this.shield = TUNING.shield.seconds;
      this.safe = Math.max(this.safe, this.shield);
      this.report('guard', this.x, this.y, 0);
      return;
    }
    const cut = this.clear(TUNING.sword.metres);
    for (const obstacle of cut) obstacle.sliced = true;
    this.report('slash', this.x, this.y, 0, cut.length * TUNING.points.slice);
    this.strike();
  }

  /** Uses the first thing he holds, or lets go of the rocket. */
  useItem(): void {
    if (this.crashed) return;
    if (this.riding !== null) {
      this.release();
      return;
    }
    const item = this.items.shift();
    if (!item) return;
    const { x, y } = this;
    if (item === 'bomb') {
      this.bomb = { age: 0, x, y };
      this.report('drop', x, y, 0);
    } else if (item === 'boomerang') {
      this.boomerang = { age: 0, x, y };
      this.report('throw', x, y, 0);
    } else if (item === 'tilaok') {
      const heard = this.obstacles.filter((obstacle) => {
        const { at, flyers, pushed, stunned } = obstacle;
        return flyers.length > 0 && pushed === undefined && stunned === undefined && at >= this.at && at - this.at <= TUNING.tilaok.metres && !this.unfired(obstacle);
      });
      for (const obstacle of heard) obstacle.stunned = 0;
      this.report('crow', x, y, 0, heard.length * TUNING.points.stun);
      this.strike();
    } else if (item === 'decoy') {
      this.decoy = { left: TUNING.decoy.seconds, x, y };
      this.report('lure', x, y, 0);
    } else if (item === 'hook') {
      const { seconds, safeAfter } = TUNING.hook;
      this.swing = { left: seconds, x: x * 0.4, y: TUNING.bounds.high + 4, at: this.at + 42 };
      this.safe = Math.max(this.safe, seconds + safeAfter);
      const next = this.obstacles.find(({ at }) => at > this.at + 10)?.path;
      if (next) this.throwTo(next);
      this.report('swing', x, y, 0);
    } else if (item === 'gun') {
      this.safe = Math.max(this.safe, TUNING.gun.opens + 0.1);
      // In a fight he shoots a door for the next attack, which comes out behind the boss.
      if (this.boss) {
        this.mirror = true;
        this.report('ring', x, y, 0);
      } else this.door = { age: 0, x, y };
      this.report('throw', x, y, 0);
    } else {
      this.riding = 0;
      this.boost = 0;
      this.report('ignite', x, y, 0);
    }
  }

  /** Through the door of his portal gun, and out of the other one behind the last obstacle it reaches. */
  private hop(): void {
    this.door = null;
    const stops = [...this.obstacles.filter(({ gates, portal }) => gates || portal), ...this.pickups.filter(({ kind }) => kind === 'portal')];
    // Never past a gate or a portal.
    const end = Math.min(this.at + TUNING.gun.metres, ...stops.filter(({ at }) => at > this.at).map(({ at }) => at - 25));
    const skipped = this.obstacles.filter(({ at }) => at > this.at - 3 && at <= end);
    const last = skipped.at(-1);
    if (last) {
      this.at = Math.max(this.at, last.at + 3);
      ({ x: this.x, y: this.y } = last.path);
      for (const obstacle of skipped) {
        obstacle.passed = true;
        this.outlast(obstacle);
      }
    } else {
      // Empty sky, before a boss: up to where its first shots leave.
      const next = this.obstacles.find(({ at }) => at > this.at);
      this.at = Math.max(this.at, Math.min(end, (next?.at ?? Infinity) - TUNING.bosses.ahead - 8));
    }
    this.vx = this.vy = 0;
    this.safe = Math.max(this.safe, TUNING.warp.safe);
    this.report('hop', this.x, this.y, 0, skipped.length * TUNING.points.smash);
  }

  /** Lets go of the rocket. The longer he dared to hold on, the more it is worth. It flies on, into the boss. */
  private release(): void {
    const { points, safeAfter } = TUNING.rocket;
    const { heat } = this;
    this.riding = null;
    this.safe = Math.max(this.safe, safeAfter);
    this.report('release', this.x, this.y, 0, Math.round(points * heat));
    this.strike();
  }

  /** Throws him just hard enough to get there, if he lets it. */
  private throwTo({ x, y }: { x: number; y: number }): void {
    const push = (from: number, to: number, most: number) => Math.min(most, Math.max(-most, (to - from) * this.handling.settle));
    this.vx = push(this.x, x, 20);
    this.vy = push(this.y, y, 16);
  }

  /** Takes flyers out of the obstacles between two distances ahead of him, if `hits` says so. Returns how many. */
  private knock(from: number, to: number, hits: (spot: { x: number; y: number }, flyer: Flyer, ahead: number) => boolean, kind?: 'pop' | 'burn', value: number = TUNING.points.corn): number {
    let count = 0;
    for (const obstacle of this.obstacles) {
      const ahead = obstacle.at - this.at;
      if (ahead < from || ahead > to || obstacle.pushed !== undefined || obstacle.stunned !== undefined || this.unfired(obstacle)) continue;
      for (let i = obstacle.flyers.length - 1; i >= 0; i--) {
        const flyer = obstacle.flyers[i];
        const spot = flyerAt(flyer, ahead);
        if (!hits(spot, flyer, ahead)) continue;
        obstacle.flyers.splice(i, 1);
        count += 1;
        if (kind) this.report(kind, spot.x, spot.y, ahead, value);
      }
    }
    return count;
  }

  /** Takes everything out of his way, this many metres ahead. */
  private clear(metres: number): Obstacle[] {
    const cleared = this.obstacles.filter((obstacle) => {
      const { at, pushed, gates, portal } = obstacle;
      return !gates && !portal && at >= this.at && at - this.at <= metres && pushed === undefined && !this.unfired(obstacle);
    });
    for (const obstacle of cleared) obstacle.pushed = 0;
    return cleared;
  }

  /** Goes on to the next step of the lesson. After the last one the flight begins, as if he had just jumped. */
  private teach(): void {
    const { steps } = LESSON;
    const { step } = steps.findLast(({ from }) => this.at >= from)!;
    if (step === this.teaching) return;
    this.teaching = step;
    if (step === 'firework' || step === 'real') this.fireworks = Math.max(this.fireworks, TUNING.firework.first);
    if (step === 'real') {
      this.time = this.bonus = this.extra = this.combo = this.missed = 0;
      this.past.obstacles.length = this.past.track.length = 0;
    }
    this.report('lesson', this.x, this.y, 0, 0, undefined, step);
  }

  /** What happened since the last time this was asked. */
  news(): Happening[] {
    return this.happened.splice(0);
  }

  step(seconds: number, direction: Direction): void {
    for (let left = seconds; left > 1e-6 && !this.crashed && !this.finished; left -= MAX_STEP) {
      this.move(Math.min(left, MAX_STEP), direction);
    }
    this.lookAhead();
  }

  private move(dt: number, direction: Direction): void {
    const { bounds } = TUNING;
    const { handling } = this;
    this.time += dt;
    const { sky } = this.conditions;
    const { pace } = this.course;
    for (const power of LASTING) {
      const left = this.powers[power];
      if (left === 0) continue;
      this.powers[power] = Math.max(0, left - dt);
      if (left > TUNING.ending && this.powers[power] <= TUNING.ending) this.report('ending', this.x, this.y, 0);
      // He kept the golden egg safe all the way.
      if (power === 'egg' && this.powers.egg === 0) this.report('laid', this.x, this.y, 0, TUNING.egg.points);
    }

    const { lantern } = this.powers;
    this.flare = Math.max(0, this.flare - dt);
    const lit = Math.max(Math.min(1, lantern * 2, (TUNING.lantern.seconds - lantern) * 3 + 0.1), Math.min(1, this.flare));
    // The queen brings the night with her.
    this.shade += (Number(this.boss?.kind === 'queen') - this.shade) * (1 - Math.exp(-2 * dt));
    const shade = this.shade < 0.01 ? 0 : this.shade;
    this.blow.left = Math.max(0, this.blow.left - dt);
    this.chained = Math.max(0, this.chained - dt);
    if (this.warp) {
      this.conditions = {
        ...NO_WEATHER, push: this.blow.way * TUNING.warp.horn * handling.wind * Math.sin(this.blow.left * Math.PI),
        sink: this.warp.twist === 'upside' ? -handling.sink - TUNING.warp.fallsUp : 0,
      };
    } else this.conditions = darken(this.weather.at(this.at, handling), Math.max(shade, pace.share('dark', this.at)), pace.share('dread', this.at), handling, lit);
    if (this.boss?.storm && !this.warp) {
      const { rain, gloom, push } = this.conditions;
      // A gust takes the place of the wind, so together they are never too strong.
      const share = Math.sin(this.blow.left * Math.PI);
      this.conditions = {
        ...this.conditions, rain: Math.max(rain, 0.8), gloom: Math.max(gloom, 0.6),
        push: push * (1 - share) + this.blow.way * TUNING.bosses.gust * handling.wind * share,
      };
    }
    if (this.conditions.sky !== sky && !this.warp) this.report('weather', this.x, this.y, 0);
    if (this.powers.heavy > 0) this.conditions = { ...this.conditions, sink: this.conditions.sink + TUNING.heavy.sink };
    const { push, lift, drag, sink } = this.conditions;

    const ease = (value: number, target: number, rate: number) => target + (value - target) * Math.exp(-rate * dt);
    const rate = (input: number) => handling.settle * (1 - Math.abs(input)) + handling.response * (1 - drag) * Math.abs(input);
    // Between gliding, which slowly sinks, and climbing or diving as fast as he can.
    const steep = Math.abs(direction.y);
    const climb = (-handling.sink - sink) * (1 - steep) + direction.y * handling.climbSpeed * (1 - drag);
    this.vx = ease(this.vx, direction.x * handling.sideSpeed + push, rate(direction.x));
    this.vy = ease(this.vy, climb + lift, rate(direction.y));
    this.frozen = Math.max(0, this.frozen - dt);
    if (this.frozen > 0) this.vx = this.vy = 0;
    const { firework, gush, rocket, hook } = TUNING;
    const rush = this.riding !== null ? rocket.speed : this.boost > 0 ? firework.speed : this.swing ? hook.speed : this.gush > 0 ? gush.speed : 1;
    const choosing = this.gates !== undefined;
    const toWall = LESSON.blocked - this.at;
    // He waits for the player to find the button.
    const waiting = this.learning && toWall > 0 && toWall < LESSON.waits && this.fireworks > 0 && rush === 1;
    const slowed = waiting ? LESSON.slow : choosing ? TUNING.gates.speed : this.powers.slow > 0 && rush === 1 ? TUNING.slow.speed : 1;
    // Another world is as fast as the real one was when he left.
    const top = pace.speedAt(this.warp?.from ?? this.at) * handling.speed * rush;
    // After the gates he picks up speed slowly, to find the way again.
    this.speed = ease(this.speed, top * slowed, rush > 1 || slowed < 1 ? 6 : this.speed < top * 0.9 && this.at > TUNING.course.firstObstacle ? 0.9 : 2);
    this.boost = Math.max(0, this.boost - dt);
    this.safe = Math.max(0, this.safe - dt);
    this.shield = Math.max(0, this.shield - dt);
    this.gush = Math.max(0, this.gush - dt);
    this.clones = Math.max(0, this.clones - dt);
    if (this.clones === 0) this.sides = [];
    for (const obstacle of this.obstacles) {
      if (obstacle.pushed !== undefined) obstacle.pushed += dt;
      if (obstacle.stunned !== undefined) obstacle.stunned += dt;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.at += this.speed * dt;
    this.extra += this.speed * dt * (this.worth - 1);

    if (Math.abs(this.x) > bounds.side) {
      this.x = Math.sign(this.x) * bounds.side;
      this.vx = 0;
    }
    if (this.y < bounds.low || this.y > bounds.high) {
      this.y = Math.min(bounds.high, Math.max(bounds.low, this.y));
      this.vy = 0;
    }

    if (this.warp && this.at >= this.warp.until) this.leave(this.warp);
    if (this.lesson && this.teaching !== 'real') this.teach();
    const { place } = placeAt(this.warp?.from ?? this.at);
    if (place !== this.place) this.report('place', this.x, this.y, 0, 0, undefined, `${PLACE_NAMES[place]}!`);
    this.place = place;
    if (this.metres >= TUNING.home && !this.isHome && !this.warp) {
      this.isHome = true;
      this.report('home', this.x, this.y, 0, TUNING.points.home);
    }

    this.pull(dt);
    this.shoot(dt);
    this.act(dt);
    this.collect();
    this.watch();
    this.remember();
    const body = TUNING.hitRadius * TUNING.inFlight * this.size;
    for (const obstacle of this.obstacles) {
      const ahead = obstacle.at - this.at;
      const { x, y } = obstacle.path;
      if (obstacle.stage !== undefined && ahead < DEBUT) {
        this.stage = obstacle.stage;
        obstacle.stage = undefined;
        this.report('stage', x, y, ahead, 0, undefined, STAGES[this.stage].name);
      }
      if (obstacle.debut && ahead < DEBUT) {
        // A boss that has gone already does not get furious any more.
        if (!obstacle.boss?.turn || (this.boss && obstacle.pushed === undefined)) this.report('debut', x, y, ahead, 0, obstacle, obstacle.debut);
        obstacle.debut = undefined;
        if (obstacle.boss?.turn === 0) {
          const { kind, left, from, pays } = obstacle.boss;
          this.boss = { kind, left: left + 1, count: from.length, pays, furious: false, storm: false, shell: false };
        }
      }
      if (this.boss && this.fights(obstacle) && obstacle.boss?.turn && ahead < DEBUT && obstacle.pushed === undefined) {
        this.boss.furious ||= obstacle.boss.furious;
        if (obstacle.boss.storm && !this.boss.storm) this.storm();
      }
      if (obstacle.gates) {
        if (!obstacle.struck && ahead <= TUNING.gates.metres && !this.boss) {
          obstacle.struck = true;
          this.report('choose', x, y, ahead, 0, obstacle, 'Pick a gate!');
        }
        if (ahead <= 0 && obstacle.taken === undefined) {
          obstacle.taken = this.gate;
          this.accept(obstacle.gates[obstacle.taken], obstacle);
        }
        continue;
      }
      if (obstacle.portal) continue;
      if (!obstacle.struck && ahead <= obstacle.strikes) {
        obstacle.struck = true;
        if (obstacle.pushed === undefined && obstacle.strikes > 0) this.report('strike', x, y, ahead, 0, obstacle);
        const { boss } = obstacle;
        if (obstacle.horn && obstacle.pushed === undefined) {
          this.blow = { way: obstacle.horn, left: 1 };
          this.report('horn', this.x, this.y, 0);
        }
        if (boss && this.boss && obstacle.pushed === undefined) {
          if (this.mirror && obstacle.flyers.length > 0) this.sendBack(obstacle);
          if (boss.gust && this.boss.storm) {
            this.blow = { way: boss.gust, left: 1 };
            this.report('gust', this.x, this.y, 0);
          }
          // With his armor on he shrugs off one hit.
          if (copyOf(boss.copied) === 'shell') this.boss.shell = true;
        }
        if (obstacle.freezes && obstacle.pushed === undefined && !obstacle.passed && this.safe === 0) {
          this.frozen = TUNING.bosses.freeze;
          this.report('freeze', this.x, this.y, 0);
        }
      }
      // A close call, judged as he passes it.
      if (ahead <= 0 && ahead > -this.speed * dt && obstacle.pushed === undefined && this.safe === 0 && !this.learning && obstacle.bars.length + obstacle.flyers.length > 0) {
        const spare = roomToSpare(this.x, this.y, ahead, obstacle, body);
        if (spare > 0 && !obstacle.passed) this.judge(spare);
      }
      if (ahead <= 0 && ahead > -this.speed * dt) this.outlast(obstacle);
    }
    const hit = this.obstacles.findIndex((obstacle) => touches(this.x, this.y, obstacle.at - this.at, obstacle, body));
    if (hit < 0) return;
    if (this.learning && this.safe === 0) {
      const [bumped] = this.obstacles.splice(hit, 1);
      this.speed *= 0.5;
      this.report('bump', this.x, this.y, bumped.at - this.at, 0, bumped);
      return;
    }
    if (this.safe === 0 && this.shell) {
      this.crackShell(this.obstacles[hit]);
      return;
    }
    if (this.safe === 0 && this.sides.length > 0) {
      this.swap(this.obstacles[hit]);
      return;
    }
    if (this.safe === 0 && this.hearts <= 1) {
      const by = this.obstacles[hit];
      const part = touched(this.x, this.y, by.at - this.at, by, body);
      this.perish(part ? causeOf(part, by) : null);
      return;
    }
    const [obstacle] = this.obstacles.splice(hit, 1);
    const rammed = this.safe > 0 && obstacle.flyers.find(({ look }) => RAMS.includes(look))?.look;
    if (this.safe === 0) {
      this.hurt(obstacle);
      this.outlast(obstacle);
      return;
    }
    this.report('smash', this.x, this.y, obstacle.at - this.at, TUNING.points.smash, obstacle);
    if (rammed && this.boss) this.ram(rammed, this.boss);
    else this.outlast(obstacle);
  }

  /** He flew right into a boss, with a firework burning. */
  private ram(look: Flyer['look'], boss: NonNullable<Flight['boss']>): void {
    if (look === 'king' || look === 'rival') {
      this.outlastBy(1);
      this.wound();
    } else if (this.warp) {
      this.beatBoss(boss);
    } else if (look === 'eagle' && !boss.storm) {
      // It isn't done yet: what is still to come is a storm.
      const { storm } = TUNING.bosses;
      const coming = this.obstacles.filter((obstacle) => this.fights(obstacle) && obstacle.at > this.at && obstacle.pushed === undefined);
      const left = Math.min(storm, coming.length + this.course.brew(Math.min(storm, coming.length), this.points));
      coming.forEach((obstacle, i) => {
        obstacle.boss!.left = left - 1 - i;
        if (i >= left) obstacle.pushed = 0;
        obstacle.boss!.storm = true;
        obstacle.boss!.gust ??= i % 2 ? 1 : -1;
      });
      boss.left = left;
      if (left === 0) this.beatBoss(boss);
      else this.storm();
    } else {
      // It takes its other attacks with it.
      this.course.chaseOff(boss.kind, this.points);
      this.beatBoss(boss);
    }
  }

  /** The eagle comes back, with a storm. */
  private storm(): void {
    if (!this.boss) return;
    this.boss.storm = true;
    this.report('storm', this.x, this.y, 0, 0, undefined, STORM.comes);
  }

  /** This attack flies through the ring, and comes out behind the boss. */
  private sendBack(obstacle: Obstacle): void {
    this.mirror = false;
    const { x, y } = obstacle.path;
    this.fling = { age: 0, look: obstacle.flyers[0].look, count: Math.min(6, obstacle.flyers.length), x, y };
    obstacle.pushed = 0;
    this.report('sent', x, y, 20, TUNING.points.sent);
  }

  private outlastBy(attacks: number): void {
    if (this.boss) this.boss.left = Math.max(1, this.boss.left - attacks);
  }

  /** He loses a heart. */
  private hurt(obstacle?: Obstacle): void {
    this.hearts -= 1;
    this.safe = TUNING.hearts.safe;
    this.calm();
    this.spill();
    this.report('hurt', this.x, this.y, obstacle ? obstacle.at - this.at : 0, 0, obstacle);
  }

  /** That was his last heart. With a second hatch he starts again, once. */
  private perish(cause: Cause | null): void {
    if (this.hatch && !this.hatched) {
      const { safe, metres } = TUNING.hatch;
      this.hatch = false;
      this.hatched = true;
      this.hearts = 1;
      this.safe = safe;
      this.calm();
      this.spill();
      for (const obstacle of this.clear(metres)) this.outlast(obstacle);
      // What he hit is right here.
      for (const obstacle of this.obstacles) if (Math.abs(obstacle.at - this.at) < 4 && !obstacle.portal) obstacle.passed = true;
      this.report('hatched', this.x, this.y, 0);
      return;
    }
    this.cause = cause;
    this.hearts = 0;
    this.crashed = true;
  }

  /** A hit breaks the golden egg he carries, and his chain of portals. */
  private spill(): void {
    this.chain = 0;
    this.chained = 0;
    if (this.powers.egg === 0) return;
    this.powers.egg = 0;
    this.report('spilt', this.x, this.y, 0);
  }

  /** The eggshell takes the hit, and its pieces fly at the enemies nearby. */
  private crackShell(obstacle: Obstacle): void {
    const { metres, safe } = TUNING.eggshell;
    this.shell = false;
    this.safe = Math.max(this.safe, safe);
    obstacle.passed = true;
    this.report('cracked', this.x, this.y, obstacle.at - this.at, 0, obstacle);
    this.knock(-4, metres, () => true, 'pop');
    this.outlast(obstacle);
  }

  /** Moves on whatever he dropped, threw, lit or hangs from. */
  private act(dt: number): void {
    const { points } = TUNING;
    if (this.fling && (this.fling.age += dt) >= TUNING.bosses.returns) {
      this.fling = null;
      this.wound();
    }
    if (this.bomb && (this.bomb.age += dt) >= TUNING.bomb.falls) {
      const { x, y } = this.bomb;
      this.bomb = null;
      const { metres } = TUNING.bomb;
      let hit = this.knock(-5, metres, (spot) => spot.y < y);
      for (const obstacle of this.obstacles) {
        const ahead = obstacle.at - this.at;
        if (ahead < -5 || ahead > metres || obstacle.pushed !== undefined || obstacle.wheel || this.unfired(obstacle)) continue;
        const low = obstacle.bars.filter((bar) => Math.max(bar.ay, bar.by) < y);
        if (low.length === 0) continue;
        obstacle.bars = obstacle.bars.filter((bar) => !low.includes(bar));
        hit += low.length;
      }
      this.report('blast', x, 1, 6, hit * points.blast);
      this.strike();
    }
    const { boomerang } = this;
    if (boomerang) {
      const { seconds, metres, out, back } = TUNING.boomerang;
      const far = () => Math.sin(Math.min(1, boomerang.age / seconds) * Math.PI) * metres;
      const before = far();
      boomerang.age += dt;
      const now = far();
      const reach = now > before ? out : back;
      this.knock(Math.min(before, now) - 3, Math.max(before, now) + 3, (spot) => Math.hypot(spot.x - this.x, spot.y - this.y) < reach, 'pop');
      if (before <= now && boomerang.age * 2 > seconds - dt * 2) this.strike();
      // It turns, and comes back to where he is.
      const home = Math.max(0, boomerang.age / seconds - 0.5) * 2;
      boomerang.x += (this.x - boomerang.x) * home * 0.3;
      boomerang.y += (this.y - boomerang.y) * home * 0.3;
      if (boomerang.age >= seconds) this.boomerang = null;
    }
    if (this.door && (this.door.age += dt) >= TUNING.gun.opens) this.hop();
    if (this.decoy) this.tempt(this.decoy, dt);
    if (this.swing && (this.swing.left -= dt) <= 0) this.swing = null;
    if (this.riding !== null) {
      this.riding += dt;
      this.safe = Math.max(this.safe, 0.1);
      if (this.riding >= TUNING.rocket.seconds) {
        this.riding = null;
        this.report('explode', this.x, this.y, 0);
        if (this.shell) {
          this.shell = false;
          this.safe = TUNING.eggshell.safe;
        } else if (this.hearts <= 1) this.perish('rocket');
        else this.hurt();
      }
    }
    if (this.powers.chili > 0) {
      const { metres, wide } = TUNING.chili;
      const near = (spot: { x: number; y: number }, ahead: number) => Math.hypot(spot.x - this.x, spot.y - this.y) < wide + ahead * 0.03;
      this.knock(-1, metres, (spot, _, ahead) => near(spot, ahead), 'burn');
      for (const obstacle of this.obstacles) {
        const ahead = obstacle.at - this.at;
        if (ahead < 0 || ahead > metres || obstacle.pushed !== undefined) continue;
        // Wood burns too.
        obstacle.bars = obstacle.bars.filter((bar) => {
          if ((bar.look !== 'log' && bar.look !== 'branch') || distanceToBar(this.x, this.y, bar) > wide) return true;
          this.report('burn', this.x, this.y, ahead, points.corn);
          return false;
        });
      }
      if (this.boss && this.open && this.powers.chili > TUNING.chili.seconds - dt * 1.5) this.strike();
    }
    if (this.powers.fiesta > 0) {
      for (const obstacle of this.obstacles) {
        const ahead = obstacle.at - this.at;
        if (ahead < 5 || ahead > TUNING.fiesta.metres || obstacle.pushed !== undefined || obstacle.flyers.length === 0 || this.unfired(obstacle)) continue;
        for (const flyer of obstacle.flyers.splice(0)) {
          const { x, y } = flyerAt(flyer, ahead);
          if (y > TUNING.bounds.low) this.pickups.push({ kind: 'coin', at: obstacle.at, x, y, to: obstacle.path });
          this.report('turned', x, y, ahead);
        }
      }
    }
  }

  /** The wooden chick flies to the far corner, and enemies fly after it. */
  private tempt(decoy: NonNullable<Flight['decoy']>, dt: number): void {
    decoy.left -= dt;
    const next = this.obstacles.find(({ at, gates, portal }) => at > this.at && !gates && !portal);
    // As far from the way through as it gets.
    const corner = ({ x, y }: { x: number; y: number }) => ({ x: x > 0 ? -8.5 : 8.5, y: y > 8 ? 3 : 13 });
    if (next) {
      const to = corner(next.path);
      const share = 1 - Math.exp(-2.5 * dt);
      decoy.x += (to.x - decoy.x) * share;
      decoy.y += (to.y - decoy.y) * share;
    }
    for (const obstacle of this.obstacles) {
      const ahead = obstacle.at - this.at;
      if (obstacle.lured || ahead < 10 || ahead > TUNING.decoy.metres || obstacle.flyers.length === 0 || obstacle.pushed !== undefined) continue;
      obstacle.lured = true;
      const to = corner(obstacle.path);
      obstacle.flyers.forEach((flyer, i) => {
        const from = flyerAt(flyer, ahead);
        const angle = i * 2.4;
        Object.assign(flyer, { from, starts: ahead, x: to.x + Math.cos(angle) * 1.2, y: to.y + Math.sin(angle) * 1.2, weaveX: 0, weaveY: 0, dash: 0, arc: 0 });
      });
    }
    if (decoy.left <= 0) this.decoy = null;
  }

  /** Keeps an eye on the boss: when it is about to attack, and when it can be hit. */
  private watch(): void {
    const was = this.warned;
    this.warned = false;
    this.open = false;
    if (!this.boss) {
      this.aimed = false;
      return;
    }
    const attacks = this.obstacles.filter((obstacle) => this.fights(obstacle) && obstacle.pushed === undefined);
    const next = attacks.find(({ struck }) => !struck);
    const seconds = next ? (next.at - this.at - next.strikes) / this.speed : Infinity;
    this.warned = seconds <= TUNING.bosses.warn;
    // It has to have attacked once: before that it is still on its way.
    this.open = !this.warned && (next?.boss?.turn ?? 1) > 0;
    if (this.warned && !was) {
      const { x, y } = next!.boss!.from[0];
      this.report('warn', x, y, TUNING.bosses.ahead, 0, next);
    }
    if (this.aimed && this.open) {
      this.aimed = false;
      this.wound();
    }
  }

  /** Aims what he fired or threw at the boss. It hits right away, or as soon as the boss is open. */
  private strike(): void {
    // Nothing gets past her portals but what comes through them.
    if (this.boss && this.boss.kind !== 'witch') this.aimed = true;
    this.watch();
  }

  /** How close he came to what he just passed. Close calls in a row are worth more and more. */
  private judge(spare: number): void {
    if (spare < TUNING.closeCall) {
      this.combo += 1;
      this.missed = 0;
      this.report('close', this.x, this.y, 0, TUNING.points.close * this.times);
      this.happened[this.happened.length - 1].times = this.times;
    } else if (this.combo > 0 && ++this.missed >= TUNING.combo.misses) this.calm();
  }

  /** The row of close calls is over. */
  private calm(): void {
    this.combo = 0;
    this.missed = 0;
  }

  /** He hits the boss, if there is one: it makes fewer attacks. */
  private wound(): void {
    const { boss } = this;
    if (!boss) return;
    const { wound, ahead } = TUNING.bosses;
    const { x, y } = this.obstacles.find((obstacle) => this.fights(obstacle) && obstacle.at > this.at)?.boss?.from[0] ?? { x: 0, y: 11 };
    if (boss.shell) {
      boss.shell = false;
      this.report('cracked', x, y, ahead);
      return;
    }
    if (!this.warp) this.course.shorten(boss.kind, wound, this.points);
    boss.left = Math.max(0, boss.left - wound);
    for (const obstacle of this.obstacles) {
      if (!obstacle.boss || !this.fights(obstacle)) continue;
      obstacle.boss.left -= wound;
      // These don't come any more.
      if (obstacle.boss.left < 0) obstacle.pushed ??= 0;
    }
    this.report('wound', x, y, ahead);
    if (boss.left === 0) this.beatBoss(boss);
  }

  /** What was in the gate he flew through. Gifts may go over what he can normally carry. */
  private accept(gift: Gift, obstacle: Obstacle): void {
    this.gifts[gift] += 1;
    if (gift === 'heart') this.hearts += 1;
    else if (gift === 'firework') this.fireworks += 2;
    else if (gift === 'sword' || gift === 'shield') this.carries[gift] += 2;
    this.report('gift', this.x, this.y, 0, 0, obstacle, `${GIFT_NAMES[gift]}!`);
  }

  /** Off to another world. Everything here waits for him. */
  private enter({ x, y }: Pickup, portal: Portal): void {
    const { obstacles, pickups, boss, conditions, handling, past } = this;
    const { chain, safe, space } = TUNING.warp;
    const coming = behind(portal, { at: this.at, x, y }, handling, this.course.pace, {
      obstacles: [...past.obstacles, ...obstacles.filter(({ at }) => at < this.at - 1)], track: past.track,
    });
    if (portal.realm === 'space') this.handling = { ...handling, sink: handling.sink * space.sink, settle: handling.settle * space.settle };
    this.warp = {
      realm: portal.realm, twist: portal.twist, handling, from: this.at, until: coming[coming.length - 1].at, x, y, coming,
      // The other portal closes.
      waiting: { obstacles: obstacles.splice(0), pickups: pickups.splice(0).filter(({ kind }) => kind !== 'portal'), boss, conditions },
    };
    this.door = null;
    this.blow.left = 0;
    this.safe = Math.max(this.safe, safe);
    this.boss = null;
    this.mirror = false;
    this.fling = null;
    this.cobs.length = 0;
    this.report('warp', this.x, this.y, 0, 0, undefined, `${portal.twist ? TWIST_NAMES[portal.twist] : REALM_NAMES[portal.realm]}!`);
    this.chain += 1;
    if (this.chain < chain.portals) return;
    this.chain = 0;
    this.chained = chain.seconds;
    this.report('chain', this.x, this.y, 0, 0, undefined, `Warp chain! Points ×${chain.worth}`);
  }

  /** Back to where he left. */
  private leave({ from, waiting, twist, realm, handling }: Warp): void {
    const { points, warp } = TUNING;
    const reward = points.warp + (twist === 'glitch' ? points.glitch : twist && isRisky({ realm, seed: 0, twist }) ? points.risk : 0);
    this.report('back', this.x, this.y, 0, reward, undefined, 'Welcome back!');
    this.warp = null;
    this.handling = handling;
    this.blow.left = 0;
    this.door = null;
    this.warped += this.at - from;
    this.at = from;
    this.obstacles.splice(0, this.obstacles.length, ...waiting.obstacles);
    this.pickups.splice(0, this.pickups.length, ...waiting.pickups);
    this.boss = waiting.boss;
    this.conditions = waiting.conditions;
    this.cobs.length = 0;
    this.safe = Math.max(this.safe, warp.safe);
    // Room to find his way again.
    for (const obstacle of this.clear(warp.clear)) this.outlast(obstacle);
  }

  /** Keeps the last seconds in mind, for the time portal. */
  private remember(): void {
    if (this.warp) return;
    const { track, obstacles } = this.past;
    if (this.time - (track.at(-1)?.time ?? -1) < 0.1) return;
    track.push({ time: this.time, at: this.at, x: this.x, y: this.y });
    while (track[0].time < this.time - TUNING.warp.rewind) track.shift();
    while (obstacles.length > 6 && obstacles[0].at < track[0].at) obstacles.shift();
  }

  /** The magnet draws coins towards him. */
  private pull(dt: number): void {
    const reach = this.powers.magnet > 0 ? TUNING.magnet.metres : this.gifts.magnet * TUNING.gates.pull;
    if (reach === 0) return;
    const share = 1 - Math.exp(-9 * dt);
    for (const pickup of this.pickups) {
      const ahead = pickup.at - this.at;
      if (pickup.kind !== 'coin' || ahead < 0 || ahead > reach) continue;
      pickup.x += (this.x - pickup.x) * share;
      pickup.y += (this.y - pickup.y) * share;
    }
  }

  /** The corn cannon shoots the nearest animals out of his way. */
  private shoot(dt: number): void {
    const { every, flies, metres } = TUNING.corn;
    for (let i = this.cobs.length - 1; i >= 0; i--) {
      const cob = this.cobs[i];
      cob.age += dt;
      if (cob.age < flies * (cob.target ? 1 : 2)) continue;
      this.cobs.splice(i, 1);
      if (!cob.target) continue;
      const { flyer, obstacle } = cob.target;
      const place = obstacle.flyers.indexOf(flyer);
      if (place < 0) continue;
      const ahead = obstacle.at - this.at;
      const { x, y } = flyerAt(flyer, ahead);
      obstacle.flyers.splice(place, 1);
      this.report('pop', x, y, ahead, TUNING.points.corn);
    }
    this.untilCob -= dt;
    if (this.powers.corn === 0 || this.untilCob > 0) return;
    this.untilCob = every;
    this.cobs.push({ age: 0, x: this.x, y: this.y, target: this.aim(metres) });
  }

  /** The nearest animal that no cob is on its way to. Piranhas have to come out of the water first. */
  private aim(metres: number): Cob['target'] {
    const taken = new Set(this.cobs.map(({ target }) => target?.flyer));
    for (const obstacle of this.obstacles) {
      const ahead = obstacle.at - this.at;
      if (ahead < 3 || ahead > metres || obstacle.pushed !== undefined || this.unfired(obstacle)) continue;
      const away = (flyer: Flyer) => Math.hypot(flyer.x - this.x, flyer.y - this.y);
      const [flyer] = obstacle.flyers
        .filter((one) => ANIMALS.includes(one.look) && !taken.has(one) && flyerAt(one, ahead).y > 0)
        .sort((one, other) => away(one) - away(other));
      if (flyer) return { flyer, obstacle };
    }
    return undefined;
  }

  /** True for an attack of the boss that is here now. In a rush the first attacks of the next one can be in sight already. */
  private fights({ boss }: Obstacle): boolean {
    return boss !== undefined && boss.kind === this.boss?.kind;
  }

  /** What a boss hasn't thrown yet can't be cleared away. */
  private unfired({ at, boss }: Obstacle): boolean {
    return boss !== undefined && at - this.at > TUNING.bosses.ahead;
  }

  /** One attack less to go, if it was one. */
  private outlast({ boss }: Obstacle): void {
    if (!boss || boss.kind !== this.boss?.kind) return;
    this.boss.left = Math.min(this.boss.left, boss.left);
    if (this.boss.left === 0) this.beatBoss(this.boss);
  }

  private beatBoss({ kind, count, pays }: NonNullable<Flight['boss']>): void {
    this.boss = null;
    this.beaten = kind;
    const { warp } = this;
    if (warp) {
      // That was the ambush. The way back opens sooner.
      const back = warp.coming.at(-1) ?? this.obstacles.find(({ portal }) => portal);
      warp.coming = warp.coming.filter((obstacle) => !obstacle.boss);
      if (back && warp.coming.includes(back)) back.at = warp.until = Math.min(warp.until, Math.max(this.at + SIGHT * 0.5, ...this.obstacles.map(({ at }) => at + 40)));
      this.report('part', this.x, this.y, 0);
    } else this.wins += 1;
    this.mirror = false;
    this.fling = null;
    if (this.rush && this.wins >= BOSSES.length) this.finished = true;
    // Only its own attacks: in a rush the next boss is close behind.
    for (const obstacle of this.obstacles) if (obstacle.boss?.kind === kind) obstacle.passed = true;
    this.report('won', this.x, this.y, 0, Math.round(TUNING.points.boss[kind] * pays) * (kind === 'eagle' ? count : 1));
  }

  /** He is lost, but one of his clones flies on in his place. */
  private swap(obstacle: Obstacle): void {
    this.report('swap', this.x, this.y, obstacle.at - this.at, 0, obstacle);
    this.calm();
    this.spill();
    const { aside, safe } = TUNING.clone;
    const { side } = TUNING.bounds;
    const place = (way: number) => Math.min(side, Math.max(-side, this.x + way * aside));
    // The clone with the most room takes over.
    const room = (way: number) => roomToSpare(place(way), this.y, obstacle.at - this.at, obstacle);
    const best = this.sides.reduce((a, b) => (room(b) > room(a) ? b : a));
    this.x = place(best);
    this.sides = this.sides.filter((way) => way !== best);
    if (this.sides.length === 0) this.clones = 0;
    this.safe = safe;
    // The crash is over: the clone flies past what he hit.
    obstacle.passed = true;
  }

  /** True if he, or one of his clones, is close enough to take it. */
  private takes({ kind, x, y, at }: Pickup): boolean {
    const { aside } = TUNING.clone;
    // Only he can be thrown by the wind, or go through a portal.
    const bodies = kind === 'gush' || kind === 'portal' || kind === 'page' ? [0] : [0, ...this.sides];
    return bodies.some((side) => Math.hypot(x - this.x - side * aside, y - this.y, at - this.at) <= reachFor(kind));
  }

  private collect(): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pickup = this.pickups[i];
      const ahead = pickup.at - this.at;
      if (pickup.portal && !pickup.seen && ahead < DEBUT) {
        // Where they lead is a surprise.
        for (const one of this.pickups) if (one.portal && one.at === pickup.at) one.seen = true;
        this.report('portal', pickup.x, pickup.y, ahead, 0, undefined, 'Left or right?');
      }
      if (!this.takes(pickup)) continue;
      this.pickups.splice(i, 1);
      if (pickup.portal) {
        this.enter(pickup, pickup.portal);
        return;
      }

      let points = 0;
      if (pickup.kind === 'coin') {
        this.coins += 1 + this.gifts.coins;
        points = TUNING.points.coin * (isWild(this.conditions.sky) ? TUNING.wildCoins : 1);
      } else if (pickup.kind === 'firework') {
        this.fireworks = Math.max(this.fireworks, Math.min(TUNING.firework.most, this.fireworks + 1));
      } else if (pickup.kind === 'gush') {
        points = TUNING.points.gush;
        this.gush = TUNING.gush.seconds;
        this.throwTo(pickup.to);
      } else if (pickup.kind === 'ring') {
        if (!this.boss) continue;
        this.mirror = true;
      } else if (pickup.kind === 'page') {
        points = TUNING.points.page;
      } else if (pickup.kind !== 'portal') {
        this.grant(pickup.kind, pickup.roll);
        continue;
      }
      this.report(pickup.kind, pickup.x, pickup.y, ahead, points);
    }
  }

  /** Gives him a power. `roll` decides what is in a balut. */
  grant(kind: Power, roll = 0): void {
    let points = 0;
    this.course.copied = kind;
    if (kind === 'balut') {
      const inside = crack(roll);
      this.report('balut', this.x, this.y, 0, 0, undefined, POWER_NAMES[inside]);
      if (inside === 'dizzy' || inside === 'heavy') {
        this.powers[inside] = TUNING[inside].seconds;
        this.report(inside, this.x, this.y, 0);
      } else this.grant(inside);
      return;
    }
    if (kind === 'clone') {
      this.clones = TUNING.clone.seconds;
      this.sides = [-1, 1];
    } else if (kind === 'rebirth' || (kind === 'hatch' && (this.hatch || this.hatched))) {
      // He hatches only once more. After that the egg is worth a heart.
      this.hearts = Math.max(this.hearts, Math.min(this.mostHearts, this.hearts + 1));
      kind = 'rebirth';
    } else if (isKept(kind)) {
      if (kind === 'hatch') this.hatch = true;
      else this.shell = true;
    } else if (isItem(kind)) {
      this.items.unshift(kind);
      this.items.length = Math.min(this.items.length, TUNING.items.most);
    } else if (isCarried(kind)) {
      const has = this.carries[kind];
      this.carries[kind] = Math.max(has, Math.min(TUNING[kind].most, has + 1));
    } else if (isTimed(kind)) this.powers[kind] = TUNING[kind].seconds;
    else points = this.clear(TUNING.push.metres).length * TUNING.points.push;
    this.report(kind, this.x, this.y, 0, points);
  }

  private report(kind: Happening['kind'], x: number, y: number, ahead: number, value = 0, obstacle?: Obstacle, note?: string): void {
    const points = Math.round(value * this.worth);
    this.bonus += points;
    this.happened.push({ kind, points, x, y, ahead, obstacle, note });
  }

  private lookAhead(): void {
    while (this.obstacles.length > 0 && this.obstacles[0].at < this.at - 15) {
      const gone = this.obstacles.shift()!;
      if (!this.warp && gone.pushed === undefined) this.past.obstacles.push(gone);
    }
    while (this.pickups.length > 0 && this.pickups[0].at < this.at - 15) this.pickups.shift();
    if (this.warp) {
      const { coming } = this.warp;
      while (coming.length > 0 && coming[0].at < this.at + SIGHT) {
        const obstacle = coming.shift()!;
        this.obstacles.push(obstacle);
        this.pickups.push(...obstacle.pickups);
      }
      return;
    }
    while (this.course.upcoming < this.at + SIGHT) {
      const { upcoming } = this.course;
      const obstacle = this.course.next(this.points, this.weather.worst(this.lastMade, upcoming, this.handling));
      this.lastMade = upcoming;
      this.obstacles.push(obstacle);
      this.pickups.push(...obstacle.pickups);
    }
  }
}
