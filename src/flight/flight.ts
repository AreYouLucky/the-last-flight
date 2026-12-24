import { CLIFF_HEIGHT, STAGES, STANDING_HEIGHT, TAKE_OFF, TUNING } from '../config.ts';
import { type Boss } from './bosses.ts';
import { Course, type Flyer, type Obstacle, flyerAt, roomToSpare, touches } from './course.ts';
import { type Handling, type Kit, handlingOf } from './equipment.ts';
import { type Carried, type Pickup, TIMED, type Timed, isTimed, reachFor, isCarried } from './pickups.ts';
import { PLACE_NAMES, placeAt } from './places.ts';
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
    | 'won' | 'place' | 'home' | 'stage' | 'pop' | 'freeze' | 'slash' | 'guard';
  points: number;
  x: number;
  y: number;
  ahead: number;
  /** The obstacle that broke, or struck. */
  obstacle?: Obstacle;
  /** What to call out: a new danger, place or stage. */
  note?: string;
}

/** A cob from the corn cannon. Without a `target` it just flies ahead. */
export interface Cob {
  /** Seconds since it was shot, from (x, y). */
  age: number;
  x: number;
  y: number;
  target?: { flyer: Flyer; obstacle: Obstacle };
}

/** What the corn cannon can hit. */
const ANIMALS: Flyer['look'][] = ['bird', 'bat', 'piranha', 'snake', 'yetimite'];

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
  private untilCob = 0;
  /** The boss that is after him, the attacks still to come, and how many eagles or saucers there are. */
  boss: { kind: Boss; left: number; count: number } | null = null;
  /** The last boss he beat, or that gave up. */
  beaten: Boss | null = null;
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

  constructor(kit: Kit, random?: () => number) {
    this.handling = handlingOf(kit);
    this.course = new Course(this.handling, random);
    this.weather = new Weather(random);
    this.conditions = this.weather.at(0, this.handling);
    this.lookAhead();
  }

  get metres(): number {
    return Math.max(0, Math.floor(this.at));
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
    return 1 - (1 - size) * Math.min(1, this.powers.tiny / growing);
  }

  /** Lights a firework, if he has one and none is burning. */
  fire(): void {
    if (this.fireworks === 0 || this.boost > 0 || this.crashed) return;
    this.fireworks -= 1;
    this.boost = TUNING.firework.seconds;
    this.safe = this.boost + TUNING.firework.safeAfter;
    this.report('fire', this.x, this.y, 0);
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
  }

  /** Takes everything out of his way, this many metres ahead. */
  private clear(metres: number): Obstacle[] {
    const cleared = this.obstacles.filter(({ at, pushed }) => at >= this.at && at - this.at <= metres && pushed === undefined);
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
    this.conditions = darken(this.weather.at(this.at, handling), pace.share('dark', this.at), pace.share('dread', this.at), handling, lit);
    if (this.conditions.sky !== sky) this.report('weather', this.x, this.y, 0);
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
    const slowed = this.powers.slow > 0 && this.boost === 0 ? TUNING.slow.speed : 1;
    this.speed = ease(this.speed, pace.speedAt(this.at) * handling.speed * rush * slowed, rush > 1 || slowed < 1 ? 6 : 2);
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

    const { place } = placeAt(this.at);
    if (place !== this.place) this.report('place', this.x, this.y, 0, 0, undefined, `${PLACE_NAMES[place]}!`);
    this.place = place;
    if (this.at >= TUNING.home && !this.isHome) {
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
        this.report('debut', x, y, ahead, 0, obstacle, obstacle.debut);
        obstacle.debut = undefined;
        if (obstacle.boss) {
          const { kind, left, from } = obstacle.boss;
          this.boss = { kind, left: left + 1, count: from.length };
        }
      }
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
        if (spare > 0 && spare < TUNING.closeCall) this.report('close', this.x, this.y, 0, TUNING.points.close);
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
      this.hearts = 0;
      this.crashed = true;
      return;
    }
    const [obstacle] = this.obstacles.splice(hit, 1);
    const rammed = this.safe > 0 && obstacle.flyers.some(({ look }) => look === 'eagle');
    if (this.safe === 0) {
      this.hearts -= 1;
      this.safe = TUNING.hearts.safe;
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

  /** The magnet draws coins towards him. */
  private pull(dt: number): void {
    if (this.powers.magnet === 0) return;
    const share = 1 - Math.exp(-9 * dt);
    for (const pickup of this.pickups) {
      const ahead = pickup.at - this.at;
      if (pickup.kind !== 'coin' || ahead < 0 || ahead > TUNING.magnet.metres) continue;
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

  private beatBoss({ kind, count }: NonNullable<Flight['boss']>): void {
    this.boss = null;
    this.beaten = kind;
    for (const obstacle of this.obstacles) if (obstacle.boss) obstacle.passed = true;
    this.report('won', this.x, this.y, 0, TUNING.points.boss[kind] * (kind === 'eagle' ? count : 1));
  }

  /** He is lost, but one of his clones flies on in his place. */
  private swap(obstacle: Obstacle): void {
    this.report('swap', this.x, this.y, obstacle.at - this.at, 0, obstacle);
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
    // Only he can be thrown by the wind.
    const bodies = kind === 'gush' ? [0] : [0, ...this.sides];
    return bodies.some((side) => Math.hypot(x - this.x - side * aside, y - this.y, at - this.at) <= reachFor(kind));
  }

  private collect(): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pickup = this.pickups[i];
      const ahead = pickup.at - this.at;
      if (!this.takes(pickup)) continue;
      this.pickups.splice(i, 1);

      let points = 0;
      if (pickup.kind === 'coin') {
        this.coins += 1;
        points = TUNING.points.coin * (isWild(this.conditions.sky) ? TUNING.wildCoins : 1);
      } else if (pickup.kind === 'firework') {
        this.fireworks = Math.min(TUNING.firework.most, this.fireworks + 1);
      } else if (pickup.kind === 'clone') {
        this.clones = TUNING.clone.seconds;
        this.sides = [-1, 1];
      } else if (pickup.kind === 'rebirth') {
        this.hearts = Math.min(TUNING.hearts.most, this.hearts + 1);
      } else if (isCarried(pickup.kind)) {
        this.carries[pickup.kind] = Math.min(TUNING[pickup.kind].most, this.carries[pickup.kind] + 1);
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
    while (this.course.upcoming < this.at + SIGHT) {
      const { upcoming } = this.course;
      const obstacle = this.course.next(this.points, this.weather.worst(this.lastMade, upcoming, this.handling));
      this.lastMade = upcoming;
      this.obstacles.push(obstacle);
      this.pickups.push(...obstacle.pickups);
    }
  }
}
