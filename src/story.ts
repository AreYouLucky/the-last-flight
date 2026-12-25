import * as THREE from 'three';
import { CLIFF_HEIGHT, STANDING_HEIGHT, TAKE_OFF, TUNING } from './config.ts';
import type { Boss } from './flight/bosses.ts';
import type { Flyer, Obstacle } from './flight/course.ts';
import type { EffectName } from './sound/effects.ts';
import { BANG, DUST, FEATHERS, GLITTER, SPARKS } from './world/particles.ts';
import { clamp, lerp, smooth } from './world/shapes.ts';
import type { Stage } from './world/stage.ts';

interface Shot {
  caption: string;
  seconds: number;
  start(): void;
  /** `t` is the time since the shot began, `was` the same for the frame before. */
  play(t: number, was: number): void;
}

const STAND = CLIFF_HEIGHT + STANDING_HEIGHT;
/** The caption bar is taller than the top one, so the picture sits this much higher. */
const RAISE = 0.075;
const from = new THREE.Vector3();
const target = new THREE.Vector3();

/** Where the camera waits behind him on the title screen. The story ends here too. */
export function titleCamera(stage: Stage, time: number): void {
  const { behind, above } = TUNING.camera;
  target.set(0, STAND + 0.5, 0);
  from.set(Math.sin(time * 0.35) * 0.9, STAND + above, TAKE_OFF + behind * 0.8);
  stage.look(from, target);
}

/** Puts him at the edge of the cliff, wings on. */
export function standAtCliff(stage: Stage): void {
  const { chicken } = stage;
  stage.indoors = false;
  stage.shift(0, 0);
  stage.conditions = undefined;
  stage.at = 0;
  stage.show([], []);
  chicken.rockets.visible = false;
  stage.showClones(0, 0);
  stage.flock.group.visible = false;
  stage.flock.join(false);
  stage.hideBosses();
  stage.power();
  stage.shield(0, 1);
  stage.particles.clear();
  chicken.reset();
  chicken.equipped = true;
  chicken.root.position.set(0, STAND, TAKE_OFF);
}

/** `beginning` is how he came to have wings. `ending` is what he got past, and how he joins the birds. */
export type Script = 'beginning' | 'ending';

/** A few short scenes. */
export class Story {
  caption = '';
  done = false;
  private readonly stage: Stage;
  private readonly play: (sound: EffectName) => void;
  private readonly shots: Shot[];
  private shot = -1;
  private t = 0;

  constructor(stage: Stage, play: (sound: EffectName) => void, script: Script = 'beginning') {
    this.stage = stage;
    this.play = play;
    this.shots = script === 'beginning'
      ? [this.wish(), this.fall(), this.plan(), this.build(), this.danger(), this.edge()]
      : [this.gauntlet(), this.heart(), this.meet(), this.beside(), this.lead(), this.rematch()];
    this.next();
  }

  /** Jumps to the next scene. */
  next(): void {
    this.shot += 1;
    this.t = 0;
    const shot = this.shots[this.shot];
    if (!shot) {
      this.done = true;
      return;
    }
    this.caption = shot.caption;
    this.stage.particles.clear();
    shot.start();
    this.stage.shift(0, RAISE);
    shot.play(0, 0);
  }

  update(dt: number): void {
    if (this.done) return;
    const was = this.t;
    this.t += dt;
    if (this.t >= this.shots[this.shot].seconds) this.next();
    else this.shots[this.shot].play(this.t, was);
  }

  private outside(equipped: boolean): void {
    standAtCliff(this.stage);
    this.stage.chicken.equipped = equipped;
  }

  private wish(): Shot {
    const { stage } = this;
    const { chicken, flock } = stage;
    return {
      caption: 'Once there was a chicken who wished he could fly.',
      seconds: 5.5,
      start: () => {
        this.outside(false);
        chicken.root.position.z = 5;
        flock.group.visible = true;
      },
      play: (t) => {
        flock.group.position.set(-15 + t * 4.6, CLIFF_HEIGHT + 6.4 + Math.sin(t) * 0.3, -9);
        // He follows them with his eyes, and gives a hopeful little flap.
        chicken.head.rotation.set(0.42 * smooth(t, 0.3, 1.3), lerp(0.55, -0.65, t / 5.5), 0);
        const hoping = t > 2.6 && t < 3.9;
        chicken.pose.strength = hoping ? 0.55 : 0.05;
        chicken.pose.flap = hoping ? 20 : 2;
        from.set(1.7 - t * 0.1, STAND + 0.25, 10.4 - t * 0.12);
        target.set(-0.2, STAND + 1.9, 2);
        stage.look(from, target, Math.sqrt(stage.stepBack));
      },
    };
  }

  private fall(): Shot {
    const { stage } = this;
    const { chicken, particles } = stage;
    const LEAP = 1.2;
    const LAND = 2.3;
    return {
      caption: 'He ran. He flapped. He fell on his face.',
      seconds: 5,
      start: () => this.outside(false),
      play: (t, was) => {
        const run = clamp(t / LEAP, 0, 1);
        const air = clamp((t - LEAP) / (LAND - LEAP), 0, 1);
        const down = smooth(t, LAND - 0.25, LAND);
        const slide = smooth(t, LAND, LAND + 0.5);
        chicken.root.position.set(
          0,
          STAND + Math.sin(air * Math.PI) * 1.15 + Math.abs(Math.sin(run * 14)) * 0.07 * Number(run < 1) - down * 0.24,
          lerp(9.4, 6.2, run) - air * 2.1 - slide * 0.6,
        );
        chicken.pose.stride = run < 1 ? 0.01 + t * 22 : 0;
        chicken.pose.strength = down < 1 ? 0.9 : 0.1;
        chicken.pose.flap = down < 1 ? 34 : 2;
        // Nose down on the ground; at the end he looks up again, thinking.
        chicken.body.rotation.x = 0.25 * Math.sin(air * Math.PI) - down * 1.05;
        chicken.pose.tuck = air > 0 && down < 1 ? 0.6 : -down * 0.8;
        chicken.head.rotation.x = 1.15 * smooth(t, 3.5, 4);
        if (was < LEAP && t >= LEAP) this.play('jump');
        if (was < LAND && t >= LAND) {
          this.play('tumble');
          const spot = chicken.root.position.clone().setY(CLIFF_HEIGHT + 0.2);
          particles.burst(spot, FEATHERS);
          particles.burst(spot, DUST);
        }
        from.set(6.4, STAND + 0.9, 6.4);
        target.set(0, STAND + 0.4, lerp(6.6, 4.6, smooth(t, 0.4, 2.4)));
        stage.look(from, target);
      },
    };
  }

  private workbench(caption: string, seconds: number, start: number, end: number, finish: boolean): Shot {
    const { stage } = this;
    const { chicken, particles, workshop } = stage;
    const HIT = 0.55;
    return {
      caption,
      seconds,
      start: () => {
        this.outside(false);
        stage.indoors = true;
        chicken.headgear.visible = true;
        workshop.wings.group.visible = true;
        chicken.root.position.set(-0.85, STANDING_HEIGHT, 0.15);
        chicken.root.rotation.y = -1.05;
      },
      play: (t, was) => {
        const progress = lerp(start, end, clamp(t / (seconds - (finish ? 1.6 : 0)), 0, 1));
        workshop.wings.build(progress);

        // He hammers with his beak, and steps back to admire the finished pair.
        const admiring = finish && t > seconds - 1.6;
        const swing = (t % HIT) / HIT;
        chicken.body.rotation.x = admiring ? 0.12 : -0.42 * Math.sin(swing * Math.PI) ** 3;
        chicken.head.rotation.x = admiring ? 0.3 : -0.35 * Math.sin(swing * Math.PI) ** 3;
        const beatAt = (time: number) => Math.floor(time / HIT + 0.5);
        if (!admiring && beatAt(t) !== beatAt(was)) {
          particles.burst(new THREE.Vector3(-0.02, 1.12, -0.3), SPARKS);
          this.play('tap');
        }
        workshop.wings.pose(admiring ? (t - seconds + 1.6) * 8 : 0, admiring ? 0.4 : 0, 0);

        from.set(1.5 - (finish ? 0 : 0.5) - t * 0.12, 2.15, 4.7 - t * 0.1);
        target.set(0.35, 1.55, -0.6);
        stage.look(from, target);
      },
    };
  }

  private plan(): Shot {
    return this.workbench('So he went to his workshop, to make wings of his own.', 4.4, 0, 0.45, false);
  }

  private build(): Shot {
    return this.workbench('Wood for bones. Canvas for feathers. Brass gears to make them beat.', 5.6, 0.45, 1, true);
  }

  /** What waits for him in the canyon. Three short looks at it. */
  private danger(): Shot {
    const { stage } = this;
    const [DRAGON, POSEIDON, seconds] = [2.3, 5, 8];
    const jump = (at: number, xs: number[]): Obstacle => ({
      at, path: { x: 0, y: 8 }, bars: [], pickups: [], goblins: [], strikes: 0,
      flyers: xs.map((x, i) => ({
        look: 'piranha', r: 0.6, x, y: 4.5 + ((i * 7) % 5) * 0.9, weaveX: 0, weaveY: 0, often: 0, starts: TUNING.strike.piranhas,
      })),
    });
    const shoal = [jump(330, [-5, -2.4, 0.4, 3.1, 5.6]), jump(338, [-3.7, -0.9, 1.8, 4.6])];
    return {
      caption: 'But deep in the canyon, dangers lay ahead.',
      seconds,
      start: () => {
        this.outside(true);
        // He isn't here yet.
        stage.chicken.root.position.set(0, 8, 60);
      },
      play: (t, was) => {
        const boss = t < DRAGON ? null : t < POSEIDON ? 'dragon' : 'poseidon';
        const since = (moment: number) => was < moment && t >= moment;
        stage.at = 300 + t * 9;
        if (since(DRAGON) || since(POSEIDON)) stage.hideBosses();
        // Poseidon stands in the river.
        const spot: Obstacle = { at: stage.at + 90, path: { x: 0, y: 8 }, bars: [], flyers: [], pickups: [], goblins: [], strikes: 0, boss: { kind: 'poseidon', turn: 0, left: 1, pays: 1, furious: false, from: [{ x: 0, y: 5.8 }] } };
        stage.show(boss === 'poseidon' ? [spot] : boss ? [] : shoal, [], boss && { kind: boss, count: 1 }, t - was);
        if (since(0.5) || since(1.4)) this.play('splash');
        if (since(DRAGON + 0.3)) this.play('roar');
        if (since(POSEIDON + 0.2)) this.play('surge');
        if (since(POSEIDON + 1.4)) stage.weather.flashNow(0.7);
        if (!boss) {
          from.set(-3, 3.6, 2);
          target.set(0.6, 4.6, -14);
        } else if (boss === 'dragon') {
          from.set(lerp(-9, -6, t / seconds), 7, -30);
          target.set(0, 11.5, -52);
        } else {
          from.set(lerp(3, 7, t / seconds), 3.2, -34);
          target.set(0, 7.5, -52);
        }
        stage.look(from, target, Math.sqrt(stage.stepBack));
      },
    };
  }

  private edge(): Shot {
    const { stage } = this;
    const { chicken } = stage;
    const { behind, above } = TUNING.camera;
    const seconds = 6;
    return {
      caption: 'He had no idea. He only wanted to fly.',
      seconds,
      start: () => this.outside(true),
      play: (t) => {
        const open = t > 1.1;
        chicken.pose.fold = open ? 0 : 1;
        chicken.pose.strength = open && t < 3 ? 0.35 : 0.06;
        chicken.pose.flap = open && t < 3 ? 7 : 2;
        chicken.head.rotation.x = -0.35 * smooth(t, 0.2, 0.8) * (1 - smooth(t, 1.2, 1.8));

        // Starts in front of him, over the drop, and swings round to the title view.
        const swing = smooth(t, 2.4, seconds);
        const angle = lerp(Math.PI * 1.17, Math.PI * 2, swing);
        const away = lerp(3.9, behind * 0.8 + TAKE_OFF, swing);
        target.set(0, STAND + lerp(0.25, 0.5, swing), lerp(TAKE_OFF, 0, swing));
        from.set(Math.sin(angle) * away, STAND + lerp(0.55, above, swing), target.z + Math.cos(angle) * away);
        stage.look(from, target);
        // Settles into the title screen, which has no bars.
        stage.shift(0, RAISE * (1 - swing));
      },
    };
  }

  /** Puts him in the air for the ending, a little further on in each scene. */
  private aloft(begin: number, t: number): number {
    const { stage } = this;
    const { chicken } = stage;
    const time = begin + t;
    stage.at = TUNING.home + time * 26;
    const y = 13 + Math.sin(time * 0.9) * 0.4;
    chicken.root.position.set(0, y, 0);
    chicken.body.rotation.set(0.04, 0, Math.sin(time * 0.7) * 0.12);
    Object.assign(chicken.pose, { fold: 0, strength: 0.4, flap: 6, twist: 0.35, tuck: 1 });
    return y;
  }

  private airborne(): void {
    const { stage } = this;
    const { chicken } = stage;
    stage.indoors = false;
    stage.conditions = undefined;
    stage.show([], []);
    stage.hideBosses();
    stage.showClones(0, 0);
    stage.power();
    stage.shield(0, 1);
    chicken.reset();
    chicken.equipped = true;
    chicken.rockets.visible = false;
    stage.flock.group.visible = false;
  }

  /** An attack of a boss, `ahead` of him, for show. */
  private attack(ahead: number, kind: Boss, from: { x: number; y: number }, flyers: Flyer[] = []): Obstacle {
    return { at: this.stage.at + ahead, path: { x: 0, y: 13 }, bars: [], flyers, pickups: [], goblins: [], strikes: 0, boss: { kind, turn: 0, left: 1, pays: 1, furious: false, from: [from] } };
  }

  /** The dragon spits, and he cuts its fire in half. */
  private gauntlet(): Shot {
    const { stage } = this;
    const { chicken, particles } = stage;
    const [SLASH, seconds] = [2.9, 6];
    const SPEED = 26;
    let fire: Obstacle | null = null;
    return {
      caption: 'Piranhas. Goblins. A dragon with no manners. They all wanted a piece of him.',
      seconds,
      start: () => this.airborne(),
      play: (t, was) => {
        this.aloft(-seconds, t);
        const since = (moment: number) => was < moment && t >= moment;
        // Its fireballs leave the dragon at the start, and are close by when he swings.
        fire ??= this.attack(SPEED * SLASH + 13, 'dragon', { x: 0, y: 16 }, [-5, -2.5, 0, 2.5, 5].map((x, i) => ({
          look: 'fireball', r: 0.7, x, y: 13 + (i % 2 ? 1.6 : -1), weaveX: 0, weaveY: 0, often: 0, starts: 60, from: { x: 0, y: 16 },
        })));
        if (since(SLASH)) {
          stage.slash();
          this.play('slash');
          fire.pushed = 0;
          for (const { x, y } of fire.flyers) for (const burst of BANG) particles.burst(new THREE.Vector3(x, y, -13), { ...burst, count: Math.round(burst.count / 3) });
        } else if (fire.pushed !== undefined) fire.pushed += t - was;
        // The dragon stays where it is, ahead of him.
        const lair = this.attack(90, 'dragon', { x: 0, y: 17 });
        stage.show([fire, lair], [], { kind: 'dragon', count: 1 }, t - was);
        if (since(0.4)) this.play('roar');
        if (since(1)) this.play('breath');
        chicken.head.rotation.x = 0.15;
        from.set(lerp(4.2, 2.4, t / seconds), 14.6, 7.5);
        target.set(0, 14.4, -14);
        stage.look(from, target, Math.sqrt(stage.stepBack));
      },
    };
  }

  /** Zeus hits his shield, again and again. */
  private heart(): Shot {
    const { stage } = this;
    const { chicken } = stage;
    const seconds = 5.5;
    const BOLTS = [1, 2.1, 3];
    return {
      caption: 'They took his hearts, one by one. He always found another.',
      seconds,
      start: () => this.airborne(),
      play: (t, was) => {
        this.aloft(0, t);
        const since = (moment: number) => was < moment && t >= moment;
        stage.show([this.attack(90, 'zeus', { x: 0, y: 16 })], [], { kind: 'zeus', count: 1 }, t - was);
        for (const bolt of BOLTS) {
          if (!since(bolt)) continue;
          stage.weather.flashNow(0.6);
          this.play('guard');
          stage.particles.burst(chicken.root.position, SPARKS);
        }
        // Every hit pushes him back a little.
        const hit = BOLTS.reduce((sum, bolt) => sum + (t > bolt ? Math.exp(-(t - bolt) * 4) : 0), 0);
        chicken.root.position.z = hit * 1.1;
        chicken.body.rotation.x = 0.04 + hit * 0.3;
        stage.shield(t < 4 ? 8 - Math.min(t, 1) : 0, 8);
        if (since(4)) {
          stage.empower(0xff4a5a);
          this.play('rebirth');
        }
        from.set(lerp(-3.4, -2, t / seconds), 14.4, 7);
        target.set(0, 14.2, -14);
        stage.look(from, target, Math.sqrt(stage.stepBack));
      },
    };
  }

  /** The dragon isn't done with him. */
  private rematch(): Shot {
    const { stage } = this;
    const seconds = 4.5;
    return {
      caption: 'The dragon would like a rematch.',
      seconds,
      start: () => this.airborne(),
      play: (t, was) => {
        this.aloft(24, t);
        stage.chicken.root.position.z = 60; // Out of the picture.
        stage.show([this.attack(90, 'dragon', { x: 0, y: 13 })], [], { kind: 'dragon', count: 1 }, t - was);
        if (was < 0.8 && t >= 0.8) this.play('roar');
        const near = smooth(t, 0.3, 3.4);
        from.set(lerp(-7, -2.5, near), lerp(9, 12.5, near), lerp(-24, -33, near));
        target.set(0, 14, -52);
        stage.look(from, target, Math.sqrt(stage.stepBack));
      },
    };
  }

  /** One scene of the ending. `lag` is how far the birds are behind him, from first to last. */
  private together(caption: string, seconds: number, begin: number, lag: [number, number], film: (t: number, share: number) => void): Shot {
    const { stage } = this;
    const { flock } = stage;
    return {
      caption,
      seconds,
      start: () => {
        this.airborne();
        flock.group.visible = true;
        flock.join(true);
      },
      play: (t) => {
        const share = smooth(t, 0, seconds);
        const y = this.aloft(begin, t);
        flock.group.position.set(0, y + 0.5 + Math.sin(t * 1.1) * 0.25, lerp(lag[0], lag[1], share));
        film(t, share);
      },
    };
  }

  private meet(): Shot {
    const { stage } = this;
    const { chicken } = stage;
    return this.together('Five kilometres from home, he heard wings behind him. Not again, he thought.', 5, 5.5, [26, 4], (t) => {
      // He looks over his shoulder.
      chicken.head.rotation.set(0, 1.1 * smooth(t, 1, 1.8) * (1 - smooth(t, 3.6, 4.4)), 0);
      from.set(3.2, 14.6, -7.5);
      target.set(0, 13.4, 1);
      stage.look(from, target, Math.sqrt(stage.stepBack));
    });
  }

  private beside(): Shot {
    const { stage } = this;
    const { chicken, particles } = stage;
    let called = false;
    return this.together('But it was the birds he had always looked up to. They had come to fly with him.', 5.5, 10.5, [2, -2.6], (t, share) => {
      chicken.head.rotation.set(0.1, lerp(0.8, -0.8, smooth(t, 1.2, 3.8)), 0);
      if (t > 2.6 && !called) {
        called = true;
        this.play('proud');
        particles.burst(chicken.root.position, GLITTER);
      }
      // From the front, so all their faces can be seen.
      from.set(lerp(-3.5, 2.5, share), 15.2, -9.5);
      target.set(0, 13.2, 0);
      stage.look(from, target, stage.stepBack ** 1.7);
    });
  }

  private lead(): Shot {
    const { stage } = this;
    const { particles } = stage;
    let bangs = 0;
    return this.together('He never learned to fly like them. He flew like himself. And they followed.', 7, 16, [-2.6, 1.4], (t, share) => {
      if (t > 1.6 + bangs * 0.9 && bangs < 6) {
        const spot = new THREE.Vector3((bangs % 2 ? 1 : -1) * (5 + bangs), 17 + (bangs % 3) * 1.5, -16);
        for (const burst of BANG) particles.burst(spot, burst);
        if (bangs === 0) this.play('home');
        bangs += 1;
      }
      from.set(lerp(2, 0, share), lerp(15, 18.5, share), lerp(9, 17, share));
      target.set(0, 13.6, -6);
      stage.look(from, target);
    });
  }
}
