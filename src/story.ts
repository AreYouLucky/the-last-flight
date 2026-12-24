import * as THREE from 'three';
import { CLIFF_HEIGHT, STANDING_HEIGHT, TAKE_OFF, TUNING } from './config.ts';
import type { EffectName } from './sound/effects.ts';
import { DUST, FEATHERS, SPARKS } from './world/particles.ts';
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
  stage.particles.clear();
  chicken.reset();
  chicken.equipped = true;
  chicken.root.position.set(0, STAND, TAKE_OFF);
}

/** How the chicken came to have wings: a few short scenes before the first flight. */
export class Story {
  caption = '';
  done = false;
  private readonly stage: Stage;
  private readonly play: (sound: EffectName) => void;
  private readonly shots: Shot[];
  private shot = -1;
  private t = 0;

  constructor(stage: Stage, play: (sound: EffectName) => void) {
    this.stage = stage;
    this.play = play;
    this.shots = [this.wish(), this.fall(), this.plan(), this.build(), this.edge()];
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

  private edge(): Shot {
    const { stage } = this;
    const { chicken } = stage;
    const { behind, above } = TUNING.camera;
    const seconds = 6;
    return {
      caption: 'There was only one way to test them.',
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
}
