import { CLIFF_HEIGHT, STAGES, STANDING_HEIGHT, TAKE_OFF, TUNING } from '../config.ts';
import { type Boss } from './bosses.ts';
import { Course, type Flyer, type Obstacle, flyerAt, roomToSpare, touched, touches } from './course.ts';
import { type Cause, causeOf } from './deaths.ts';
import { type Handling, type Kit, handlingOf } from './equipment.ts';
import { type Carried, type Pickup, TIMED, type Timed, isTimed, reachFor, isCarried } from './pickups.ts';
import { GIFT_NAMES, type Gift, type Gifts } from './gifts.ts';
import { PLACE_NAMES, placeAt } from './places.ts';
import { type Portal, REALM_NAMES, type Realm } from './portals.ts';
import { behind } from './realms.ts';
import { seeded } from './random.ts';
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
    | 'won' | 'place' | 'home' | 'stage' | 'pop' | 'freeze' | 'slash' | 'guard' | 'wound' | 'choose' | 'gift' | 'warp' | 'back';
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
  /** A hit costs one. Without any left he crashes. */
  hearts: number = TUNING.hearts.first;
  /** Seconds left of each of the other powers. */
  readonly powers = Object.fromEntries(TIMED.map((power) => [power, 0])) as Record<Timed, number>;
  readonly cobs: Cob[] = [];
  /** Close calls in a row, and the obstacles he passed since the last one. */
  combo = 0;
  missed = 0;
  /** True for the daily flight: the same course for everyone. */
  readonly daily: boolean;
  private untilCob = 0;
  /** The boss that is after him, the attacks still to come, and how many eagles or saucers there are. */
  boss: { kind: Boss; left: number; count: number; pays: number; furious: boolean } | null = null;
  /** The last boss he beat, or that gave up. */
  beaten: Boss | null = null;
  /** The world behind the last portal, while he is there. */
  warp: Warp | null = null;
  /** Metres he flew in other worlds. They are not part of `at`. */
  private warped = 0;
  /** Seconds that he is still turned to stone. */
  frozen = 0;
  readonly handling: Handling;
  conditions: Conditions;
  private readonly happened: Happening[] = [];
  private readonly course: Course;
  private readonly weather: Weather;
  /** Distance of the last obstacle that was made. */
  private lastMade = 0;
  private place = placeAt(0).place;
  private isHome = false;

  /** With a `seed` the course and the weather are the same every time. */
  constructor(kit: Kit, random?: () => number, seed?: number) {
    this.handling = handlingOf(kit);
    this.daily = seed !== undefined;
    this.course = new Course(this.handling, random, seed);
    this.weather = new Weather(seed === undefined ? random : seeded(seed));
    this.conditions = this.weather.at(0, this.handling);
    this.lookAhead();
  }

  get metres(): number {
    return Math.max(0, Math.floor(this.at + this.warped));
  }

  get points(): number {
    return this.metres + Math.floor(this.extra) + this.bonus;
  }

  /** Everything is worth this many times more. */
  get worth(): number {
    return STAGES[this.stage].worth * (this.powers.golden > 0 ? TUNING.golden.worth : 1);
  }

  /** His size: 1, or less while he is tiny. */
  get size(): number {
    const { size, growing } = TUNING.tiny;
    return (1 - (1 - size) * Math.min(1, this.powers.tiny / growing)) * TUNING.gates.small ** this.gifts.small;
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

  /** Lights a firework, if he has one and none is burning. */
  fire(): void {
    if (this.fireworks === 0 || this.boost > 0 || this.crashed) return;
    this.fireworks -= 1;
    this.boost = TUNING.firework.seconds;
    this.safe = this.boost + TUNING.firework.safeAfter;
    this.report('fire', this.x, this.y, 0);
    this.wound();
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
    this.wound();
  }

  /** Takes everything out of his way, this many metres ahead. */
  private clear(metres: number): Obstacle[] {
    const cleared = this.obstacles.filter(({ at, pushed, gates, portal }) => !gates && !portal && at >= this.at && at - this.at <= metres && pushed === undefined);
    for (const obstacle of cleared) obstacle.pushed = 0;
    return cleared;
  }

  /** What happened since the last time this was asked. */
  news(): Happening[] {
    return this.happened.splice(0);
  }

  step(seconds: number, direction: Direction): void {
    for (let left = seconds; left > 1e-6 && !this.crashed; left -= MAX_STEP) {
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
    for (const power of TIMED) this.powers[power] = Math.max(0, this.powers[power] - dt);
    const { lantern } = this.powers;
    const lit = Math.min(1, lantern * 2, (TUNING.lantern.seconds - lantern) * 3 + 0.1);
    if (this.warp) this.conditions = NO_WEATHER;
    else this.conditions = darken(this.weather.at(this.at, handling), pace.share('dark', this.at), pace.share('dread', this.at), handling, lit);
    if (this.conditions.sky !== sky && !this.warp) this.report('weather', this.x, this.y, 0);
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
    const { firework, gush } = TUNING;
    const rush = this.boost > 0 ? firework.speed : this.gush > 0 ? gush.speed : 1;
    const choosing = this.gates !== undefined;
    const slowed = choosing ? TUNING.gates.speed : this.powers.slow > 0 && this.boost === 0 ? TUNING.slow.speed : 1;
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
    for (const obstacle of this.obstacles) if (obstacle.pushed !== undefined) obstacle.pushed += dt;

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
    const { place } = placeAt(this.warp?.from ?? this.at);
    if (place !== this.place) this.report('place', this.x, this.y, 0, 0, undefined, `${PLACE_NAMES[place]}!`);
    this.place = place;
    if (this.metres >= TUNING.home && !this.isHome && !this.warp) {
      this.isHome = true;
      this.report('home', this.x, this.y, 0, TUNING.points.home);
    }

    this.pull(dt);
    this.shoot(dt);
    this.collect();
    const body = TUNING.hitRadius * this.size;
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
        if (!obstacle.boss?.turn || this.boss) this.report('debut', x, y, ahead, 0, obstacle, obstacle.debut);
        obstacle.debut = undefined;
        if (obstacle.boss?.turn === 0) {
          const { kind, left, from, pays } = obstacle.boss;
          this.boss = { kind, left: left + 1, count: from.length, pays, furious: false };
        } else if (obstacle.boss && this.boss) this.boss.furious = true;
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
        if (obstacle.freezes && obstacle.pushed === undefined && !obstacle.passed && this.safe === 0) {
          this.frozen = TUNING.bosses.freeze;
          this.report('freeze', this.x, this.y, 0);
        }
      }
      // A close call, judged as he passes it.
      if (ahead <= 0 && ahead > -this.speed * dt && obstacle.pushed === undefined && this.safe === 0) {
        const spare = roomToSpare(this.x, this.y, ahead, obstacle, body);
        if (spare > 0 && !obstacle.passed) this.judge(spare);
      }
      if (ahead <= 0 && ahead > -this.speed * dt) this.outlast(obstacle);
    }
    const hit = this.obstacles.findIndex((obstacle) => touches(this.x, this.y, obstacle.at - this.at, obstacle, body));
    if (hit < 0) return;
    if (this.safe === 0 && this.sides.length > 0) {
      this.swap(this.obstacles[hit]);
      return;
    }
    if (this.safe === 0 && this.hearts <= 1) {
      const by = this.obstacles[hit];
      const part = touched(this.x, this.y, by.at - this.at, by, body);
      this.cause = part ? causeOf(part, by) : null;
      this.hearts = 0;
      this.crashed = true;
      return;
    }
    const [obstacle] = this.obstacles.splice(hit, 1);
    const rammed = this.safe > 0 && obstacle.flyers.some(({ look }) => look === 'eagle');
    if (this.safe === 0) {
      this.hearts -= 1;
      this.safe = TUNING.hearts.safe;
      this.calm();
      this.report('hurt', this.x, this.y, obstacle.at - this.at, 0, obstacle);
      this.outlast(obstacle);
      return;
    }
    this.report('smash', this.x, this.y, obstacle.at - this.at, TUNING.points.smash, obstacle);
    if (rammed && this.boss) {
      // It takes its other attacks with it.
      this.course.chaseOff(this.points);
      this.beatBoss(this.boss);
    }
    else this.outlast(obstacle);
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
    const { x, y } = this.obstacles.find((obstacle) => obstacle.boss && obstacle.at > this.at)?.boss?.from[0] ?? { x: 0, y: 11 };
    this.course.shorten(wound, this.points);
    boss.left = Math.max(0, boss.left - wound);
    for (const obstacle of this.obstacles) {
      if (!obstacle.boss) continue;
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
    const coming = behind(portal, { at: this.at, x, y }, this.handling, this.course.pace);
    const { obstacles, pickups, boss, conditions } = this;
    this.warp = {
      realm: portal.realm, from: this.at, until: coming[coming.length - 1].at, x, y, coming,
      waiting: { obstacles: obstacles.splice(0), pickups: pickups.splice(0), boss, conditions },
    };
    this.boss = null;
    this.cobs.length = 0;
    this.report('warp', this.x, this.y, 0, 0, undefined, `${REALM_NAMES[portal.realm]}!`);
  }

  /** Back to where he left. */
  private leave({ from, waiting }: Warp): void {
    this.warp = null;
    this.warped += this.at - from;
    this.at = from;
    this.obstacles.splice(0, this.obstacles.length, ...waiting.obstacles);
    this.pickups.splice(0, this.pickups.length, ...waiting.pickups);
    this.boss = waiting.boss;
    this.conditions = waiting.conditions;
    this.cobs.length = 0;
    this.safe = Math.max(this.safe, TUNING.warp.safe);
    this.report('back', this.x, this.y, 0, TUNING.points.warp, undefined, 'Welcome back!');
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
      if (ahead < 3 || ahead > metres || obstacle.pushed !== undefined) continue;
      const away = (flyer: Flyer) => Math.hypot(flyer.x - this.x, flyer.y - this.y);
      const [flyer] = obstacle.flyers
        .filter((one) => ANIMALS.includes(one.look) && !taken.has(one) && flyerAt(one, ahead).y > 0)
        .sort((one, other) => away(one) - away(other));
      if (flyer) return { flyer, obstacle };
    }
    return undefined;
  }

  /** One attack less to go, if it was one. */
  private outlast({ boss }: Obstacle): void {
    if (!boss || !this.boss) return;
    this.boss.left = Math.min(this.boss.left, boss.left);
    if (this.boss.left === 0) this.beatBoss(this.boss);
  }

  private beatBoss({ kind, count, pays }: NonNullable<Flight['boss']>): void {
    this.boss = null;
    this.beaten = kind;
    for (const obstacle of this.obstacles) if (obstacle.boss) obstacle.passed = true;
    this.report('won', this.x, this.y, 0, Math.round(TUNING.points.boss[kind] * pays) * (kind === 'eagle' ? count : 1));
  }

  /** He is lost, but one of his clones flies on in his place. */
  private swap(obstacle: Obstacle): void {
    this.report('swap', this.x, this.y, obstacle.at - this.at, 0, obstacle);
    this.calm();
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
    const bodies = kind === 'gush' || kind === 'portal' ? [0] : [0, ...this.sides];
    return bodies.some((side) => Math.hypot(x - this.x - side * aside, y - this.y, at - this.at) <= reachFor(kind));
  }

  private collect(): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pickup = this.pickups[i];
      const ahead = pickup.at - this.at;
      if (pickup.portal && !pickup.seen && ahead < DEBUT) {
        pickup.seen = true;
        this.report('portal', pickup.x, pickup.y, ahead, 0, undefined, 'Warp portal!');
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
      } else if (pickup.kind === 'clone') {
        this.clones = TUNING.clone.seconds;
        this.sides = [-1, 1];
      } else if (pickup.kind === 'rebirth') {
        this.hearts = Math.max(this.hearts, Math.min(TUNING.hearts.most, this.hearts + 1));
      } else if (isCarried(pickup.kind)) {
        const { [pickup.kind]: has } = this.carries;
        this.carries[pickup.kind] = Math.max(has, Math.min(TUNING[pickup.kind].most, has + 1));
      } else if (isTimed(pickup.kind)) {
        this.powers[pickup.kind] = TUNING[pickup.kind].seconds;
      } else if (pickup.kind === 'push') {
        points = this.clear(TUNING.push.metres).length * TUNING.points.push;
      } else {
        points = TUNING.points.gush;
        this.gush = TUNING.gush.seconds;
        // Just hard enough to carry him to the next way through, if he lets it.
        const throwTo = (from: number, to: number, most: number) =>
          Math.min(most, Math.max(-most, (to - from) * this.handling.settle));
        this.vx = throwTo(this.x, pickup.to.x, 20);
        this.vy = throwTo(this.y, pickup.to.y, 16);
      }
      this.report(pickup.kind, pickup.x, pickup.y, ahead, points);
    }
  }

  private report(kind: Happening['kind'], x: number, y: number, ahead: number, value = 0, obstacle?: Obstacle, note?: string): void {
    const points = Math.round(value * this.worth);
    this.bonus += points;
    this.happened.push({ kind, points, x, y, ahead, obstacle, note });
  }

  private lookAhead(): void {
    while (this.obstacles.length > 0 && this.obstacles[0].at < this.at - 15) this.obstacles.shift();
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
