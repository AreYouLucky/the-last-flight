import * as THREE from 'three';
import type { Boss } from '../flight/bosses.ts';
import { type Flyer, type Obstacle, flyerAt } from '../flight/course.ts';
import { AHEAD, Model, type Mood, glowing } from './model.ts';
import { Airship, King, Queen, Rival, Witch } from './villains.ts';
import { whale } from './whale.ts';
import { ball, bendable, box, clamp, cone, damp, hash, join, paint, piece, rod, sheet, smooth, solid } from './shapes.ts';

const wingShape = (skin: number, bone: number) => join(
  piece(sheet([[0.5, 0.2, 0], [4.2, 3.4, -0.6], [8.6, 2.2, -1.2], [7.4, -0.6, -1], [5.4, 0.2, -0.8], [4.2, -1.9, -0.6], [2.4, -0.5, -0.3], [0.7, -1.4, 0]]), skin),
  piece(rod(0.12, 0.26, 5.1, 5), bone, { at: [2.35, 1.85, -0.25], turn: [0, 0, -0.86] }),
  piece(rod(0.07, 0.12, 4.6, 5), bone, { at: [6.4, 2.8, -0.85], turn: [0, 0, -1.84] }),
  piece(rod(0.05, 0.1, 4.8, 5), bone, { at: [5.8, 1.4, -0.7], turn: [0, 0, 0.68] }),
  piece(rod(0.05, 0.1, 5.2, 5), bone, { at: [4.2, 0.8, -0.55], turn: [0, 0, 0] }),
);

/** Red, horned and full of fire. An avalanche buries it. */
class Dragon extends Model {
  override readonly leaves = 2;
  private readonly jaw: THREE.Mesh;
  private readonly fire = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), glowing(0xffa52a));
  private readonly wings: THREE.Mesh[];
  private readonly tail: THREE.Mesh;
  private readonly snow: THREE.InstancedMesh;

  constructor() {
    super();
    const RED = 0xc0281f;
    const DARK = 0x7a1418;
    const GOLD = 0xf2b648;
    const head = solid(
      piece(box(1.5, 0.75, 1.9), RED, { at: [0, 0.5, -0.5] }),
      piece(ball(1.05, 1), RED, { at: [0, 0.65, -1.6] }),
      piece(cone(0.5, 0.8, 5), DARK, { at: [0, 1, 0.1], turn: [0.5, 0, 0] }),
      ...[-1, 1].flatMap((side) => [
        piece(cone(0.28, 2.2, 5), GOLD, { at: [side * 0.8, 1.8, -2.3], turn: [-0.8, 0, side * -0.3] }),
        piece(ball(0.25, 1), 0xffe45c, { at: [side * 0.55, 0.98, -0.75] }),
        piece(ball(0.12, 1), 0x1a0f08, { at: [side * 0.57, 0.98, -0.54] }),
        piece(cone(0.17, 0.9, 4), DARK, { at: [side * 0.5, 1.26, -0.7], turn: [0, 0, side * 1.95] }),
        piece(ball(0.14, 1), DARK, { at: [side * 0.38, 0.82, 0.42] }),
        ...[0.35, -0.1, -0.55].map((z) => piece(cone(0.11, 0.36, 4), 0xfff6e6, { at: [side * 0.6, 0.02, z], turn: [Math.PI, 0, 0] })),
      ]),
      // The neck and the body.
      ...[0, 1, 2, 3].map((i) => piece(ball(0.85 + i * 0.2, 1), i % 2 ? RED : 0xaf2019, { at: [0, 0.1 - i * 0.75, -2.5 - i * 0.9] })),
      piece(ball(2.2, 1), RED, { at: [0, -3.2, -6.4], size: [1, 1, 1.5] }),
      piece(ball(1.9, 1), GOLD, { at: [0, -3.6, -5.7], size: [0.85, 0.95, 1.4] }),
      ...[0, 1, 2, 3, 4].map((i) => piece(cone(0.28, 0.85, 4), GOLD, { at: [0, 1 - i * 0.62, -3 - i * 0.95], turn: [-0.5, 0, 0] })),
      ...[-1, 1].flatMap((side) => [
        piece(rod(0.35, 0.5, 1.7, 6), RED, { at: [side * 1.2, -5.1, -6], turn: [0.4, 0, 0] }),
        ...[-0.25, 0, 0.25].map((x) => piece(cone(0.13, 0.7, 4), GOLD, { at: [side * 1.2 + x, -6, -5.4], turn: [2.2, 0, 0] })),
      ]),
    );
    this.jaw = solid(
      piece(box(1.25, 0.32, 1.9), DARK, { at: [0, -0.16, 0.95] }),
      ...[-1, 1].flatMap((side) => [0.6, 1.1, 1.6].map((z) => piece(cone(0.1, 0.3, 4), 0xfff6e6, { at: [side * 0.5, 0.12, z] }))),
    );
    this.jaw.position.set(0, 0.05, -1.4);
    this.wings = [1, -1].map((side) => {
      const wing = solid(wingShape(0xe3662c, DARK));
      wing.position.set(side * 1.2, -2, -6);
      wing.scale.x = side;
      return wing;
    });
    this.tail = solid(
      ...[0, 1, 2, 3, 4, 5].map((i) => piece(ball(1.1 - i * 0.15, 1), RED, { at: [Math.sin(i * 0.7) * 0.9, -i * 0.5, -i * 1.1] })),
      piece(cone(0.6, 1.4, 4), GOLD, { at: [Math.sin(4.2) * 0.9, -3.3, -7], turn: [-Math.PI / 2, 0, 0], size: [1, 1, 0.4] }),
    );
    this.tail.position.set(0, -3.6, -9);
    this.body.add(head, this.jaw, this.fire, ...this.wings, this.tail);
    this.fire.position.set(0, 0.05, -0.5);

    this.snow = new THREE.InstancedMesh(piece(ball(1, 1), 0xf4f9ff), paint, 46);
    this.snow.frustumCulled = false;
    this.around.add(this.snow);
  }

  move(time: number, { charging, striking }: Mood): void {
    this.jaw.rotation.x = 0.12 + Math.max(charging * 0.45, striking * 0.75);
    this.fire.scale.setScalar(0.01 + charging * 1.1 + striking * 1.5);
    const beat = Math.sin(time * 3.4);
    this.wings.forEach((wing, i) => { wing.rotation.z = (i === 0 ? 1 : -1) * (beat * 0.42 + 0.1); });
    this.tail.rotation.y = Math.sin(time * 1.8) * 0.35;
    this.body.rotation.x = charging * -0.16 + striking * 0.2;
  }

  leave(age: number, from: THREE.Vector3): void {
    this.around.visible = true;
    // Snow and ice from above. It hits after half a second, and takes the dragon down.
    for (let i = 0; i < this.snow.count; i++) {
      const fallen = Math.max(0, age - hash(i, 1) * 0.55);
      const y = 34 + hash(i, 2) * 10 - 34 * fallen - 22 * fallen ** 2;
      dummy.position.set(from.x + (hash(i, 3) - 0.5) * 17, Math.max(-3, y), from.z - 5 + (hash(i, 4) - 0.5) * 12);
      dummy.rotation.set(age * 4 + i, age * 3, i);
      dummy.scale.setScalar(0.6 + hash(i, 5) * 1.5);
      dummy.updateMatrix();
      this.snow.setMatrixAt(i, dummy.matrix);
    }
    this.snow.instanceMatrix.needsUpdate = true;
    const fall = Math.max(0, age - 0.55);
    this.body.position.y = from.y - 6 * fall - 24 * fall ** 2;
    this.body.rotation.set(0.5 * smooth(age, 0.4, 1), 0, fall * 1.4);
    this.jaw.rotation.x = 0.8;
    this.fire.scale.setScalar(0.01);
    this.wings.forEach((wing, i) => { wing.rotation.z = (i === 0 ? 1 : -1) * (0.9 * smooth(age, 0.3, 0.9)); });
  }
}

/** Snakes for hair, and eyes that turn him to stone. She is pulled back to where she came from. */
class Medusa extends Model {
  override readonly leaves = 2.4;
  private readonly hair: THREE.Mesh[];
  private readonly eyes = new THREE.Mesh(
    join(...[-1, 1].map((side) => piece(ball(0.27, 1), 0xffffff, { at: [side * 0.42, 0.1, 0.98], size: [1.2, 0.8, 0.6] }))), glowing(0xf4ff5a),
  );
  private readonly look = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 5, 32), glowing(0xe6ff6a, 0.8));
  private readonly tail: THREE.Mesh;
  private readonly pit = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), glowing(0xff3a12, 0.92));
  private readonly flames: THREE.Mesh;

  constructor() {
    super();
    const SKIN = 0x8cc274;
    const SCALE = 0x3f8a55;
    const ROBE = 0x6d3a94;
    const GOLD = 0xf2c14a;
    const bust = solid(
      piece(ball(1.1, 2), SKIN, { size: [0.92, 1.12, 0.95] }),
      piece(cone(0.16, 0.45, 4), 0x6fa35a, { at: [0, -0.15, 1.08], turn: [0.3, 0, 0] }),
      piece(box(0.75, 0.16, 0.2), 0x3a1220, { at: [0, -0.6, 0.86] }),
      ...[-1, 1].flatMap((side) => [
        piece(cone(0.08, 0.34, 4), 0xffffff, { at: [side * 0.25, -0.72, 0.98], turn: [Math.PI, 0, 0] }),
        piece(cone(0.12, 0.9, 4), 0x2f6b40, { at: [side * 0.45, 0.42, 0.95], turn: [0, 0, side * 2] }),
        piece(ball(0.62, 1), GOLD, { at: [side * 1.35, -1.9, -0.1] }),
        piece(rod(0.24, 0.3, 2, 6), SKIN, { at: [side * 1.95, -2.5, 0.35], turn: [-0.5, 0, side * 0.75] }),
        ...[-0.15, 0.05, 0.25].map((x) => piece(cone(0.09, 0.6, 4), SCALE, { at: [side * 2.6 + x, -3.1, 1.05], turn: [2.3, 0, side * -0.4] })),
      ]),
      piece(rod(0.42, 0.5, 0.8, 7), SKIN, { at: [0, -1.35, -0.05] }),
      piece(cone(1.5, 3.2, 8), ROBE, { at: [0, -3, -0.1], turn: [Math.PI, 0, 0] }),
      piece(rod(0.75, 0.8, 0.35, 8), GOLD, { at: [0, -3.8, -0.1] }),
    );
    const snake = (angle: number, long: number): THREE.BufferGeometry[] => Array.from({ length: 5 }, (_, i) => {
      const away = 0.95 + i * 0.36 * long;
      const turned = angle + Math.sin(i * 1.4) * 0.17;
      return piece(ball(i === 4 ? 0.27 : 0.21, 1), i % 2 ? SCALE : 0x63b56a, {
        at: [Math.cos(turned) * away, Math.sin(turned) * away + 0.1, -0.15 + Math.sin(i * 1.2) * 0.25],
      });
    });
    this.hair = [0, 1].map((half) => solid(
      ...Array.from({ length: 6 }, (_, i) => snake(((i * 2 + half) / 11) * Math.PI * 1.25 - 0.4, 0.85 + ((i * 7) % 3) * 0.2)).flat(),
    ));
    this.tail = solid(...Array.from({ length: 11 }, (_, i) => piece(ball(1 - i * 0.075, 1), i % 2 ? SCALE : 0x63b56a, {
      at: [Math.sin(i * 0.75) * 1.1, -i * 0.52, -i * 0.3],
    })));
    this.tail.position.set(0, -4.4, -0.2);
    this.body.add(bust, ...this.hair, this.eyes, this.look, this.tail);
    this.look.position.z = 1.3;

    this.flames = new THREE.Mesh(join(...Array.from({ length: 16 }, (_, i) => {
      const angle = (i / 16) * Math.PI * 2;
      return piece(cone(0.55, 2.2 + hash(i, 8) * 2, 5), i % 2 ? 0xff7a1f : 0xffc83a, { at: [Math.cos(angle) * 4.4, 0.9, Math.sin(angle) * 3] });
    })), bendable(new THREE.MeshBasicMaterial({ vertexColors: true })));
    this.around.add(this.pit, this.flames);
  }

  move(time: number, { charging, striking }: Mood): void {
    this.hair.forEach((half, i) => {
      half.rotation.z = Math.sin(time * 2.3 + i * 2) * 0.12;
      half.scale.setScalar(1 + Math.sin(time * 3.1 + i * 3) * 0.05 + striking * 0.18);
    });
    this.eyes.scale.setScalar(1 + charging * 0.7 + striking * 0.9);
    // The look itself: a ring that grows towards him.
    this.look.visible = striking > 0;
    this.look.scale.setScalar(1 + (1 - striking) * 9);
    this.tail.rotation.z = Math.sin(time * 1.6) * 0.2;
    this.body.rotation.y = Math.sin(time * 0.9) * 0.15;
  }

  leave(age: number, from: THREE.Vector3): void {
    this.around.visible = true;
    this.look.visible = false;
    // The pit opens under her, pulls her in and shuts.
    const open = smooth(age, 0, 0.45) * (1 - smooth(age, 1.8, 2.3));
    this.around.position.set(from.x, 0.2, from.z - 1);
    this.around.scale.set(Math.max(0.001, open), Math.max(0.001, open * (0.9 + Math.sin(age * 22) * 0.12)), Math.max(0.001, open));
    this.pit.scale.set(5, 1, 3.5);
    const pulled = smooth(age, 0.4, 1.8);
    this.body.position.y = from.y - (from.y + 5) * pulled ** 1.6;
    this.body.rotation.set(0, pulled * 9, Math.sin(age * 16) * 0.16);
    this.eyes.scale.setScalar(1.8);
  }
}

/** One of three flying saucers, with a pilot. They run away. */
class Saucer extends Model {
  override readonly leaves = 1.8;
  override readonly bob = 0.8;
  private readonly hull: THREE.Mesh;
  private readonly lights: THREE.Mesh;
  private readonly gun = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), glowing(0x8dff5a));
  private readonly number: number;

  constructor(number: number) {
    super();
    this.number = number;
    this.hull = solid(
      piece(ball(2.4, 2), 0xaebccd, { at: [0, 0.7, 0], size: [1, 0.24, 1] }),
      piece(ball(1.5, 1), 0x6b7a90, { at: [0, 0.4, 0], size: [1, 0.34, 1] }),
      piece(rod(1.25, 1.45, 0.3, 14), 0xdfe8f2, { at: [0, 1.2, 0] }),
      piece(rod(0.35, 0.5, 0.5, 8), 0x46536a, { at: [0, -0.1, 0] }),
    );
    const pilot = solid(
      piece(ball(0.62, 1), 0x7ddc5a, { at: [0, 1.85, 0], size: [1, 1.15, 0.9] }),
      ...[-1, 1].flatMap((side) => [
        piece(ball(0.2, 1), 0x14101f, { at: [side * 0.25, 1.92, 0.46], size: [1, 1.35, 0.6], turn: [0, 0, side * 0.4] }),
        piece(rod(0.03, 0.03, 0.6, 4), 0x7ddc5a, { at: [side * 0.25, 2.7, 0], turn: [0, 0, side * -0.3] }),
        piece(ball(0.1, 1), 0xd8ff7a, { at: [side * 0.34, 3, 0] }),
      ]),
    );
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.2, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), glowing(0xa8f4ff, 0.28));
    dome.position.y = 1.3;
    this.lights = new THREE.Mesh(join(...Array.from({ length: 10 }, (_, i) => {
      const angle = (i / 10) * Math.PI * 2;
      return piece(ball(0.17, 1), 0xffffff, { at: [Math.cos(angle) * 2.15, 0.62, Math.sin(angle) * 2.15] });
    })), glowing(0xffe45c));
    this.gun.position.y = -0.4;
    this.body.add(this.hull, pilot, dome, this.lights, this.gun);
  }

  move(time: number, { charging, striking }: Mood): void {
    this.lights.rotation.y = time * 2.4;
    this.gun.scale.setScalar(0.25 + charging * 1 + striking * 1.3);
    this.body.rotation.set(0.12, 0, Math.sin(time * 2.1 + this.number * 2) * 0.16);
  }

  leave(age: number, from: THREE.Vector3): void {
    // They shake, and shoot up into the sky one after another.
    const flown = Math.max(0, age - 0.45 - this.number * 0.18);
    this.body.position.set(from.x + Math.sin(age * 40) * 0.12 * Number(flown === 0), from.y + 90 * flown ** 2, from.z - 60 * flown ** 2);
    this.body.scale.set(1 - Math.min(0.5, flown), 1 + flown * 2.5, 1 - Math.min(0.5, flown));
    this.lights.rotation.y = age * 14;
  }
}

/** He stands on a floating piece of ice and throws his young. It tips over. */
class Yeti extends Model {
  override readonly enters = [0, -6, -AHEAD - 12] as const;
  override readonly bob = 0;
  override readonly leaves = 2;
  private readonly arms: THREE.Mesh;

  constructor() {
    super();
    const FUR = 0xf3f8ff;
    const SHADE = 0xc9d9ea;
    const FACE = 0x6f9fc6;
    const beast = solid(
      piece(ball(2.7, 1), FUR, { at: [0, -5, -0.4], size: [1, 1.12, 0.85] }),
      piece(ball(1.8, 1), SHADE, { at: [0, -5.3, 0.75], size: [1, 1.1, 0.7] }),
      piece(ball(1.55, 1), FUR, { at: [0, -2, 0], size: [1.1, 1, 0.95] }),
      piece(ball(1.1, 1), FACE, { at: [0, -2.15, 0.75], size: [1.05, 0.9, 0.7] }),
      piece(box(1.3, 0.42, 0.3), 0x2a1a24, { at: [0, -2.65, 1.36] }),
      ...[-1, 1].flatMap((side) => [
        piece(ball(0.27, 1), 0xffffff, { at: [side * 0.45, -1.85, 1.42] }),
        piece(ball(0.13, 1), 0x1a1220, { at: [side * 0.42, -1.85, 1.64] }),
        piece(cone(0.16, 0.95, 4), SHADE, { at: [side * 0.45, -1.42, 1.4], turn: [0, 0, side * 1.95] }),
        piece(cone(0.13, 0.5, 4), 0xffffff, { at: [side * 0.38, -2.45, 1.55] }),
        piece(cone(0.32, 1.3, 5), 0x8a7a6a, { at: [side * 1.3, -0.75, 0], turn: [0, 0, side * -0.7] }),
        piece(rod(0.85, 0.7, 2, 7), FUR, { at: [side * 1.25, -7.6, -0.2] }),
        piece(ball(0.8, 1), FACE, { at: [side * 1.3, -8.4, 0.3], size: [1, 0.5, 1.4] }),
      ]),
      // The ice he stands on.
      piece(rod(5, 4.2, 1.1, 9), 0xdff3ff, { at: [0, -9, 0], size: [1, 1, 0.8] }),
      piece(rod(4.3, 3, 1.4, 9), 0x8fc6e6, { at: [0, -10, 0], size: [1, 1, 0.8] }),
    );
    this.arms = solid(...[-1, 1].flatMap((side) => [
      piece(rod(0.6, 0.75, 3.4, 7), FUR, { at: [side * 0.45, 1.4, 0], turn: [0, 0, side * -0.18] }),
      piece(ball(0.75, 1), FACE, { at: [side * 0.8, 3.2, 0.1] }),
    ]).map((shape, i) => shape.translate((i < 2 ? -1 : 1) * 2, 0, 0)));
    this.arms.position.set(0, -3.4, -0.2);
    this.body.add(beast, this.arms);
  }

  move(time: number, { charging, striking }: Mood): void {
    this.arms.rotation.x = -charging * 0.7 + striking * 1.2;
    this.body.rotation.set(0, Math.sin(time * 0.8) * 0.12, Math.sin(time * 1.4) * 0.05);
  }

  leave(age: number, from: THREE.Vector3): void {
    // The ice tips, his arms spin, and in he goes.
    this.arms.rotation.x = age * 16;
    const tip = smooth(age, 0.1, 1.1);
    this.body.rotation.set(-tip * 0.5, 0, tip * 1.15);
    this.body.position.y = from.y - 16 * smooth(age, 0.6, 1.8);
  }
}

/** On his thundercloud. In the end his own lightning hits him. */
class Zeus extends Model {
  override readonly leaves = 2;
  private readonly arm = new THREE.Group();
  private readonly bolt: THREE.Mesh;
  private readonly cloud: THREE.Mesh;
  private readonly strike: THREE.Mesh;

  constructor() {
    super();
    const SKIN = 0xe0a477;
    const ROBE = 0xf6f1e4;
    const HAIR = 0xffffff;
    const GOLD = 0xffcf3a;
    // The origin is in his hand, up at the side.
    const [x, y] = [-2.5, -2.6];
    const jag = (points: readonly (readonly [number, number])[], color: number, wide: number) => points.slice(1).map(([bx, by], i) => {
      const [ax, ay] = points[i];
      return piece(box(wide, Math.hypot(bx - ax, by - ay) + wide * 0.6, wide), color, { at: [(ax + bx) / 2, (ay + by) / 2, 0], turn: [0, 0, Math.atan2(ax - bx, by - ay)] });
    });
    const god = solid(
      piece(ball(0.95, 1), SKIN, { at: [x, y + 1.7, 0], size: [0.92, 1.1, 0.95] }),
      piece(ball(1, 1), HAIR, { at: [x, y + 2, -0.28], size: [1.12, 1.05, 0.95] }),
      piece(cone(0.85, 2, 7), HAIR, { at: [x, y + 0.45, 0.62], turn: [Math.PI - 0.2, 0, 0], size: [1, 1, 0.65] }),
      piece(ball(0.62, 1), HAIR, { at: [x, y + 1.25, 0.6], size: [1.25, 0.55, 0.7] }),
      piece(new THREE.TorusGeometry(0.98, 0.12, 5, 14), GOLD, { at: [x, y + 2.25, -0.05], turn: [Math.PI / 2 - 0.15, 0, 0] }),
      ...[-1, 1].flatMap((side) => [
        piece(ball(0.17, 1), 0x9ff0ff, { at: [x + side * 0.36, y + 1.85, 0.84] }),
        piece(box(0.55, 0.16, 0.2), HAIR, { at: [x + side * 0.38, y + 2.12, 0.84], turn: [0, 0, side * 0.35] }),
        piece(ball(0.72, 1), SKIN, { at: [x + side * 1.5, y - 0.1, 0] }),
      ]),
      piece(ball(1.55, 1), SKIN, { at: [x, y - 0.8, 0], size: [1.1, 1, 0.72] }),
      piece(cone(2, 3.4, 9), ROBE, { at: [x, y - 2.2, 0], size: [1, 1, 0.8] }),
      piece(box(0.75, 3.1, 0.3), ROBE, { at: [x + 0.1, y - 0.8, 1], turn: [-0.12, 0, 0.75] }),
      piece(rod(1.32, 1.4, 0.32, 9), GOLD, { at: [x, y - 1.75, 0], size: [1, 1, 0.82] }),
      piece(rod(0.42, 0.5, 2, 6), SKIN, { at: [x - 1.95, y - 1, 0.4], turn: [-0.5, 0, -0.35] }),
    );
    // His arm turns at the shoulder.
    this.arm.position.set(x + 1.6, y, 0);
    this.arm.add(solid(
      piece(rod(0.42, 0.5, 1.5, 6), SKIN, { at: [0.45, 0.6, 0], turn: [0, 0, -0.65] }),
      piece(rod(0.34, 0.42, 1.5, 6), SKIN, { at: [0.9, 1.8, 0], turn: [0, 0, 0] }),
      piece(ball(0.42, 1), SKIN, { at: [0.9, 2.65, 0] }),
    ));
    this.bolt = new THREE.Mesh(join(...jag([[-1.4, -0.9], [-0.2, 0.1], [-0.5, 0.35], [0.7, 1.1], [0.35, 1.35], [1.5, 2.2]], 0xffe14a, 0.3)), bendable(new THREE.MeshBasicMaterial({ vertexColors: true })));
    this.bolt.position.set(0.9, 2.65, 0.3);
    this.arm.add(this.bolt);
    this.cloud = solid(...Array.from({ length: 15 }, (_, i) => piece(ball(1.15 + hash(i, 3) * 0.8, 1), i % 3 ? 0x7d86a6 : 0xa9b1cc, {
      at: [x + (hash(i, 1) - 0.5) * 8, y - 4.3 - hash(i, 2) * 1.2, (hash(i, 4) - 0.5) * 4], size: [1.2, 0.75, 1],
    })));
    this.body.add(god, this.arm, this.cloud);
    this.strike = new THREE.Mesh(join(...jag([[0, 0], [1.1, 5], [-0.7, 6.5], [0.9, 13], [-0.9, 15], [0.4, 24]], 0xffffff, 0.75)), bendable(new THREE.MeshBasicMaterial({ vertexColors: true })));
    this.around.add(this.strike);
  }

  move(time: number, { charging, striking }: Mood): void {
    this.arm.rotation.x = -charging * 0.7 + striking * 0.9;
    this.bolt.scale.setScalar(0.75 + charging * 0.6 + Math.sin(time * 23) * 0.05);
    this.bolt.visible = striking < 0.35;
    this.cloud.scale.set(1 + Math.sin(time * 1.7) * 0.02, 1, 1);
    this.body.rotation.set(0, Math.sin(time * 0.8) * 0.12, Math.sin(time * 1.1) * 0.03);
  }

  leave(age: number, from: THREE.Vector3): void {
    this.around.visible = true;
    // One bolt, that takes another shape twice.
    this.strike.visible = age < 0.55;
    this.strike.position.set(from.x - 2.5, from.y - 1, from.z);
    this.strike.scale.x = Math.floor(age * 9) % 2 ? -1 : 1;
    this.bolt.visible = false;
    // He shakes, then he drops through his cloud.
    const fall = Math.max(0, age - 0.6);
    this.body.position.set(from.x + Math.sin(age * 45) * 0.16 * Number(fall === 0), from.y - 26 * fall ** 2, from.z);
    this.body.rotation.set(0, 0, fall * 1.6);
    this.arm.rotation.x = Math.sin(age * 20) * 0.8;
    this.cloud.scale.setScalar(Math.max(0.001, 1 - smooth(age, 0.5, 1.2)));
  }

  override reset(): void {
    super.reset();
    this.cloud.scale.setScalar(1);
  }
}

/** He rises out of the river. In the end the biggest of his whales swallows him. */
class Poseidon extends Model {
  override readonly enters = [0, -7, -AHEAD - 4] as const;
  override readonly bob = 0.35;
  override readonly leaves = 2.2;
  private readonly arm = new THREE.Group();
  private readonly wave: THREE.Mesh;
  private readonly beast = solid(whale());

  constructor() {
    super();
    const SKIN = 0x58b7a6;
    const SCALE = 0x2a7f8e;
    const BEARD = 0xdaf7f2;
    const GOLD = 0xffcf3a;
    const god = solid(
      piece(ball(1.15, 1), SKIN, { at: [0, 1, 0], size: [0.92, 1.1, 0.95] }),
      piece(ball(1.2, 1), BEARD, { at: [0, 1.25, -0.4], size: [1.08, 1.1, 0.9] }),
      ...[-0.6, -0.2, 0.2, 0.6].map((x, i) => piece(cone(0.42, 2.3 - Math.abs(x), 5), i % 2 ? BEARD : 0xb4e6e0, { at: [x, -0.45, 0.75], turn: [Math.PI - 0.15, 0, x * 0.3] })),
      piece(rod(1.02, 0.95, 0.4, 9), GOLD, { at: [0, 1.85, -0.1] }),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => piece(cone(0.2, i === 0 ? 1.1 : 0.7, 4), GOLD, { at: [Math.sin(i * 0.9) * 0.95, i === 0 ? 2.5 : 2.3, Math.cos(i * 0.9) * 0.95 - 0.1] })),
      ...[-1, 1].flatMap((side) => [
        piece(ball(0.2, 1), 0xffffff, { at: [side * 0.42, 1.15, 0.98] }),
        piece(ball(0.1, 1), 0x0d2630, { at: [side * 0.42, 1.15, 1.15] }),
        piece(box(0.65, 0.18, 0.22), BEARD, { at: [side * 0.44, 1.48, 0.98], turn: [0, 0, side * 0.35] }),
        piece(ball(0.95, 1), SKIN, { at: [side * 1.9, -1.1, 0] }),
        piece(cone(0.4, 1, 4), SCALE, { at: [side * 2.25, -0.4, 0], turn: [0, 0, side * -0.6], size: [1, 1, 0.4] }),
      ]),
      piece(ball(2, 1), SKIN, { at: [0, -2, 0], size: [1.12, 1, 0.75] }),
      piece(rod(1.75, 1.9, 2.8, 9), SCALE, { at: [0, -4.4, 0], size: [1, 1, 0.8] }),
      piece(rod(1.85, 1.9, 0.4, 9), GOLD, { at: [0, -3.2, 0], size: [1, 1, 0.82] }),
      piece(rod(0.52, 0.62, 2.6, 6), SKIN, { at: [-2.4, -2.4, 0.5], turn: [-0.5, 0, -0.3] }),
    );
    this.arm.position.set(1.9, -1.1, 0);
    this.arm.add(solid(
      piece(rod(0.55, 0.62, 2.2, 6), SKIN, { at: [0.75, -0.3, 0.6], turn: [0.9, 0, 0.9] }),
      piece(ball(0.52, 1), SKIN, { at: [1.6, 0.1, 1.2] }),
      piece(rod(0.13, 0.13, 7.6, 6), GOLD, { at: [1.6, 0.2, 1.2] }),
      piece(box(1.7, 0.24, 0.24), GOLD, { at: [1.6, 4, 1.2] }),
      ...[-0.75, 0, 0.75].map((x) => piece(cone(0.24, x === 0 ? 1.9 : 1.45, 4), 0xfff0b0, { at: [1.6 + x, 4.8, 1.2] })),
    ));
    this.wave = solid(...Array.from({ length: 14 }, (_, i) => piece(ball(0.75 + hash(i, 6) * 0.5, 1), i % 2 ? 0xe6fbff : 0x7fd0e2, {
      at: [Math.cos(i * 0.449) * 2.7, -5.6, Math.sin(i * 0.449) * 2.2], size: [1, 0.7, 1],
    })));
    this.body.add(god, this.arm, this.wave);
    this.around.add(this.beast);
  }

  move(time: number, { charging, striking }: Mood): void {
    // He lifts his trident, and brings it down.
    this.arm.position.y = -1.1 + charging * 1.5 - striking * 0.9;
    this.arm.rotation.x = striking * 0.35;
    this.wave.rotation.y = time * 1.5;
    this.body.rotation.y = Math.sin(time * 0.9) * 0.13;
  }

  leave(age: number, from: THREE.Vector3): void {
    this.around.visible = true;
    // The whale comes up around him, and takes him down with it.
    const up = Math.sin(Math.min(1, age / 1.9) * Math.PI);
    this.beast.scale.setScalar(4);
    this.beast.position.set(from.x, -15 + up * 20, from.z);
    this.beast.rotation.set(0, 0, smooth(age, 0.9, 1.9) * 0.5);
    const swallowed = smooth(age, 0.45, 0.8);
    this.body.scale.setScalar(Math.max(0.001, 1 - swallowed));
    this.body.position.set(from.x, from.y + swallowed * 1.5, from.z);
    this.arm.rotation.z = Math.sin(age * 22) * 0.4;
  }

  override reset(): void {
    super.reset();
    this.arm.rotation.set(0, 0, 0);
  }
}

/** Two nomads on a raft with a sail. In the end it falls apart. */
class Nomads extends Model {
  override readonly enters = [0, 4.2, -AHEAD - 40] as const;
  override readonly bob = 0.18;
  override readonly leaves = 2.2;
  private readonly logs: THREE.Mesh[];
  private readonly sail: THREE.Mesh;
  private readonly crew: THREE.Mesh[];
  private readonly nets: THREE.Mesh[] = [];

  constructor() {
    super();
    const WOOD = [0x9a6234, 0x84512a, 0xb0733f];
    this.logs = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((x, i) => {
      const log = solid(
        piece(rod(0.52, 0.52, 6.2 + (i % 2) * 0.7, 7), WOOD[i % 3], { turn: [Math.PI / 2, 0, 0] }),
        ...[-1.8, 1.8].map((z) => piece(box(1.12, 0.2, 0.3), 0xe9d3a0, { at: [0, 0.48, z] })),
      );
      log.position.set(x, -3.9, 0);
      return log;
    });
    this.sail = solid(
      piece(rod(0.15, 0.2, 7.6, 6), 0x6d4326, { at: [0, 0, -1.6] }),
      piece(rod(0.1, 0.1, 5, 5), 0x6d4326, { at: [0, 3.2, -1.5], turn: [0, 0, Math.PI / 2] }),
      piece(box(4.6, 3.8, 0.12), 0xd9803f, { at: [0, 1.2, -1.45] }),
      ...[-1.5, 0, 1.5].map((x) => piece(box(0.55, 3.82, 0.14), 0xf3dfb5, { at: [x, 1.2, -1.43] })),
      // A skull, so nobody takes them for fishermen.
      piece(ball(0.62, 1), 0x3a2430, { at: [0, 1.5, -1.36], size: [1, 0.95, 0.2] }),
      ...[-1, 1].map((side) => piece(ball(0.15, 0), 0xf3dfb5, { at: [side * 0.24, 1.55, -1.22], size: [1, 1, 0.4] })),
    );
    this.crew = [-1, 1].map((side) => {
      const cloth = side < 0 ? 0x3d7fb0 : 0xb03d52;
      const nomad = solid(
        piece(cone(0.85, 2.3, 7), side < 0 ? 0xe2c48d : 0xc9a467, { at: [0, 0.8, 0] }),
        piece(ball(0.52, 1), 0xa86f45, { at: [0, 2.15, 0] }),
        // A turban, and a scarf over his mouth.
        piece(ball(0.62, 1), cloth, { at: [0, 2.48, -0.05], size: [1, 0.7, 1] }),
        piece(ball(0.5, 1), cloth, { at: [0, 1.88, 0.14], size: [1.05, 0.55, 1] }),
        piece(box(0.3, 1.2, 0.12), cloth, { at: [side * 0.45, 1.7, -0.5], turn: [0.3, 0, side * 0.3] }),
        ...[-1, 1].flatMap((eye) => [
          piece(ball(0.1, 1), 0xffffff, { at: [eye * 0.19, 2.22, 0.45] }),
          piece(rod(0.17, 0.2, 1.4, 5), 0xa86f45, { at: [eye * 0.72, 2.1, 0.25], turn: [0.35, 0, eye * -0.55] }),
        ]),
      );
      nomad.position.set(side * 1.65, -3.4, 0.9);
      const net = solid(
        piece(new THREE.TorusGeometry(0.75, 0.07, 5, 12), 0xb98a4c),
        ...[-0.4, 0, 0.4].flatMap((at) => [piece(box(1.35, 0.05, 0.05), 0xe9d3a0, { at: [0, at, 0] }), piece(box(0.05, 1.35, 0.05), 0xe9d3a0, { at: [at, 0, 0] })]),
      );
      net.position.set(0, 3.5, 0.3);
      nomad.add(net);
      this.nets.push(net);
      return nomad;
    });
    this.body.add(...this.logs, this.sail, ...this.crew);
  }

  move(time: number, { charging, striking }: Mood): void {
    this.crew.forEach((nomad, i) => {
      nomad.rotation.x = -charging * 0.35 + striking * 0.55;
      nomad.position.y = -3.4 + Math.abs(Math.sin(time * 3 + i * 1.6)) * 0.15;
    });
    this.nets.forEach((net, i) => {
      net.visible = striking < 0.3;
      net.rotation.set(1.2 - charging * 0.7, 0, time * (3 + charging * 9) * (i ? -1 : 1));
    });
    this.body.rotation.set(Math.sin(time * 1.5) * 0.04, Math.sin(time * 0.7) * 0.15, Math.sin(time * 1.2) * 0.05);
  }

  leave(age: number, from: THREE.Vector3): void {
    const apart = smooth(age, 0.1, 1.5);
    this.body.position.y = from.y;
    this.logs.forEach((log, i) => {
      const x = i - 2.5;
      log.position.set(x + x * apart * 1.8, -3.9 - smooth(age, 1.2, 2.2) * 2, Math.sin(i * 2) * apart * 2.5);
      log.rotation.set(0, apart * (hash(i, 9) - 0.5) * 2.4, apart * x * 0.12);
    });
    this.sail.rotation.z = apart * 1.5;
    this.sail.position.y = -apart * 4;
    // They jump up in fright, and fall in.
    this.crew.forEach((nomad, i) => {
      const jump = Math.min(age, 1.7);
      nomad.position.set((i ? 1 : -1) * (1.65 + jump * 1.6), -3.4 + jump * 9 - jump ** 2 * 8.5, 0.9);
      nomad.rotation.z = (i ? -1 : 1) * jump * 2.4;
    });
  }

  override reset(): void {
    super.reset();
    this.logs.forEach((log, i) => {
      log.position.set(i - 2.5, -3.9, 0);
      log.rotation.set(0, 0, 0);
    });
    this.sail.rotation.set(0, 0, 0);
    this.sail.position.set(0, 0, 0);
    this.crew.forEach((nomad, i) => {
      nomad.position.set((i ? 1 : -1) * 1.65, -3.4, 0.9);
      nomad.rotation.set(0, 0, 0);
    });
  }
}

/** What a boss looks like to the course when it comes close itself. */
const CLOSE: Partial<Record<Boss, Flyer['look']>> = { airship: 'balloon', rival: 'rival' };

/** Moves one boss: it arrives, stays in front of him while it fights, and gets what it deserves. */
export class BossView {
  readonly root = new THREE.Group();
  private readonly model: Model;
  /** Which of the saucers it is. */
  private readonly number: number;
  private readonly close: Flyer['look'] | undefined;
  /** True while it flies past him. */
  private passing = false;
  private readonly from = new THREE.Vector3();
  private gone = Infinity;
  private fighting = false;
  /** From 1 to 0 after a hit. */
  private hurt = 0;

  private readonly kind: Boss;

  constructor(kind: Exclude<Boss, 'eagle'>, number = 0) {
    this.kind = kind;
    this.number = number;
    this.close = number === 0 ? CLOSE[kind] : undefined;
    this.model = { dragon: () => new Dragon(), medusa: () => new Medusa(), aliens: () => new Saucer(number), yeti: () => new Yeti(), zeus: () => new Zeus(), poseidon: () => new Poseidon(), nomads: () => new Nomads(),
      airship: () => new Airship(), king: () => new King(), queen: () => new Queen(), witch: () => new Witch(), rival: () => new Rival(number) }[kind]();
    this.root.add(this.model.body, this.model.around);
    this.root.visible = false;
  }

  update(obstacles: readonly Obstacle[], at: number, time: number, dt: number, fighting: boolean): void {
    const { model, from } = this;
    const { body } = model;
    if (fighting && !this.fighting) {
      model.reset();
      body.position.set(...model.enters);
      this.root.visible = true;
    }
    if (!fighting && this.fighting) {
      from.copy(body.position);
      this.gone = 0;
    }
    this.fighting = fighting;
    this.hurt = Math.max(0, this.hurt - dt * 1.6);
    this.root.position.x = Math.sin(this.hurt * 42) * this.hurt * 1.1;
    if (!this.root.visible) return;

    if (!fighting) {
      this.gone += dt;
      model.leave(this.gone, from);
      if (this.gone > model.leaves) this.root.visible = false;
      return;
    }
    const pass = this.close && obstacles.find((obstacle) => {
      const ahead = obstacle.at - at;
      return ahead <= AHEAD && ahead > -12 && obstacle.pushed === undefined && !obstacle.passed && obstacle.flyers.some(({ look }) => look === this.close);
    });
    if (pass) {
      const ahead = pass.at - at;
      const { x, y } = flyerAt(pass.flyers.find(({ look }) => look === this.close)!, ahead);
      const near = 1 - clamp(ahead / AHEAD, 0, 1);
      body.position.set(damp(body.position.x, x, 14, dt), damp(body.position.y, y - model.heart * near, 14, dt), damp(body.position.z, -ahead, 18, dt));
      model.move(time, { charging: 0, striking: 0.3 });
      this.passing = true;
      return;
    }
    // Back over his head, to the front.
    if (this.passing) body.position.set(body.position.x * 0.5, 25, 14);
    this.passing = false;

    // It moves to where its next attack comes from, and is there in time.
    const mine = obstacles.filter((obstacle) => obstacle.boss?.kind === this.kind && obstacle.at > at);
    const next = mine.find((obstacle) => obstacle.at - at > AHEAD) ?? mine[mine.length - 1];
    const last = mine.findLast((obstacle) => obstacle.at - at <= AHEAD);
    const until = next ? next.at - at - AHEAD : Infinity;
    // Just after an attack it stays where that came from.
    const places = (last && last.at - at > AHEAD - 8 ? last : next)?.boss?.from;
    const spot = places?.[this.number] ?? { x: 0, y: 12 };
    model.aim(places ?? [], last && last.at - at > AHEAD - 8 ? 1 : clamp(1 - (until - 4) / 26, 0, 1));
    // A copy that isn't there.
    if (this.kind === 'rival' && this.number > 0) body.scale.setScalar(damp(body.scale.x, places?.[this.number] ? 1 : 0.001, 8, dt));
    body.position.set(
      damp(body.position.x, spot.x, 7, dt),
      damp(body.position.y, spot.y + Math.sin(time * 1.7 + this.number * 2) * model.bob * clamp((until - 6) / 15, 0, 1), 7, dt),
      damp(body.position.z, -AHEAD, 3, dt),
    );
    model.move(time, {
      charging: until > 0 ? clamp(1 - until / 26, 0, 1) : 0,
      striking: last ? clamp(1 - (AHEAD - (last.at - at)) / 20, 0, 1) : 0,
    });
  }

  /** The boss itself, without what is around it. */
  get figure(): THREE.Object3D {
    return this.model.body;
  }

  /** Stands still, for its picture. */
  pose(): void {
    this.model.reset();
    this.model.move(0.4, { charging: 0, striking: 0 });
  }

  /** Where it is. */
  get place(): THREE.Vector3 {
    return this.model.body.position;
  }

  flinch(): void {
    this.hurt = 1;
  }

  hide(): void {
    this.root.visible = false;
    this.fighting = false;
  }
}

const dummy = new THREE.Object3D();
