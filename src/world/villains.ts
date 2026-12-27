import * as THREE from 'three';
import type { Point } from '../flight/around.ts';
import { AHEAD, Model, type Mood, glowing } from './model.ts';
import { PALETTE, ball, bendable, box, cone, gear, hash, join, piece, rod, sheet, smooth, solid } from './shapes.ts';

const { brass, woodDark, wood, woodLight } = PALETTE;
const both = (make: (side: number) => THREE.BufferGeometry | THREE.BufferGeometry[]) => [-1, 1].flatMap(make);

/** The Piranha King, seen from the front: his mouth points up, and his belly to him. */
export const kingShape = (): THREE.BufferGeometry => {
  const RED = 0xb3203a;
  const GREEN = 0x1f7a6a;
  const GOLD = 0xffcf3a;
  return join(
    piece(ball(1.35, 2), GREEN, { size: [1, 1.3, 0.85] }),
    piece(ball(1.2, 1), RED, { at: [0, -0.15, 0.32], size: [0.88, 1.2, 0.8] }),
    // Both jaws, wide open.
    piece(cone(1.05, 1.5, 7), GREEN, { at: [0, 1.75, -0.55], turn: [-0.45, 0, 0], size: [1, 1, 0.5] }),
    piece(cone(0.95, 1.3, 7), RED, { at: [0, 1.5, 0.72], turn: [0.6, 0, 0], size: [1, 1, 0.45] }),
    piece(ball(0.7, 1), 0x3a0812, { at: [0, 1.35, 0.1], size: [1.1, 0.7, 0.8] }),
    ...[-0.6, -0.3, 0, 0.3, 0.6].flatMap((x) => [
      piece(cone(0.13, 0.62 - Math.abs(x) * 0.3, 4), 0xffffff, { at: [x, 2.1 - Math.abs(x) * 0.7, -0.22], turn: [0.5, 0, 0] }),
      piece(cone(0.12, 0.55 - Math.abs(x) * 0.25, 4), 0xffffff, { at: [x, 1.85 - Math.abs(x) * 0.6, 0.62], turn: [-0.4, 0, 0] }),
    ]),
    ...both((side) => [
      piece(ball(0.3, 1), 0xffe45c, { at: [side * 0.95, 0.75, 0.62] }),
      piece(ball(0.15, 1), 0x14060c, { at: [side * 1.03, 0.8, 0.86] }),
      piece(cone(0.15, 0.8, 4), GREEN, { at: [side * 0.92, 1.08, 0.7], turn: [0, 0, side * 1.05] }),
      piece(ball(0.55, 1), RED, { at: [side * 1.6, -0.25, 0.1], size: [1.2, 0.6, 0.25], turn: [0, 0, side * -0.6] }),
      piece(ball(0.75, 1), RED, { at: [side * 0.55, -2.35, -0.1], size: [1, 0.75, 0.25], turn: [0, 0, side * 0.9] }),
    ]),
    // His crown sits at the back of his head.
    piece(rod(0.78, 0.7, 0.32, 9), GOLD, { at: [0, 1.75, -1.15], turn: [-0.7, 0, 0] }),
    ...[-0.6, -0.3, 0, 0.3, 0.6].map((x) => piece(cone(0.17, x === 0 ? 0.95 : 0.65, 4), GOLD, { at: [x, 2.35 - Math.abs(x) * 0.35, -1.45], turn: [-0.5, 0, x * -0.4] })),
  );
};

/** A goblin airship. Its balloon pops when he rams it. The origin is where the bombs drop. */
export class Airship extends Model {
  override readonly enters = [-26, 16, -AHEAD - 10] as const;
  override readonly leaves = 2.4;
  override readonly heart = 3.1;
  private readonly balloon: THREE.Mesh;
  private readonly rag: THREE.Mesh;
  private readonly screw: THREE.Mesh;
  private readonly crew: THREE.Mesh;

  constructor() {
    super();
    const CLOTH = 0x7a9a3a;
    const DARK = 0x4a5f24;
    this.balloon = solid(
      piece(ball(2.4, 2), CLOTH, { size: [1.05, 0.95, 1.7] }),
      ...[-0.9, 0, 0.9].map((x) => piece(new THREE.TorusGeometry(2.3 - Math.abs(x) * 0.35, 0.09, 5, 26), DARK, { at: [x, 0, 0], turn: [0, Math.PI / 2, 0], size: [1.72, 0.97, 1] })),
      // A face that nobody trusts.
      ...both((side) => [
        piece(ball(0.55, 1), 0xfff0b0, { at: [side * 0.9, 0.5, 3.35], size: [1, 1.1, 0.5] }),
        piece(ball(0.24, 1), 0x23140c, { at: [side * 0.8, 0.45, 3.68] }),
        piece(box(1.1, 0.26, 0.2), DARK, { at: [side * 0.95, 1.05, 3.4], turn: [0, 0, side * 0.45] }),
      ]),
      ...[-0.9, -0.45, 0, 0.45, 0.9].map((x, i) => piece(cone(0.24, 0.6, 4), 0xfffbe6, { at: [x, -0.62 + Math.abs(x) * 0.12, 3.55 - Math.abs(x) * 0.2], turn: [i % 2 ? 0 : Math.PI, 0, 0] })),
      piece(box(0.2, 1.8, 1.5), DARK, { at: [0, 1.4, -3.4] }),
      ...both((side) => piece(box(1.8, 0.2, 1.5), DARK, { at: [side * 1.5, 0, -3.4] })),
    );
    this.balloon.position.y = this.heart;
    this.rag = solid(piece(sheet([[0, 0, 0], [-1.8, 0.3, 1], [-0.4, 0, 1.7], [1.5, 0.4, 1.2], [1.9, 0, -0.6], [0.3, 0.3, -1.6], [-1.6, 0, -1]]), CLOTH));
    this.rag.visible = false;
    const cabin = solid(
      piece(box(1.9, 0.9, 3.4), wood, { at: [0, 0.35, 0] }),
      ...[-1.7, 1.7].map((z) => piece(box(2, 0.2, 0.2), woodDark, { at: [0, 0.8, z] })),
      ...both((side) => [
        piece(box(0.2, 0.2, 3.5), woodDark, { at: [side * 0.95, 0.85, 0] }),
        ...[-1.4, 1.4].map((z) => piece(rod(0.05, 0.05, 1.4, 4), 0xe9d3a0, { at: [side * 0.85, 1.3, z] })),
        piece(ball(0.36, 1), 0x23202a, { at: [side * 1.25, 0.1, 0.6] }),
      ]),
      piece(rod(0.3, 0.45, 0.5, 8), 0x3a3440, { at: [0, -0.2, 0.4] }),
      piece(rod(0.12, 0.12, 0.9, 6), brass, { at: [0, 0.4, -2] , turn: [Math.PI / 2, 0, 0] }),
    );
    const goblin = (x: number, z: number, hat: number) => [
      piece(ball(0.38, 1), 0x7dbb3f, { at: [x, 1.25, z] }),
      ...both((side) => [
        piece(cone(0.14, 0.6, 4), 0x7dbb3f, { at: [x + side * 0.5, 1.32, z], turn: [0, 0, -side * 1.3], size: [1, 1, 0.5] }),
        piece(ball(0.1, 1), 0xffe45c, { at: [x + side * 0.14, 1.3, z + 0.34] }),
        piece(rod(0.08, 0.08, 0.6, 5), 0x7dbb3f, { at: [x + side * 0.36, 1.35, z + 0.1], turn: [0, 0, side * -0.7] }),
      ]),
      piece(cone(0.36, 0.6, 6), hat, { at: [x, 1.7, z], turn: [-0.15, 0, 0.2] }),
      piece(cone(0.4, 0.7, 6), 0x6d4326, { at: [x, 0.8, z] }),
    ];
    this.crew = solid(...goblin(-0.4, 1.2, 0xc23a14), ...goblin(0.45, 0.3, 0x6d3a94));
    this.screw = solid(...[0, 1, 2].map((i) => piece(box(0.32, 1.5, 0.08), woodLight, { at: [Math.sin(i * 2.094) * 0.7, Math.cos(i * 2.094) * 0.7, 0], turn: [0, 0.4, -i * 2.094] })));
    this.screw.position.set(0, 0.4, -2.5);
    this.body.add(this.balloon, this.rag, cabin, this.crew, this.screw);
  }

  move(time: number, { charging, striking }: Mood): void {
    this.screw.rotation.z = time * 14;
    this.crew.position.y = Math.abs(Math.sin(time * 5)) * 0.18 + charging * 0.25;
    this.balloon.scale.set(1 + charging * 0.05, 1 + Math.sin(time * 2) * 0.015, 1);
    this.body.rotation.set(charging * 0.12 - striking * 0.12, Math.sin(time * 0.6) * 0.18, Math.sin(time * 1.1) * 0.05);
  }

  leave(age: number, from: THREE.Vector3): void {
    // It bangs, flies around like any balloon that lost its air, and drops.
    this.balloon.visible = age < 0.12;
    this.balloon.scale.setScalar(1 + age * 3);
    this.rag.visible = !this.balloon.visible;
    this.rag.position.set(Math.sin(age * 9) * 1.5, this.heart + 0.5, 0);
    this.rag.rotation.set(age * 5, age * 7, 0);
    const fall = Math.max(0, age - 0.35);
    this.crew.position.y = fall * 7 - fall ** 2 * 2;
    this.body.position.set(from.x + Math.sin(age * 8) * 1.5 * Math.min(1, age), from.y + 1.5 * smooth(age, 0, 0.3) - 17 * fall ** 2, from.z);
    this.body.rotation.set(age * 0.8, 0, Math.sin(age * 6) * 0.5);
  }

  override reset(): void {
    super.reset();
    this.balloon.visible = true;
    this.rag.visible = false;
  }
}

/** He looks out of the river, and dives before he leaps. */
export class King extends Model {
  override readonly enters = [0, -8, -AHEAD] as const;
  override readonly bob = 0.25;
  override readonly leaves = 2;
  private readonly fish = solid(kingShape());
  private readonly foam: THREE.Mesh;

  constructor() {
    super();
    this.fish.scale.setScalar(1.5);
    this.foam = solid(...Array.from({ length: 12 }, (_, i) => piece(ball(0.5 + hash(i, 6) * 0.4, 1), i % 2 ? 0xe6fbff : 0x7fd0e2, {
      at: [Math.cos(i * 0.524) * 2.4, -2, Math.sin(i * 0.524) * 1.9], size: [1, 0.6, 1],
    })));
    this.body.add(this.fish, this.foam);
  }

  move(time: number, { charging, striking }: Mood): void {
    // Up again when the leap is over.
    this.fish.position.y = -smooth(charging, 0.5, 1) * 7 - smooth(striking, 0, 0.4) * 7;
    this.fish.rotation.set(0.15, Math.sin(time * 1.3) * 0.3, Math.sin(time * 9) * 0.05);
    this.foam.rotation.y = time * 1.6;
  }

  leave(age: number, from: THREE.Vector3): void {
    // One last leap, belly up.
    this.body.position.set(from.x, from.y + 11 * age - 11 * age ** 2, from.z);
    this.body.rotation.z = age * 3.2;
    this.fish.position.y = 0;
    this.foam.visible = age < 0.4;
  }

  override reset(): void {
    super.reset();
    this.foam.visible = true;
  }
}

/** The queen of the bats, in the middle of her swarm. */
export class Queen extends Model {
  override readonly leaves = 2;
  private readonly wings: THREE.Mesh[];
  private readonly eyes = new THREE.Mesh(join(...both((side) => piece(ball(0.24, 1), 0xffffff, { at: [side * 0.42, 0.55, 1.02], size: [1.3, 0.8, 0.6], turn: [0, 0, side * 0.4] }))), glowing(0xffd23a));
  private readonly swarm = new THREE.Group();

  constructor() {
    super();
    const FUR = 0x5b2f86;
    const SKIN = 0x9a4fc4;
    const GOLD = 0xffcf3a;
    const lady = solid(
      piece(ball(1.15, 2), FUR, { at: [0, 0.4, 0], size: [1, 0.95, 0.95] }),
      piece(ball(0.62, 1), 0xc79be0, { at: [0, 0.1, 0.72], size: [1.1, 0.8, 0.7] }),
      piece(ball(1.5, 1), FUR, { at: [0, -1.9, -0.1], size: [0.85, 1.25, 0.8] }),
      piece(ball(1.1, 1), 0xc79be0, { at: [0, -1.9, 0.5], size: [0.75, 1.2, 0.7] }),
      piece(box(0.7, 0.1, 0.1), 0x2a0f3a, { at: [0, -0.15, 1.18] }),
      piece(rod(0.72, 0.62, 0.36, 9), GOLD, { at: [0, 1.45, 0] }),
      ...[0, 1, 2, 3, 4].map((i) => piece(cone(0.16, i === 0 ? 0.9 : 0.6, 4), GOLD, { at: [Math.sin(i * 1.257) * 0.62, i === 0 ? 1.95 : 1.8, Math.cos(i * 1.257) * 0.62] })),
      piece(ball(0.17, 1), 0xff4a7a, { at: [0, 1.5, 0.7] }),
      ...both((side) => [
        piece(cone(0.5, 1.7, 5), FUR, { at: [side * 0.95, 1.5, -0.15], turn: [0, 0, side * -0.45], size: [1, 1, 0.5] }),
        piece(cone(0.28, 1.1, 5), 0xc79be0, { at: [side * 0.95, 1.42, 0.02], turn: [0, 0, side * -0.45], size: [1, 1, 0.4] }),
        piece(cone(0.09, 0.4, 4), 0xffffff, { at: [side * 0.22, -0.36, 1.12], turn: [Math.PI, 0, 0] }),
        piece(rod(0.15, 0.1, 0.9, 5), SKIN, { at: [side * 0.5, -3.6, 0] }),
      ]),
    );
    this.wings = [1, -1].map((side) => {
      const wing = solid(
        piece(sheet([[0.4, 0.3, 0], [3.2, 2.6, -0.5], [6.6, 1.6, -0.9], [5.9, -0.8, -0.8], [4.5, 0.1, -0.6], [3.6, -1.9, -0.5], [2.2, -0.5, -0.3], [0.6, -1.7, 0]]), SKIN),
        piece(rod(0.1, 0.2, 3.7, 5), FUR, { at: [1.8, 1.45, -0.2], turn: [0, 0, -0.88] }),
        piece(rod(0.06, 0.1, 3.6, 5), FUR, { at: [4.9, 2.1, -0.65], turn: [0, 0, -1.86] }),
        piece(rod(0.05, 0.08, 4.4, 5), FUR, { at: [3.4, 0.4, -0.45], turn: [0, 0, 0.08] }),
      );
      wing.position.set(side * 0.7, -1, -0.4);
      wing.scale.x = side;
      return wing;
    });
    const small = join(
      piece(ball(0.24, 0), 0x3a2350),
      ...both((side) => [
        piece(sheet([[side * 0.1, 0.1, 0], [side * 0.6, 0.4, 0], [side * 1, 0.1, 0], [side * 0.65, -0.1, 0], [side * 0.4, -0.3, 0]]), 0x6b3f96),
        piece(ball(0.05, 0), 0xffd84d, { at: [side * 0.08, 0.05, 0.22] }),
      ]),
    );
    for (let i = 0; i < 14; i++) {
      const bat = new THREE.Mesh(small, lady.material);
      const angle = i * 2.4;
      bat.position.set(Math.cos(angle) * (4 + (i % 4)), Math.sin(i * 1.7) * 3 - 0.5, Math.sin(angle) * 2);
      this.swarm.add(bat);
    }
    this.body.add(lady, this.eyes, ...this.wings, this.swarm);
  }

  move(time: number, { charging, striking }: Mood): void {
    const beat = Math.sin(time * 4.2);
    // She folds her wings, and throws them open.
    this.wings.forEach((wing, i) => { wing.rotation.set(0, (i === 0 ? 1 : -1) * charging * 0.9, (i === 0 ? 1 : -1) * (beat * 0.35 + striking * 0.5)); });
    this.eyes.scale.setScalar(1 + charging * 0.5 + striking * 0.5);
    this.swarm.scale.setScalar(1 - charging * 0.55 + striking * 0.6);
    this.swarm.children.forEach((bat, i) => {
      const angle = i * 2.4 + time * (0.9 + (i % 3) * 0.3);
      bat.position.x = Math.cos(angle) * (4 + (i % 4));
      bat.position.z = Math.sin(angle) * 2.2;
      bat.scale.y = 0.5 + Math.abs(Math.sin(time * 13 + i)) * 0.9;
    });
    this.body.rotation.y = Math.sin(time * 0.8) * 0.15;
  }

  leave(age: number, from: THREE.Vector3): void {
    // Her swarm scatters, and she flies away on her own, much smaller.
    this.swarm.scale.setScalar(1 + age * 7);
    const away = smooth(age, 0.3, 2);
    this.body.position.set(from.x + away * 18, from.y + away * 16 + Math.sin(age * 20) * 0.3, from.z - away * 20);
    this.body.rotation.set(0, away * 5, 0);
    this.wings.forEach((wing, i) => { wing.rotation.z = (i === 0 ? 1 : -1) * Math.sin(age * 24) * 0.7; });
  }
}

/** She floats in the middle, and shoots through two doors. In the end a third one takes her. */
export class Witch extends Model {
  override readonly leaves = 2.2;
  private readonly orb = new THREE.Mesh(ball(0.55, 1), glowing(0xd46bff));
  private readonly arm = new THREE.Group();
  private readonly doors = [0, 1].map(() => new THREE.Mesh(door(), bendable(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))));
  private readonly exit = new THREE.Mesh(door(), bendable(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));

  constructor() {
    super();
    const ROBE = 0x3d2a7a;
    const TRIM = 0xd46bff;
    const SKIN = 0x9fd6a0;
    const lady = solid(
      piece(cone(1.7, 4.4, 9), ROBE, { at: [0, -2.6, 0] }),
      piece(new THREE.TorusGeometry(1.55, 0.13, 5, 18), TRIM, { at: [0, -4.5, 0], turn: [Math.PI / 2, 0, 0] }),
      piece(ball(0.92, 1), SKIN, { at: [0, 0.2, 0], size: [0.9, 1.05, 0.95] }),
      piece(cone(0.17, 0.75, 5), SKIN, { at: [0, 0.1, 1.05], turn: [1.9, 0, 0] }),
      piece(box(0.6, 0.12, 0.14), 0x2a0f3a, { at: [0.05, -0.32, 0.82], turn: [0, 0, 0.12] }),
      // A crooked hat, and hair down to her shoulders.
      piece(rod(1.75, 1.85, 0.14, 14), ROBE, { at: [0, 0.82, 0], turn: [0.12, 0, 0.08] }),
      piece(cone(0.95, 1.7, 9), ROBE, { at: [0, 1.65, -0.05], turn: [0, 0, 0.12] }),
      piece(cone(0.42, 1.2, 7), ROBE, { at: [-0.5, 2.7, -0.1], turn: [0, 0, 0.8] }),
      piece(rod(0.92, 0.98, 0.26, 9), TRIM, { at: [0, 1.02, -0.02], turn: [0, 0, 0.1] }),
      ...both((side) => [
        piece(ball(0.2, 1), 0xfff27a, { at: [side * 0.32, 0.32, 0.82] }),
        piece(ball(0.09, 1), 0x1a0f2a, { at: [side * 0.3, 0.32, 1] }),
        piece(box(0.5, 0.12, 0.14), 0xff7ad9, { at: [side * 0.36, 0.6, 0.85], turn: [0, 0, side * 0.45] }),
        ...[0, 1, 2].map((i) => piece(ball(0.36 - i * 0.05, 1), 0xff7ad9, { at: [side * (0.88 + i * 0.12), -0.1 - i * 0.5, -0.15] })),
        piece(cone(0.5, 1.9, 6), ROBE, { at: [side * 1.15, -1.4, 0.35], turn: [0.6, 0, side * 0.95] }),
      ]),
    );
    this.arm.add(solid(piece(rod(0.1, 0.14, 4.2, 6), woodDark, { at: [0, 0.4, 0] }), piece(new THREE.TorusGeometry(0.62, 0.1, 5, 14, 4.6), TRIM, { at: [0, 2.9, 0], turn: [0, 0, -0.7] })), this.orb);
    this.orb.position.y = 2.9;
    this.arm.position.set(1.9, -1.6, 0.9);
    this.body.add(lady, this.arm);
    this.around.add(...this.doors, this.exit);
  }

  override aim(from: readonly Point[], near: number): void {
    this.around.visible = true;
    this.exit.visible = false;
    this.doors.forEach((door, i) => {
      const spot = from[i + 1];
      door.visible = spot !== undefined;
      if (!spot) return;
      door.position.set(spot.x, spot.y, -AHEAD + 0.5);
      door.scale.setScalar(Math.max(0.01, 1.9 * near));
    });
  }

  move(time: number, { charging, striking }: Mood): void {
    this.orb.scale.setScalar(0.8 + charging * 0.7 + striking);
    this.arm.rotation.set(charging * -0.4 + striking * 0.6, 0, Math.sin(time * 1.5) * 0.08 - charging * 0.25);
    this.doors.forEach((door, i) => { door.rotation.z = time * (i ? 3 : -3); });
    this.body.rotation.set(0, Math.sin(time * 0.9) * 0.2, Math.sin(time * 1.4) * 0.06);
  }

  leave(age: number, from: THREE.Vector3): void {
    this.around.visible = true;
    const open = smooth(age, 0, 0.5) * (1 - smooth(age, 1.6, 2.1));
    for (const door of this.doors) door.visible = false;
    this.exit.visible = true;
    this.exit.position.set(from.x, from.y - 1, from.z - 1.5);
    this.exit.scale.setScalar(Math.max(0.01, open * 5));
    this.exit.rotation.z = -age * 8;
    const pulled = smooth(age, 0.5, 1.6);
    this.body.position.set(from.x, from.y - pulled, from.z - pulled * 2);
    this.body.scale.setScalar(Math.max(0.01, 1 - pulled));
    this.body.rotation.z = pulled * 11;
  }
}

/** A round door with arms of light, one unit big. */
function door(): THREE.BufferGeometry {
  return join(
    piece(new THREE.CircleGeometry(1, 26), 0x2a0f52),
    piece(new THREE.TorusGeometry(1, 0.11, 6, 30), 0xf08aff),
    ...[0, 1, 2, 3].flatMap((arm) => Array.from({ length: 7 }, (_, i) => {
      const angle = arm * Math.PI / 2 + i * 0.3;
      const far = 0.92 - i * 0.12;
      return piece(ball(0.13 - i * 0.012, 0), i % 2 ? 0xd46bff : 0x9b5cff, { at: [Math.cos(angle) * far, Math.sin(angle) * far, 0.06] });
    })),
  );
}

/** A rooster who stole his idea, and built it out of metal. Number 1 and 2 are only copies. */
export class Rival extends Model {
  override readonly enters = [0, 24, 14] as const;
  override readonly leaves = 2.6;
  override readonly heart = 0;
  private readonly wings: THREE.Mesh[];
  private readonly screw: THREE.Mesh;
  private readonly parts: THREE.Mesh;
  private readonly number: number;

  constructor(number: number) {
    super();
    this.number = number;
    const BLACK = 0x2c2a38;
    const RED = 0xd1272f;
    const STEEL = 0xb4c0cc;
    const DARK = 0x6a7684;
    const bird = solid(
      piece(ball(1.15, 2), BLACK, { size: [0.92, 0.95, 1.2] }),
      piece(ball(0.85, 1), 0x7a1f2a, { at: [0, -0.1, 0.55], size: [0.95, 1, 0.9] }),
      piece(ball(0.72, 1), BLACK, { at: [0, 1.05, 0.85] }),
      piece(cone(0.75, 1, 8), 0xc8622a, { at: [0, 0.7, 0.55], turn: [0.3, 0, 0] }),
      piece(cone(0.24, 0.7, 5), 0xf2b134, { at: [0, 0.98, 1.75], turn: [Math.PI / 2 + 0.2, 0, 0] }),
      piece(ball(0.2, 1), RED, { at: [0, 0.55, 1.5], size: [0.8, 1.5, 0.7] }),
      // A comb like a saw, goggles, and a moustache he is proud of.
      ...[0, 1, 2, 3].map((i) => piece(cone(0.2, 0.75 - i * 0.07, 4), RED, { at: [0, 1.95 - i * 0.12, 1.1 - i * 0.32], turn: [-0.25 * i, 0, 0] })),
      piece(new THREE.TorusGeometry(0.7, 0.08, 5, 16), 0x5b3a22, { at: [0, 1.2, 0.85], turn: [Math.PI / 2 - 0.25, 0, 0] }),
      ...both((side) => [
        piece(rod(0.27, 0.27, 0.18, 10), brass, { at: [side * 0.32, 1.22, 1.42], turn: [Math.PI / 2, 0, 0] }),
        piece(rod(0.2, 0.2, 0.2, 10), 0xff5a3a, { at: [side * 0.32, 1.22, 1.44], turn: [Math.PI / 2, 0, 0] }),
        piece(cone(0.1, 0.7, 4), BLACK, { at: [side * 0.42, 0.82, 1.6], turn: [0, 0, side * -1.25] }),
        piece(rod(0.1, 0.1, 0.9, 5), 0xf2b134, { at: [side * 0.45, -1.3, 0.1], turn: [-0.5, 0, 0] }),
        ...[-0.18, 0, 0.18].map((x) => piece(cone(0.07, 0.5, 4), STEEL, { at: [side * 0.45 + x, -1.75, 0.5], turn: [2, 0, 0] })),
      ]),
      ...[-2, -1, 0, 1, 2].map((i) => piece(sheet([[i * 0.12, 0.2, -0.9], [i * 0.55 - 0.25, 1.6 - Math.abs(i) * 0.25, -2.5], [i * 0.55 + 0.25, 1.6 - Math.abs(i) * 0.25, -2.5]]), i % 2 ? STEEL : RED)),
      // An engine on his back.
      piece(box(0.95, 0.7, 1), DARK, { at: [0, 0.75, -0.6] }),
      ...both((side) => piece(rod(0.12, 0.12, 0.7, 6), brass, { at: [side * 0.3, 1.3, -0.7] })),
    );
    this.wings = [1, -1].map((side) => {
      const wing = solid(
        piece(rod(0.14, 0.2, 3.9, 6), DARK, { at: [2, 0.15, 0.3], turn: [0, 0, Math.PI / 2 + 0.08] }),
        ...[0, 1, 2, 3, 4, 5].flatMap((i) => [
          piece(sheet([[0.7 + i * 0.6, 0.12, 0.35], [1.35 + i * 0.6, 0.14, 0.35], [1.75 + i * 0.62, 0.05, -1.9 + i * 0.2], [1.15 + i * 0.62, 0.02, -2.1 + i * 0.2]]), i % 2 ? STEEL : 0x93a1ae),
          piece(ball(0.08, 0), brass, { at: [1 + i * 0.6, 0.2, 0.3] }),
        ]),
        piece(gear(0.45, brass, 8), 0xe3a62f, { at: [0.75, 0.05, 0.55] }),
      );
      wing.position.set(side * 0.6, 0.35, 0);
      wing.scale.x = side;
      return wing;
    });
    this.screw = solid(...[0, 1].map((i) => piece(box(0.28, 2.3, 0.07), STEEL, { turn: [0, 0.3, i * Math.PI / 2] })), piece(cone(0.2, 0.4, 7), brass, { turn: [-Math.PI / 2, 0, 0] }));
    this.screw.position.set(0, 0.75, -1.35);
    this.parts = solid(...Array.from({ length: 9 }, (_, i) => {
      const at = [(hash(i, 1) - 0.5) * 4, (hash(i, 2) - 0.5) * 3, (hash(i, 3) - 0.5) * 2] as const;
      return i % 2 ? piece(gear(0.4, brass, 7), brass, { at }) : piece(box(0.9, 0.08, 0.5), STEEL, { at, turn: [i, i * 2, 0] });
    }));
    this.parts.visible = false;
    this.body.add(bird, ...this.wings, this.screw, this.parts);
  }

  move(time: number, { charging, striking }: Mood): void {
    const beat = Math.sin(time * 6 + this.number);
    this.wings.forEach((wing, i) => { wing.rotation.set(0.35, 0, (i === 0 ? 1 : -1) * (beat * 0.3 + 0.15 + charging * 0.5 - striking * 0.4)); });
    this.screw.rotation.z = time * 20;
    this.body.rotation.set(charging * -0.25 + striking * 0.25, Math.sin(time * 0.9 + this.number) * 0.2, Math.sin(time * 1.5 + this.number * 2) * 0.12);
  }

  leave(age: number, from: THREE.Vector3): void {
    if (this.number > 0) {
      this.body.scale.setScalar(Math.max(0.01, 1 - age * 4));
      return;
    }
    // His wings fall apart. He flaps with what he has left, and drops.
    this.parts.visible = true;
    this.parts.scale.setScalar(1 + age * 2.4);
    this.parts.position.y = 3 * age - 9 * age ** 2;
    this.wings.forEach((wing, i) => {
      const side = i === 0 ? 1 : -1;
      wing.position.set(side * (0.6 + age * 3.5), 0.35 + age * 2 - age ** 2 * 7, 0);
      wing.rotation.z = side * age * 5;
    });
    const fall = Math.max(0, age - 0.9);
    this.body.position.set(from.x + Math.sin(age * 30) * 0.15, from.y - 14 * fall ** 2, from.z);
    this.body.rotation.set(0.2, fall * 4, Math.sin(age * 26) * 0.12);
  }

  override reset(): void {
    super.reset();
    this.parts.visible = false;
    this.wings.forEach((wing, i) => wing.position.set((i === 0 ? 1 : -1) * 0.6, 0.35, 0));
  }
}
