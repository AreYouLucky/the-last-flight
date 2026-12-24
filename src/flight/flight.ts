import { CLIFF_HEIGHT, STANDING_HEIGHT, TAKE_OFF, TUNING } from '../config.ts';
import { Course, EAGLE_ATTACKS, type Obstacle, roomToSpare, speedAt, touches } from './course.ts';
import { type Handling, type Kit, handlingOf } from './equipment.ts';
import { PICKUP_REACH, type Pickup } from './pickups.ts';
import { PLACE_NAMES, placeAt } from './places.ts';
import { type Conditions, Weather, isWild } from './weather.ts';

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
  kind: Pickup['kind'] | 'fire' | 'smash' | 'reborn' | 'swap' | 'strike' | 'close' | 'debut' | 'weather'
    | 'won' | 'place' | 'home';
  points: number;
  x: number;
  y: number;
  ahead: number;
  /** The obstacle that broke, or struck. */
  obstacle?: Obstacle;
  /** What to call out: a new danger or place. */
  note?: string;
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
  /** Seconds since the jump. */
  time = 0;
  readonly obstacles: Obstacle[] = [];
  readonly pickups: Pickup[] = [];
  coins = 0;
  fireworks: number = TUNING.firework.first;
  /** Points on top of the distance. */
  bonus = 0;
  /** Seconds left of the firework, of being safe, and of the last gush of wind. */
  boost = 0;
  safe = 0;
  gush = 0;
  /** Seconds left of his clones, and the sides they fly on: -1 is left, 1 is right. */
  clones = 0;
  sides: number[] = [];
  /** True while he carries a rebirth. */
  rebirth = false;
  /** While the eagle is after him: the attacks still to come. */
  eagle: number | null = null;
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
    return this.metres + this.bonus;
  }

  /** Lights a firework, if he has one and none is burning. */
  fire(): void {
    if (this.fireworks === 0 || this.boost > 0 || this.crashed) return;
    this.fireworks -= 1;
    this.boost = TUNING.firework.seconds;
    this.safe = this.boost + TUNING.firework.safeAfter;
    this.report('fire', this.x, this.y, 0);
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
    this.conditions = this.weather.at(this.at, handling);
    if (this.conditions.sky !== sky) this.report('weather', this.x, this.y, 0);
    const { push, lift, drag, sink } = this.conditions;

    const ease = (value: number, target: number, rate: number) => target + (value - target) * Math.exp(-rate * dt);
    const rate = (input: number) => handling.settle * (1 - Math.abs(input)) + handling.response * (1 - drag) * Math.abs(input);
    // Between gliding, which slowly sinks, and climbing or diving as fast as he can.
    const steep = Math.abs(direction.y);
    const climb = (-handling.sink - sink) * (1 - steep) + direction.y * handling.climbSpeed * (1 - drag);
    this.vx = ease(this.vx, direction.x * handling.sideSpeed + push, rate(direction.x));
    this.vy = ease(this.vy, climb + lift, rate(direction.y));
    const { firework, gush } = TUNING;
    const rush = this.boost > 0 ? firework.speed : this.gush > 0 ? gush.speed : 1;
    this.speed = ease(this.speed, speedAt(this.at) * handling.speed * rush, rush > 1 ? 6 : 2);
    this.boost = Math.max(0, this.boost - dt);
    this.safe = Math.max(0, this.safe - dt);
    this.gush = Math.max(0, this.gush - dt);
    this.clones = Math.max(0, this.clones - dt);
    if (this.clones === 0) this.sides = [];
    for (const obstacle of this.obstacles) if (obstacle.pushed !== undefined) obstacle.pushed += dt;

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.at += this.speed * dt;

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

    this.collect();
    for (const obstacle of this.obstacles) {
      const ahead = obstacle.at - this.at;
      const { x, y } = obstacle.path;
      if (obstacle.debut && ahead < DEBUT) {
        this.report('debut', x, y, ahead, 0, obstacle, obstacle.debut);
        obstacle.debut = undefined;
        if (obstacle.eagle) this.eagle = EAGLE_ATTACKS;
      }
      if (!obstacle.struck && ahead <= obstacle.strikes) {
        obstacle.struck = true;
        if (obstacle.pushed === undefined && obstacle.strikes > 0) this.report('strike', x, y, ahead, 0, obstacle);
      }
      // A close call, judged as he passes it.
      if (ahead <= 0 && ahead > -this.speed * dt && obstacle.pushed === undefined && this.safe === 0) {
        const spare = roomToSpare(this.x, this.y, ahead, obstacle);
        if (spare > 0 && spare < TUNING.closeCall) this.report('close', this.x, this.y, 0, TUNING.points.close);
      }
      if (ahead <= 0 && ahead > -this.speed * dt) this.outlast(obstacle);
    }
    const hit = this.obstacles.findIndex((obstacle) => touches(this.x, this.y, obstacle.at - this.at, obstacle));
    if (hit < 0) return;
    if (this.safe === 0 && this.sides.length > 0) {
      this.swap(this.obstacles[hit]);
      return;
    }
    if (this.safe === 0 && !this.rebirth) {
      this.crashed = true;
      return;
    }
    const [obstacle] = this.obstacles.splice(hit, 1);
    const rammed = this.safe > 0 && obstacle.flyers.some(({ look }) => look === 'eagle');
    if (this.safe === 0) {
      this.rebirth = false;
      this.safe = TUNING.rebirth.safe;
      this.report('reborn', this.x, this.y, obstacle.at - this.at, 0, obstacle);
      this.outlast(obstacle);
      return;
    }
    this.report('smash', this.x, this.y, obstacle.at - this.at, TUNING.points.smash, obstacle);
    if (rammed && this.eagle !== null) this.beatEagle();
    else this.outlast(obstacle);
  }

  /** One attack less to go, if it was one. */
  private outlast({ eagle }: Obstacle): void {
    if (!eagle || this.eagle === null) return;
    this.eagle = Math.min(this.eagle, eagle.left);
    if (this.eagle === 0) this.beatEagle();
  }

  /** It gives up, and takes its other attacks with it. */
  private beatEagle(): void {
    this.eagle = null;
    this.course.chaseOffEagle();
    for (const obstacle of this.obstacles) if (obstacle.eagle) obstacle.passed = true;
    this.report('won', this.x, this.y, 0, TUNING.points.eagle);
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
    return bodies.some((side) => Math.hypot(x - this.x - side * aside, y - this.y, at - this.at) <= PICKUP_REACH[kind]);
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
        this.rebirth = true;
      } else if (pickup.kind === 'push') {
        for (const obstacle of this.obstacles) {
          const far = obstacle.at - this.at;
          if (far < 0 || far > TUNING.push.metres || obstacle.pushed !== undefined) continue;
          obstacle.pushed = 0;
          points += TUNING.points.push;
        }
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

  private report(kind: Happening['kind'], x: number, y: number, ahead: number, points = 0, obstacle?: Obstacle, note?: string): void {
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
