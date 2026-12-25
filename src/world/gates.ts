import * as THREE from 'three';
import { TUNING } from '../config.ts';
import type { Obstacle } from '../flight/course.ts';
import { GIFTS, type Gift } from '../flight/gifts.ts';
import { type Shown, pickupShape } from './pickups.ts';
import { bendable, damp } from './shapes.ts';

/** The colour of each gate, and of the flash when he takes it. */
export const GIFT_COLORS: Record<Gift, number> = {
  heart: 0xff5648, coins: 0xffc22e, magnet: 0xff5f9a, firework: 0xff8a2b, sword: 0xd8f4ff, shield: 0x4fa8ff, luck: 0x7be86a, small: 0xb27bff,
};
/** What floats in each gate. */
const LOOKS: Record<Gift, Shown> = {
  heart: 'rebirth', coins: 'coin', magnet: 'magnet', firework: 'firework', sword: 'sword', shield: 'shield', luck: 'golden', small: 'tiny',
};
/** They can be seen from this far, and are gone this many metres behind him. */
const SEEN = 230;
const BEHIND = 12;

/** Three rings with a gift in each. The one he is heading for grows. */
export class Gates {
  readonly group = new THREE.Group();
  private readonly gates: { root: THREE.Group; ring: THREE.MeshBasicMaterial; veil: THREE.MeshBasicMaterial; gift: THREE.Mesh; size: number }[];
  private readonly shapes = new Map<Gift, THREE.BufferGeometry>();

  constructor() {
    const candy = bendable(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0xffffff, emissiveIntensity: 0.12, side: THREE.DoubleSide }));
    const hoop = new THREE.TorusGeometry(2.6, 0.2, 8, 40);
    const disc = new THREE.CircleGeometry(2.6, 32);
    this.gates = [0, 1, 2].map(() => {
      const root = new THREE.Group();
      const ring = bendable(new THREE.MeshBasicMaterial({ fog: false }));
      const veil = bendable(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      const gift = new THREE.Mesh(new THREE.BufferGeometry(), candy);
      root.add(new THREE.Mesh(hoop, ring), new THREE.Mesh(disc, veil), gift);
      this.group.add(root);
      for (const part of root.children) part.frustumCulled = false;
      return { root, ring, veil, gift, size: 1 };
    });
    this.group.visible = false;
  }

  /** The shape of a gift, made when it is first needed. */
  private shapeOf(gift: Gift): THREE.BufferGeometry {
    const shape = this.shapes.get(gift) ?? pickupShape(LOOKS[gift]);
    this.shapes.set(gift, shape);
    return shape;
  }

  /** `heading` is the number of the gate in front of him. */
  update(obstacles: readonly Obstacle[], at: number, time: number, dt: number, heading: number): void {
    const next = obstacles.find((obstacle) => obstacle.gates && obstacle.at - at < SEEN && obstacle.at - at > -BEHIND);
    this.group.visible = next !== undefined;
    if (!next?.gates) return;
    const { aside, height, metres } = TUNING.gates;
    const near = next.at - at < metres;
    this.gates.forEach(({ root, ring, veil, gift, ...gate }, i) => {
      const kind = next.gates![i];
      const chosen = near && (next.taken ?? heading) === i;
      const size = damp(gate.size, next.taken === undefined ? (chosen ? 1.12 : 0.92) : chosen ? 1.3 : 0.01, 9, dt);
      this.gates[i].size = size;
      root.position.set((i - 1) * aside, height, at - next.at);
      root.scale.setScalar(size);
      ring.color.setHex(chosen || !near ? GIFT_COLORS[kind] : 0x8f8a84);
      // What he took is his now, and nothing hides the way ahead.
      gift.visible = next.taken === undefined;
      veil.color.setHex(GIFT_COLORS[kind]);
      veil.opacity = next.taken !== undefined ? 0 : chosen ? 0.34 + Math.sin(time * 9) * 0.08 : 0.13;
      gift.geometry = this.shapeOf(kind);
      gift.rotation.y = Math.sin(time * 1.8 + i) * 0.7;
      gift.position.y = Math.sin(time * 2.4 + i) * 0.12;
      gift.scale.setScalar(1.15);
    });
  }

  /** Makes every shape beforehand, so the first gates don't make the picture stutter. */
  prepare(): void {
    for (const gift of GIFTS) this.shapeOf(gift);
  }
}
