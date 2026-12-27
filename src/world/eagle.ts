import * as THREE from 'three';
import { TUNING } from '../config.ts';
import { type Obstacle, flyerAt } from '../flight/course.ts';
import { ball, cone, damp, piece, sheet, solid } from './shapes.ts';

const BROWN = 0x8a5733;
const DARK = 0x5f3a22;
const GOLD = 0xf2b134;
const { ahead: AHEAD } = TUNING.bosses;

/** The giant eagle. It flies in front of him, and turns round to swoop. */
export class Eagle {
  readonly root = new THREE.Group();
  private readonly wings: THREE.Mesh[];
  private readonly claws: THREE.Mesh;
  /** How far it was from the start of its swoop, so it doesn't jump there. */
  private readonly offset = new THREE.Vector3();
  private swooping: Obstacle | null = null;
  private turn = Math.PI;
  /** From 1 to 0 after a hit. */
  private hurt = 0;
  private gone = 0;
  /** Which eagle it is, if there are two: 0 or 1. */
  private readonly number: number;

  constructor(number = 0) {
    this.number = number;
    const body = solid(
      piece(ball(0.9, 1), BROWN, { size: [0.85, 0.8, 1.7] }),
      piece(ball(0.62, 1), 0xfff6e6, { at: [0, 0.35, 1.35] }),
      piece(cone(0.55, 0.9, 7), 0xfff6e6, { at: [0, 0.2, 0.95], turn: [-Math.PI / 2 + 0.3, 0, 0] }),
      piece(cone(0.24, 0.7, 5), GOLD, { at: [0, 0.22, 2.05], turn: [Math.PI / 2 + 0.35, 0, 0] }),
      ...[-1, 1].flatMap((side) => [
        piece(ball(0.13, 1), 0xffe45c, { at: [side * 0.32, 0.5, 1.78] }),
        piece(ball(0.07, 1), 0x1a0f08, { at: [side * 0.34, 0.5, 1.89] }),
        // Angry brows.
        piece(cone(0.1, 0.5, 4), BROWN, { at: [side * 0.3, 0.68, 1.76], turn: [0, 0, side * 1.95] }),
      ]),
      ...[-1, 0, 1].map((i) => piece(
        sheet([[i * 0.2, 0, -1], [i * 0.5 - 0.32, 0.1, -2.7], [i * 0.5 + 0.32, 0.1, -2.7]]), i === 0 ? 0xfff6e6 : 0xe9dcc6,
      )),
    );
    this.claws = solid(...[-1, 1].flatMap((side) => [
      piece(cone(0.2, 0.7, 5), GOLD, { at: [side * 0.42, -0.75, 0.35], turn: [2.4, 0, 0] }),
      ...[-0.14, 0, 0.14].map((x) => piece(cone(0.07, 0.42, 4), DARK, { at: [side * 0.42 + x, -1.05, 0.75], turn: [1.9, 0, 0] })),
    ]));
    this.wings = [1, -1].map((side) => {
      const wing = solid(
        piece(sheet([[0.4, 0, 0.9], [2.4, 0.25, 1.15], [4.4, 0.1, 0.3], [4.2, 0, -0.5], [2.4, 0, -1], [0.4, 0, -1]]), BROWN),
        // Long feathers at the end, spread like fingers.
        ...[0, 1, 2, 3, 4].map((i) => piece(
          sheet([[3.6 - i * 0.55, 0.06, -0.1 - i * 0.14], [5.5 - i * 0.72, 0.16, -0.5 - i * 0.42], [5 - i * 0.75, 0.12, -0.95 - i * 0.36]]), i % 2 ? BROWN : DARK,
        )),
        piece(sheet([[0.4, 0.05, 0.95], [2.4, 0.3, 1.2], [2.3, 0.3, 0.85], [0.4, 0.05, 0.55]]), 0xb98150),
      );
      wing.scale.x = side;
      return wing;
    });
    this.root.add(body, this.claws, ...this.wings);
    this.root.scale.setScalar(1.15);
    this.root.visible = false;
  }

  /** `fighting` is true from the moment it is announced until it gives up. */
  update(obstacles: readonly Obstacle[], at: number, time: number, dt: number, fighting: boolean): void {
    const { position } = this.root;
    if (fighting && (!this.root.visible || this.gone > 0)) {
      // It comes from behind, over his head.
      position.set(this.number === 0 ? 5 : -5, 22, 14);
      this.turn = Math.PI;
      this.root.visible = true;
      this.gone = 0;
    }
    if (!this.root.visible) return;

    let beat = 5;
    let facing = Math.PI;
    /** Its own swoop. Eagles come first in the list. */
    const mine = ({ flyers }: Obstacle) => (flyers[this.number]?.look === 'eagle' ? flyers[this.number] : undefined);
    const swoop = fighting && obstacles.find((obstacle) => {
      const ahead = obstacle.at - at;
      return mine(obstacle) && obstacle.pushed === undefined && !obstacle.passed && ahead <= AHEAD && ahead > -16;
    });
    if (swoop) {
      const ahead = swoop.at - at;
      const { x, y } = flyerAt(mine(swoop)!, ahead);
      if (this.swooping !== swoop) this.offset.set(position.x - x, position.y - y, position.z + ahead);
      const share = Math.max(0, ahead / AHEAD) ** 2;
      position.set(x + this.offset.x * share, y + this.offset.y * share, -ahead + this.offset.z * share);
      facing = 0;
      beat = 2;
    } else if (fighting) {
      if (position.z > 4 && this.swooping) position.set(position.x * 0.5, 24, 14);
      const from = obstacles.find((obstacle) => obstacle.boss?.kind === 'eagle' && obstacle.at > at)?.boss?.from[this.number] ?? { x: 0, y: 13 };
      position.set(
        damp(position.x, from.x, 2, dt),
        damp(position.y, from.y + Math.sin(time * 1.6 + this.number * 2) * 0.5, 2, dt),
        damp(position.z, -AHEAD, 1.7, dt),
      );
    } else {
      // Beaten: up and away.
      this.gone += dt;
      position.y += dt * (4 + this.gone * 14);
      position.z -= dt * 30;
      beat = 11;
      if (this.gone > 3.5) this.root.visible = false;
    }
    this.swooping = swoop || null;

    this.hurt = Math.max(0, this.hurt - dt * 1.6);
    this.turn = damp(this.turn, facing, 9, dt);
    this.root.rotation.set(facing === 0 ? 0.12 : 0, this.turn, Math.sin(time * 1.3) * 0.08 + Math.sin(this.hurt * 40) * this.hurt * 0.6);
    this.claws.rotation.x = facing === 0 ? -0.5 : 0.7;
    const lift = Math.sin(time * beat + this.number * 1.7);
    this.wings.forEach((wing, i) => { wing.rotation.z = (i === 0 ? 1 : -1) * (lift * (facing === 0 ? 0.12 : 0.42) + 0.16); });
  }

  get figure(): THREE.Object3D {
    return this.root;
  }

  /** Wings up, for its picture. */
  pose(): void {
    this.root.visible = true;
    this.wings.forEach((wing, i) => { wing.rotation.z = i === 0 ? 0.35 : -0.35; });
  }

  /** Where it is. */
  get place(): THREE.Vector3 {
    return this.root.position;
  }

  flinch(): void {
    this.hurt = 1;
  }

  hide(): void {
    this.root.visible = false;
    this.swooping = null;
  }
}
