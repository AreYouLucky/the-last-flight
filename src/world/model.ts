import * as THREE from 'three';
import { TUNING } from '../config.ts';
import type { Point } from '../flight/around.ts';
import { bendable } from './shapes.ts';

export const { ahead: AHEAD } = TUNING.bosses;

export const glowing = (color: number, opacity = 1) => bendable(new THREE.MeshBasicMaterial({
  color, transparent: opacity < 1, opacity, depthWrite: opacity === 1, side: THREE.DoubleSide,
}));

/** What a boss is doing. Both run from 0 to 1. */
export interface Mood {
  /** It is about to attack. */
  charging: number;
  /** It has just attacked. */
  striking: number;
}

/** How one boss looks and moves. The origin of its body is where its attacks come from. */
export abstract class Model {
  readonly body = new THREE.Group();
  /** What stays where it is when the body falls or sinks. */
  readonly around = new THREE.Group();
  /** Where it comes from. */
  readonly enters: readonly [number, number, number] = [0, 26, -AHEAD];
  /** How far it floats up and down. */
  readonly bob: number = 0.5;
  /** Seconds until it is gone, once it is beaten. */
  readonly leaves: number = 2.2;
  /** How high the part that he can ram is above the origin. */
  readonly heart: number = 0;
  abstract move(time: number, mood: Mood): void;
  /** Where its next attack comes from, and how `near` it is: from 0 to 1. */
  aim(_from: readonly Point[], _near: number): void {}
  /** `age` is the time since it was beaten. `from` is where it was then. */
  abstract leave(age: number, from: THREE.Vector3): void;
  /** Undoes what `leave` did. */
  reset(): void {
    this.body.rotation.set(0, 0, 0);
    this.body.scale.setScalar(1);
    this.around.visible = false;
  }
}
