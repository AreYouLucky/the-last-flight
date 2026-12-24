import * as THREE from 'three';
import { type Kit, TRIM_COLORS } from '../flight/equipment.ts';
import { PALETTE, ghost, paint, ball, box, cone, damp, piece, rod, smooth, solid } from './shapes.ts';
import { rockets } from './pickups.ts';
import { Wings, discard } from './wings.ts';

const { feather, featherShade, comb, beak, dark, brass, wood, woodDark, woodLight } = PALETTE;

/** The hero. He faces away from the camera (towards -z) when he isn't turned. */
export class Chicken {
  /** Position and heading. */
  readonly root = new THREE.Group();
  /** Leaning and tumbling, around the middle of his body. */
  readonly body = new THREE.Group();
  readonly head = new THREE.Group();
  readonly wings = new Wings();
  /** What he wears on his head, and behind his tail. */
  readonly headgear = new THREE.Group();
  /** Shown while a firework burns. */
  readonly rockets = rockets();
  private readonly tail = new THREE.Group();
  private readonly ribbon: THREE.Mesh[] = [];

  /** Set these to pose him; `update` moves him there. */
  pose = { flap: 2, strength: 0.1, fold: 1, twist: 0, tuck: 0, stride: 0 };

  private readonly comb: THREE.Mesh;
  private readonly ownWings: THREE.Mesh[];
  private readonly legs: THREE.Group[];
  private readonly scarf: THREE.Mesh[] = [];
  /** Grows as his wings beat: one full beat is a full circle. */
  beat = 0;
  private now = 0;
  private fold = 1;
  private strength = 0.1;
  private tuck = 0;

  constructor() {
    this.root.add(this.body);

    this.body.add(
      solid(
        piece(ball(0.46, 2), feather, { size: [0.92, 0.9, 1.18] }),
        piece(ball(0.3, 1), featherShade, { at: [0, -0.14, 0.16], size: [1.05, 0.9, 1.3] }),
        piece(ball(0.27, 1), feather, { at: [0, 0.24, -0.38], size: [0.95, 1.2, 0.9], turn: [0.4, 0, 0] }),
        // A fan of tail feathers.
        ...[-2, -1, 0, 1, 2].map((i) =>
          piece(ball(0.2, 1), i % 2 === 0 ? feather : featherShade, {
            at: [i * 0.085, 0.3 - Math.abs(i) * 0.035, 0.56], size: [0.42, 1.35, 0.3], turn: [0.6, 0, -i * 0.3],
          }),
        ),
      ),
    );

    this.head.position.set(0, 0.52, -0.5);
    this.head.add(
      solid(
        piece(ball(0.25, 2), feather, { size: [0.95, 1, 1] }),
        piece(cone(0.095, 0.24, 5), beak, { at: [0, -0.02, -0.32], turn: [-Math.PI / 2, 0, 0] }),
        piece(ball(0.07, 1), comb, { at: [0, -0.16, -0.25], size: [0.7, 1.4, 0.7] }),
        ...[-1, 1].map((side) => piece(ball(0.045, 1), dark, { at: [side * 0.17, 0.045, -0.165] })),
      ),
    );
    this.comb = solid(
      ...[-0.13, 0, 0.13].map((z, i) =>
        piece(ball([0.085, 0.115, 0.09][i], 1), comb, { at: [0, 0.25 + (i === 1 ? 0.045 : 0), z - 0.02], size: [0.55, 1.2, 1] }),
      ),
    );
    this.head.add(this.comb, this.headgear);
    this.body.add(this.head, this.tail, this.rockets);

    this.ownWings = [-1, 1].map((side) => {
      const wing = solid(
        piece(ball(0.26, 1), featherShade, { at: [0, -0.16, 0.05], size: [0.3, 1, 1.15] }),
        piece(ball(0.17, 1), feather, { at: [side * 0.03, -0.26, 0.2], size: [0.3, 1, 1.2] }),
      );
      wing.position.set(side * 0.42, 0.14, 0);
      return wing;
    });
    this.body.add(...this.ownWings);

    this.legs = [-1, 1].map((side) => {
      const leg = new THREE.Group();
      leg.add(
        solid(
          piece(rod(0.032, 0.032, 0.3, 5), beak, { at: [0, -0.13, 0] }),
          ...[-0.5, 0, 0.5].map((angle) =>
            piece(box(0.045, 0.035, 0.17), beak, { at: [-Math.sin(angle) * 0.07, -0.27, -0.06], turn: [0, angle, 0] }),
          ),
        ),
      );
      leg.position.set(side * 0.17, -0.34, 0.02);
      return leg;
    });
    this.body.add(...this.legs);

    this.wings.group.position.set(0, 0.42, 0.1);
    this.wings.group.scale.setScalar(0.8);
    this.body.add(this.wings.group);

    this.body.add(solid(piece(new THREE.TorusGeometry(0.25, 0.07, 6, 12), comb, { at: [0, 0.36, -0.43], turn: [Math.PI / 2 - 0.35, 0, 0] })));
    for (let i = 0; i < 6; i++) {
      const link = solid(piece(box(0.13 - i * 0.006, 0.025, 0.19), comb));
      this.scarf.push(link);
      this.body.add(link);
    }
  }

  /** Before he builds the wings he only has his own, and no gear. */
  set equipped(on: boolean) {
    this.wings.group.visible = on;
    this.headgear.visible = on;
    this.tail.visible = on;
  }

  /** Makes him see-through, for a clone. Call it after `wear`. */
  fade(): void {
    this.root.traverse((part) => {
      if (part instanceof THREE.Mesh && part.material === paint) part.material = ghost;
      part.castShadow = false;
    });
  }

  /** Puts on the equipment he has picked. */
  wear(kit: Kit): void {
    this.wings.fit(kit);
    this.wearHeadgear(kit.head);
    this.wearTail(kit.tail, TRIM_COLORS[kit.trim]);
  }

  private wearHeadgear(head: string): void {
    discard(this.headgear);
    const strap = piece(new THREE.TorusGeometry(0.245, 0.028, 5, 14), woodDark, { at: [0, 0.1, 0], turn: [Math.PI / 2 + 0.2, 0, 0] });
    if (head === 'lamp') {
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0b8 }));
      glow.position.set(0, 0.19, -0.29);
      this.headgear.add(
        solid(
          strap,
          piece(rod(0.12, 0.08, 0.12, 10), brass, { at: [0, 0.18, -0.24], turn: [-Math.PI / 2, 0, 0] }),
          piece(box(0.16, 0.13, 0.08), woodDark, { at: [0, 0.16, 0.24] }),
        ),
        glow,
      );
    } else if (head === 'rainhat') {
      // The brim is long at the back, so the rain runs off behind him.
      this.headgear.add(solid(
        piece(rod(0.37, 0.4, 0.035, 14), 0xf2c230, { at: [0, 0.17, 0.05], turn: [0.16, 0, 0], size: [1, 1, 1.18] }),
        piece(ball(0.25, 2), 0xf2c230, { at: [0, 0.18, 0.02], size: [1, 0.95, 1] }),
        piece(rod(0.255, 0.262, 0.06, 14), 0xc99a1c, { at: [0, 0.21, 0.02] }),
      ));
    } else {
      this.headgear.add(solid(
        strap,
        ...[-1, 1].map((side) =>
          piece(rod(0.075, 0.075, 0.07, 9), brass, { at: [side * 0.095, 0.15, -0.225], turn: [Math.PI / 2 - 0.25, 0, 0] }),
        ),
      ));
    }
    // The hat hides his comb.
    this.comb.visible = head !== 'rainhat';
  }

  private wearTail(tail: string, trim: number): void {
    discard(this.tail);
    this.ribbon.length = 0;
    if (tail === 'rudder') {
      this.tail.add(solid(
        ...[-0.1, 0.1].map((x) => piece(rod(0.022, 0.022, 0.75, 5), wood, { at: [x, 0.02, 0.75], turn: [Math.PI / 2, 0, 0] })),
        piece(box(0.035, 0.5, 0.36), trim, { at: [0, 0.16, 1.12] }),
        piece(box(0.05, 0.56, 0.04), woodLight, { at: [0, 0.16, 0.94] }),
        piece(box(0.56, 0.03, 0.26), trim, { at: [0, -0.02, 1.08] }),
        piece(ball(0.045, 0), brass, { at: [0, 0.44, 0.94] }),
      ));
    } else if (tail === 'kite') {
      for (let i = 0; i < 9; i++) {
        const bow = i % 2 === 1;
        const link = solid(
          piece(box(0.025, 0.025, 0.24), woodLight),
          ...(bow ? [-1, 1].map((side) => piece(cone(0.085, 0.17, 4), i % 4 === 1 ? trim : comb, { at: [side * 0.085, 0, 0], turn: [0, 0, side * Math.PI / 2] })) : []),
        );
        this.ribbon.push(link);
        this.tail.add(link);
      }
    }
  }

  update(dt: number, wind = 0): void {
    const { pose } = this;
    this.now += dt;
    this.beat += pose.flap * dt;
    this.fold = damp(this.fold, pose.fold, 7, dt);
    this.strength = damp(this.strength, pose.strength, 7, dt);
    this.tuck = damp(this.tuck, pose.tuck, 6, dt);

    this.wings.pose(this.beat, this.strength, this.fold, pose.twist);

    const equipped = this.wings.group.visible;
    this.ownWings.forEach((wing, i) => {
      const side = i === 0 ? -1 : 1;
      wing.rotation.z = equipped ? side * 0.08 : side * (0.12 + this.strength * (1 + Math.sin(this.beat)));
    });
    this.legs.forEach((leg, i) => {
      leg.rotation.x = this.tuck * 1.35 + Math.sin(pose.stride + i * Math.PI) * 0.8 * Number(pose.stride !== 0);
    });

    this.trail(wind);

    // The scarf hangs behind him, and streams out in the wind.
    let y = 0.34;
    let z = -0.26;
    this.scarf.forEach((link, i) => {
      const angle = 0.5 * (1 - wind) - 0.32 + Math.sin(this.now * (4 + wind * 9) - i * 0.9) * (0.06 + 0.16 * wind);
      const swing = Math.sin(this.now * 3 - i * 0.7) * 0.1 * wind;
      link.position.set(0.14 + swing * i * 0.4, y - Math.sin(angle) * 0.09 + 0.2 * wind, z + Math.cos(angle) * 0.09);
      link.rotation.set(angle, swing, 0);
      // It lies flat out of sight when there is no wind.
      link.scale.setScalar(Math.max(0.0001, smooth(wind, 0, 0.25)));
      y -= Math.sin(angle) * 0.17;
      z += Math.cos(angle) * 0.17;
    });
  }

  /** The kite tail hangs down behind him, and snakes about in the wind. */
  private trail(wind: number): void {
    let y = -0.02;
    let z = 0.62;
    this.ribbon.forEach((link, i) => {
      const angle = 1.15 * (1 - wind) + 0.1 + Math.sin(this.now * (2 + wind * 6) - i * 0.8) * (0.08 + 0.2 * wind);
      link.position.set(Math.sin(this.now * 3 - i * 0.6) * 0.035 * i * wind, y - Math.sin(angle) * 0.11, z + Math.cos(angle) * 0.11);
      link.rotation.x = angle;
      y = Math.max(-0.5, y - Math.sin(angle) * 0.22);
      z += Math.cos(angle) * 0.22;
    });
  }

  /** Back to standing straight, after a tumble. */
  reset(): void {
    this.root.rotation.set(0, 0, 0);
    this.body.rotation.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);
    this.body.position.set(0, 0, 0);
    this.wings.scatter(0);
    this.pose = { flap: 2, strength: 0.05, fold: 1, twist: 0.2, tuck: 0, stride: 0 };
  }
}
