import * as THREE from 'three';
import { CANVAS_COLORS, FIRST_KIT, type Kit, TRIM_COLORS } from '../flight/equipment.ts';
import { PALETTE, ball, box, clamp, cone, gear, piece, rod, sheet, smooth, solid } from './shapes.ts';

const { wood, woodDark, woodLight, brass } = PALETTE;

/** The shape of a pair of wings. */
interface Cut {
  /** Length of the outer half, and depth from front to back. 1 is the first pair. */
  reach: number;
  depth: number;
  /** How far the outer half points backwards, in radians. */
  sweep: number;
}

const CUTS: Record<string, Cut> = {
  canvas: { reach: 1, depth: 1, sweep: 0 },
  swallow: { reach: 1.12, depth: 0.72, sweep: 0.62 },
  albatross: { reach: 1.5, depth: 0.86, sweep: 0.08 },
};

/** One side of the wings, made in the order he builds it. */
class Wing {
  readonly root = new THREE.Group();
  readonly elbow = new THREE.Group();
  readonly gears: THREE.Object3D[] = [];
  /** Every part, in building order. */
  readonly parts: THREE.Object3D[] = [];

  constructor({ reach, depth }: Cut, canvas: number, trim: number) {
    this.elbow.position.x = 1;
    this.root.add(this.elbow);

    this.add(this.root, solid(piece(rod(0.05, 0.065, 1.05), wood, { at: [0.5, 0, 0], turn: [0, 0, Math.PI / 2] })));
    this.add(this.elbow, solid(
      piece(rod(0.025, 0.05, 1.3 * reach), wood, { at: [0.62 * reach, 0, 0.1], turn: [0, -0.16 / reach, Math.PI / 2] }),
    ));

    const rib = (x: number, length: number, splay: number) => {
      const long = length * depth;
      return solid(piece(box(0.05, 0.045, long), woodLight, {
        at: [x + Math.sin(splay) * long * 0.5, 0.012, Math.cos(splay) * long * 0.5], turn: [0, splay, 0],
      }));
    };
    this.add(this.root, rib(0.18, 0.78, 0), rib(0.6, 0.86, 0));
    this.add(this.elbow, rib(0, 0.92, 0.04), rib(0.45 * reach, 0.84, 0.16), rib(0.88 * reach, 0.62, 0.3));

    const cloth = (color: number, stretch: number, points: [number, number][]) =>
      piece(sheet(points.map(([x, z]) => [x * stretch, 0, z * depth] as const)), color);
    this.add(this.root, solid(
      cloth(canvas, 1, [[0.05, 0.02], [1, 0.02], [1, 0.88], [0.8, 0.72], [0.6, 0.84], [0.38, 0.68], [0.18, 0.76], [0.05, 0.6]]),
    ));
    this.add(this.elbow, solid(
      cloth(trim, reach, [[0, 0.02], [0.45, 0.06], [0.56, 0.86], [0.3, 0.7], [0.03, 0.88]]),
      cloth(canvas, reach, [[0.45, 0.06], [1.24, 0.2], [1.05, 0.66], [0.82, 0.62], [0.56, 0.86]]),
    ));

    this.add(this.root, solid(...[0.18, 0.6].map((x) => piece(ball(0.05, 0), brass, { at: [x, 0.05, 0] }))));
    for (const [parent, size] of [[this.root, 0.2], [this.elbow, 0.15]] as const) {
      const wheel = solid(gear(size, brass));
      wheel.position.set(0, 0.07, -0.02);
      wheel.rotation.x = -Math.PI / 2;
      this.gears.push(wheel);
      this.add(parent, wheel);
    }
  }

  private add(parent: THREE.Object3D, ...parts: THREE.Object3D[]): void {
    parent.add(...parts);
    this.parts.push(...parts);
    for (const part of parts) part.userData.rest = { position: part.position.clone(), rotation: part.rotation.clone() };
  }
}

/** Frees the memory of shapes that are no longer drawn. */
export function discard(group: THREE.Object3D): void {
  group.traverse((part) => {
    if (part instanceof THREE.Mesh) part.geometry.dispose();
  });
  group.clear();
}

/** The chicken's mechanical wings, with the engine that drives them. */
export class Wings {
  readonly group = new THREE.Group();
  private sides: Wing[] = [];
  private cut = CUTS.canvas;
  /** The part of the engine that turns, and how fast it goes. */
  private turning: THREE.Object3D = new THREE.Group();
  private pace = 0.7;

  constructor() {
    this.fit(FIRST_KIT);
  }

  /** Makes the wings and engine he has picked. */
  fit(kit: Kit): void {
    discard(this.group);
    this.cut = CUTS[kit.wings] ?? CUTS.canvas;
    this.fitEngine(kit.engine);

    this.sides = [1, -1].map((mirror) => {
      const wing = new Wing(this.cut, CANVAS_COLORS[kit.canvas], TRIM_COLORS[kit.trim]);
      wing.root.position.set(0.2 * mirror, 0.08, -0.08);
      wing.root.scale.x = mirror;
      this.group.add(wing.root);
      return wing;
    });
    this.pose(0, 0, 0);
  }

  private fitEngine(engine: string): void {
    this.pace = 0.7;
    if (engine === 'kettle') {
      // A brass boiler lying along his back, with a chimney and a spout.
      this.group.add(solid(
        piece(rod(0.21, 0.21, 0.5, 12), brass, { at: [0, 0.06, 0.04], turn: [Math.PI / 2, 0, 0] }),
        ...[-0.16, 0.24].map((z) => piece(rod(0.225, 0.225, 0.05, 12), woodDark, { at: [0, 0.06, z], turn: [Math.PI / 2, 0, 0] })),
        piece(ball(0.2, 1), 0xc4872a, { at: [0, 0.06, -0.2], size: [1, 1, 0.6] }),
        piece(rod(0.07, 0.055, 0.26, 8), woodDark, { at: [0, 0.36, 0.1] }),
        piece(rod(0.095, 0.075, 0.06, 8), brass, { at: [0, 0.5, 0.1] }),
      ));
      this.turning = solid(gear(0.12, 0xc4872a, 7));
      this.turning.position.set(0, 0.06, 0.31);
    } else {
      this.group.add(solid(
        piece(box(0.44, 0.3, 0.42), woodDark),
        piece(box(0.48, 0.06, 0.46), wood, { at: [0, 0.16, 0] }),
        ...[-0.15, 0.15].map((x) => piece(box(0.06, 0.32, 0.44), brass, { at: [x, 0.01, 0] })),
      ));
      if (engine === 'propeller') {
        this.pace = 2.6;
        this.turning = solid(
          piece(cone(0.08, 0.16, 8), brass, { at: [0, 0, 0.06], turn: [Math.PI / 2, 0, 0] }),
          ...[0, 1, 2].map((i) => {
            const angle = (i * Math.PI * 2) / 3;
            return piece(box(0.11, 0.42, 0.03), woodLight, {
              at: [-Math.sin(angle) * 0.25, Math.cos(angle) * 0.25, 0], turn: [0, 0.5, angle],
            });
          }),
        );
        this.turning.position.set(0, 0.2, 0.32);
      } else {
        this.turning = solid(gear(0.17, brass, 9));
        this.turning.position.set(0, 0.02, 0.28);
      }
    }
    this.group.add(this.turning);
  }

  /**
   * `beat` is where the wings are in their stroke (radians), `strength` how wide
   * they beat, and `fold` how far they are tucked in (0 = spread, 1 = folded).
   * `twist` tips the back edge down.
   */
  pose(beat: number, strength: number, fold: number, twist = 0): void {
    this.sides.forEach((wing, i) => {
      const mirror = i === 0 ? 1 : -1;
      const lift = Math.sin(beat) * strength + 0.12 * (1 - fold);
      wing.root.rotation.set(twist, -mirror * fold * 1.05, mirror * (lift - fold * 0.25));
      wing.elbow.rotation.set(0, -fold * 0.35 - this.cut.sweep, Math.sin(beat - 0.9) * strength * 0.8 - 0.08);
      for (const wheel of wing.gears) wheel.rotation.y = beat * 0.5;
    });
    this.turning.rotation.z = beat * this.pace;
  }

  /** Shows the wings part-way through being built, from 0 (nothing) to 1 (done). */
  build(progress: number): void {
    for (const wing of this.sides) {
      const count = wing.parts.length;
      wing.parts.forEach((part, i) => {
        const t = clamp(progress * (count + 1.5) - i, 0, 1.5) / 1.5;
        // Pops slightly past full size, then settles.
        part.scale.setScalar(Math.max(0.0001, smooth(t, 0, 0.7) * (1 + 0.25 * Math.sin(t * Math.PI))));
        part.position.y = part.userData.rest.position.y + (1 - smooth(t, 0, 0.8)) * 0.9;
      });
    }
  }

  /** Breaks the wings apart. `seconds` is the time since the crash; 0 puts them back together. */
  scatter(seconds: number): void {
    for (const wing of this.sides) {
      wing.parts.forEach((part, i) => {
        const { position, rotation } = part.userData.rest as { position: THREE.Vector3; rotation: THREE.Euler };
        const angle = i * 2.4;
        part.position.set(
          position.x + (0.8 + Math.cos(angle)) * seconds * 1.6,
          position.y + (Math.sin(angle) * 2 + 1) * seconds - seconds * seconds * 2,
          position.z + Math.sin(angle * 1.7) * seconds * 2,
        );
        part.rotation.set(rotation.x + seconds * (i % 3) * 3, rotation.y + seconds * 2, rotation.z + seconds * ((i % 4) - 1.5) * 3);
      });
    }
  }
}
