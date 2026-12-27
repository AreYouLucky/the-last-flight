import * as THREE from 'three';
import { type Flyer, type Obstacle, flyerAt } from '../flight/course.ts';
import { DEEP, NO_FIRE, fall } from './fall.ts';
import { isBeing } from './beings.ts';
import type { Hazards } from './hazards.ts';
import { PUSH_SECONDS } from './obstacles.ts';
import { kingShape } from './villains.ts';
import { whale } from './whale.ts';
import { PALETTE, ball, bendable, box, cone, join, paint, piece, rod, sheet } from './shapes.ts';

const { beak } = PALETTE;
const CROW = 0x343a52;
const BAT = 0x5d3a78;
const BAT_WING = 0x7d52a0;
const MOST = 70;

interface Kind {
  body: THREE.InstancedMesh;
  wings: THREE.InstancedMesh;
  /** Wing beats, in radians per second. */
  pace: number;
}

/** Archers stand this far behind the place their arrows cross his path, so they shoot towards him. */
const ARCHERS_BEHIND = 13;

/** A piranha seen from the side, nose up, with its mouth open. */
export const piranha = () => join(
  piece(ball(0.62, 1), 0x3e7f8c, { size: [0.78, 1.2, 0.5] }),
  piece(ball(0.52, 1), 0xe4472f, { at: [-0.2, -0.04, 0.02], size: [0.62, 1.15, 0.56] }),
  piece(cone(0.36, 0.72, 5), 0x3e7f8c, { at: [0.27, 0.78, 0], turn: [0, 0, -0.42], size: [1, 1, 0.75] }),
  piece(cone(0.32, 0.66, 5), 0xe4472f, { at: [-0.31, 0.7, 0], turn: [0, 0, 0.62], size: [1, 1, 0.75] }),
  ...[0.55, 0.72, 0.88].flatMap((y, i) => [
    piece(cone(0.075, 0.2, 4), 0xffffff, { at: [0.09 + i * 0.075, y, 0.12], turn: [0, 0, Math.PI / 2 - 0.3] }),
    piece(cone(0.075, 0.2, 4), 0xffffff, { at: [-0.13 - i * 0.11, y - 0.03, 0.12], turn: [0, 0, -Math.PI / 2 + 0.4] }),
  ]),
  piece(ball(0.17, 1), 0xfff4dc, { at: [0.22, 0.4, 0.27] }),
  piece(ball(0.09, 1), 0x2b1c12, { at: [0.22, 0.43, 0.41] }),
  piece(cone(0.5, 0.62, 4), 0x2f626d, { at: [0, -0.98, 0], size: [1, 1, 0.22] }),
  piece(cone(0.34, 0.6, 4), 0x2f626d, { at: [0.6, -0.1, 0], turn: [0, 0, -1.9], size: [1, 1, 0.22] }),
);

/** An arrow pointing along x, with its tip at the origin. */
export const arrow = () => join(
  piece(box(2.3, 0.09, 0.09), PALETTE.woodLight, { at: [-1.25, 0, 0] }),
  piece(cone(0.2, 0.5, 4), 0xdfe6ea, { at: [-0.1, 0, 0], turn: [0, 0, -Math.PI / 2] }),
  ...[0, Math.PI / 2].map((turn) => piece(box(0.6, 0.46, 0.04), 0xe4472f, { at: [-2.2, 0, 0], turn: [turn, 0, 0] })),
  piece(box(3.2, 0.03, 0.03), 0xffffff, { at: [-4, 0, 0] }),
);

/** One of the eagle's feathers, as sharp as a dagger. It points along x, with its tip at the origin. */
export const quill = () => join(
  ...[0, Math.PI / 2].map((turn) => piece(ball(0.5, 1), 0x8a5c36, { at: [-1.35, 0, 0], turn: [turn, 0, 0], size: [2, 0.62, 0.12] })),
  ...[0, Math.PI / 2].map((turn) => piece(ball(0.4, 1), 0xfff0cf, { at: [-1.75, 0, 0], turn: [turn, 0, 0], size: [1.5, 0.75, 0.16] })),
  piece(cone(0.17, 0.75, 4), 0xff5a2a, { at: [-0.2, 0, 0], turn: [0, 0, -Math.PI / 2] }),
  piece(box(3, 0.05, 0.05), 0xffffff, { at: [-4, 0, 0] }),
);

/** One of Medusa's snakes, stretched out along x with its mouth at the origin. */
export const snake = () => join(
  ...Array.from({ length: 11 }, (_, i) => piece(ball(0.34 - i * 0.02, 1), i % 2 ? 0x2f8a4a : 0x8fe06a, {
    at: [-0.75 - i * 0.36, Math.sin(i * 0.95) * 0.34, Math.cos(i * 0.95) * 0.12],
  })),
  piece(ball(0.46, 1), 0x3fa85a, { at: [-0.45, 0, 0], size: [1.25, 0.7, 1] }),
  ...[-1, 1].flatMap((side) => [
    piece(ball(0.13, 1), 0xffe45c, { at: [-0.25, 0.26, side * 0.24] }),
    piece(cone(0.06, 0.36, 4), 0xffffff, { at: [0.02, -0.22, side * 0.15], turn: [Math.PI, 0, 0] }),
    piece(box(0.6, 0.05, 0.05), 0xff3a4a, { at: [0.35, 0, side * 0.07], turn: [0, side * -0.3, 0] }),
  ]),
);

/** A yetimite: one of the yeti's young. It enjoys the flight. */
export const yetimite = () => join(
  piece(ball(0.62, 1), 0xf3f8ff, { size: [1, 1.1, 0.9] }),
  piece(ball(0.4, 1), 0x6f9fc6, { at: [0, 0.12, 0.34], size: [1, 0.9, 0.7] }),
  piece(box(0.34, 0.14, 0.12), 0x2a1a24, { at: [0, -0.1, 0.6] }),
  ...[-1, 1].flatMap((side) => [
    piece(ball(0.12, 1), 0xffffff, { at: [side * 0.17, 0.27, 0.56] }),
    piece(ball(0.06, 1), 0x1a1220, { at: [side * 0.17, 0.27, 0.66] }),
    piece(cone(0.11, 0.42, 4), 0x8a7a6a, { at: [side * 0.4, 0.72, 0], turn: [0, 0, side * -0.6] }),
    piece(rod(0.14, 0.18, 0.75, 5), 0xf3f8ff, { at: [side * 0.78, 0.3, 0], turn: [0, 0, side * -0.9] }),
    piece(rod(0.17, 0.17, 0.5, 5), 0xc9d9ea, { at: [side * 0.3, -0.75, 0] }),
  ]),
);

/** A lightning bolt that Zeus throws, facing him, with its point down. */
export const spark = () => join(
  ...([[0.42, 1.15, -0.32, 0.12, 0.3], [-0.38, 0.12, 0.38, 0.12, 0.3], [0.3, 0.12, -0.2, -1.15, 0.24]] as const).flatMap(([ax, ay, bx, by, wide]) => {
    const long = Math.hypot(bx - ax, by - ay) + wide * 0.5;
    const place = { at: [(ax + bx) / 2, (ay + by) / 2, 0], turn: [0, 0, Math.atan2(ax - bx, by - ay)] } as const;
    return [
      piece(box(wide, long, 0.3), 0xffd21f, { at: [...place.at], turn: [...place.turn] }),
      piece(box(wide * 0.5, long * 0.94, 0.4), 0xfffbe0, { at: [...place.at], turn: [...place.turn] }),
    ];
  }),
);

/** A net, spread out in the air and facing him, with stones around its edge. */
const net = () => {
  const ROPE = 0xe9d3a0;
  const across = [-0.66, -0.33, 0, 0.33, 0.66];
  return join(
    piece(new THREE.TorusGeometry(1, 0.075, 5, 16), 0xb98a4c),
    ...across.flatMap((at) => {
      const long = Math.sqrt(1 - at * at) * 2;
      return [
        piece(box(long, 0.055, 0.055), ROPE, { at: [0, at, 0] }),
        piece(box(0.055, long, 0.055), ROPE, { at: [at, 0, 0] }),
      ];
    }),
    ...Array.from({ length: 8 }, (_, i) => piece(ball(0.15, 0), 0x6b6f7c, { at: [Math.cos(i * Math.PI / 4) * 1.05, Math.sin(i * Math.PI / 4) * 1.05, 0] })),
  );
};

/** A goblin with a bow on a watchtower. The origin is where his arrows leave. */
const goblin = () => {
  const skin = 0x7dbb3f;
  const leather = 0x6d4326;
  return join(
    piece(ball(0.42, 1), skin, { at: [0, 0.42, 0] }),
    ...[-1, 1].flatMap((side) => [
      piece(cone(0.17, 0.78, 4), skin, { at: [side * 0.62, 0.52, 0], turn: [0, 0, -side * 1.32], size: [1, 1, 0.5] }),
      piece(ball(0.11, 1), 0xffe45c, { at: [side * 0.17, 0.48, 0.36] }),
      piece(ball(0.055, 1), 0x2b1c12, { at: [side * 0.17, 0.48, 0.46] }),
      piece(rod(0.1, 0.12, 0.6, 5), skin, { at: [side * 0.18, -0.95, 0] }),
      piece(rod(0.09, 0.09, 0.75, 5), skin, { at: [side * 0.42, -0.1, 0.2], turn: [0.9, 0, side * 0.7] }),
    ]),
    piece(cone(0.1, 0.34, 4), 0x5f9630, { at: [0, 0.38, 0.52], turn: [Math.PI / 2, 0, 0] }),
    piece(cone(0.4, 0.75, 6), 0xc23a14, { at: [0.06, 0.98, -0.04], turn: [-0.15, 0, -0.25] }),
    piece(cone(0.48, 1, 6), leather, { at: [0, -0.35, 0] }),
    piece(new THREE.TorusGeometry(0.75, 0.05, 4, 10, Math.PI * 1.1), PALETTE.woodLight, { at: [0, -0.05, 0.62], turn: [0, 0, -Math.PI * 0.55] }),
    // The tower, with legs that reach the ground from any height.
    piece(box(2.4, 0.22, 1.8), PALETTE.woodLight, { at: [0, -1.3, 0] }),
    piece(box(2.4, 0.12, 0.12), PALETTE.wood, { at: [0, -0.75, -0.8] }),
    ...[-1, 1].flatMap((side) => [
      piece(rod(0.14, 0.18, 14, 5), PALETTE.woodDark, { at: [side * 0.95, -8.2, 0] }),
      piece(rod(0.08, 0.08, 1.4, 5), PALETTE.wood, { at: [side * 1.1, -0.8, -0.8] }),
      piece(box(0.12, 3, 0.12), PALETTE.wood, { at: [0, -3.2, 0], turn: [0, 0, side * 0.65] }),
    ]),
  );
};

/** A black goblin bomb with a burning fuse. */
export const bombShape = () => join(
  piece(ball(0.62, 2), 0x2b2836),
  piece(ball(0.2, 1), 0x6f6a86, { at: [-0.22, 0.25, 0.48] }),
  piece(rod(0.2, 0.22, 0.24, 8), 0x8d8799, { at: [0, 0.62, 0] }),
  piece(rod(0.05, 0.05, 0.4, 5), 0xe9d3a0, { at: [0.08, 0.86, 0], turn: [0, 0, -0.4] }),
  ...[-1, 1].map((side) => piece(box(0.62, 0.14, 0.06), 0xffe45c, { at: [0, -0.05, 0.6], turn: [0, 0, side * Math.PI / 4] })),
);

/** One of the witch's shots: a star that spins. */
export const hexShape = () => join(
  piece(ball(0.42, 1), 0xd46bff),
  piece(ball(0.26, 1), 0xffe6ff, { at: [0, 0, 0.26] }),
  ...[0, 1, 2, 3, 4, 5].map((i) => piece(cone(0.17, 0.7, 4), i % 2 ? 0xff9af0 : 0x9b5cff, { at: [Math.cos(i * 1.047) * 0.58, Math.sin(i * 1.047) * 0.58, 0], turn: [0, 0, i * 1.047 - Math.PI / 2] })),
);

/** A steel feather of the rival. It points along x, with its tip at the origin. */
export const bladeShape = () => join(
  ...[0, Math.PI / 2].map((turn) => piece(ball(0.5, 1), turn ? 0x8e9cab : 0xc3ced8, { at: [-1.1, 0, 0], turn: [turn, 0, 0], size: [2, 0.55, 0.1] })),
  piece(cone(0.2, 0.7, 4), 0xff5a3a, { at: [-0.2, 0, 0], turn: [0, 0, -Math.PI / 2] }),
  piece(box(2.6, 0.06, 0.06), 0xffffff, { at: [-3.4, 0, 0] }),
);

const eyes = (x: number, y: number, z: number, r: number, color: number) =>
  [-1, 1].map((side) => piece(ball(r, 1), color, { at: [side * x, y, z] }));

export const birdBody = () => join(
  piece(ball(0.42, 1), CROW, { size: [0.85, 0.8, 1.5] }),
  piece(ball(0.29, 1), CROW, { at: [0, 0.2, 0.62] }),
  piece(cone(0.12, 0.42, 5), beak, { at: [0, 0.16, 1.02], turn: [Math.PI / 2, 0, 0] }),
  piece(cone(0.3, 0.7, 4), CROW, { at: [0, 0, -0.8], turn: [Math.PI / 2, 0, 0], size: [1, 1, 0.3] }),
  ...eyes(0.15, 0.3, 0.82, 0.075, 0xfff4dc),
);

export const batBody = () => join(
  piece(ball(0.34, 1), BAT, { size: [0.9, 1.05, 0.9] }),
  ...[-1, 1].map((side) => piece(cone(0.12, 0.36, 4), BAT_WING, { at: [side * 0.17, 0.42, 0], turn: [0, 0, side * -0.25] })),
  ...eyes(0.13, 0.08, 0.27, 0.08, 0xffd84d),
);

/** Its right wing. */
export const batWings = () => join(
  piece(sheet([[0.15, 0, 0.25], [0.7, 0.1, 0.42], [1.25, 0, 0.05], [0.98, 0, -0.12], [0.85, 0, -0.42], [0.6, 0, -0.15], [0.42, 0, -0.4], [0.15, 0, -0.2]]), BAT_WING),
);

const SHOTS = {
  feather: quill,
  whale,
  king: kingShape,
  fireball: () => join(piece(ball(0.6, 1), 0xffb52a), piece(ball(0.4, 1), 0xfff0a0, { at: [0, 0, 0.35] })),
  snake,
  laser: () => join(
    piece(rod(0.2, 0.2, 3.4, 6), 0x8dff5a, { at: [-1.7, 0, 0], turn: [0, 0, Math.PI / 2] }),
    piece(rod(0.1, 0.1, 3.6, 6), 0xf0ffe0, { at: [-1.7, 0, 0.14], turn: [0, 0, Math.PI / 2] }),
    piece(ball(0.3, 1), 0xd8ff9a),
  ),
  yetimite,
  spark,
  net,
  bomb: bombShape,
  hex: hexShape,
  blade: bladeShape,
};
type Shot = keyof typeof SHOTS;
const SHINING: Shot[] = ['fireball', 'laser', 'spark', 'hex'];
export const isShot = (look: Flyer['look']): look is Shot => look in SHOTS;
/** The shape of something a boss throws, for sending it back. */
export const shotShape = (look: Shot): THREE.BufferGeometry => SHOTS[look]();

/** Draws everything that moves by itself: animals, burning logs, goblins and their arrows. */
export class Flyers {
  readonly group = new THREE.Group();
  private readonly kinds: Record<'bird' | 'bat', Kind>;
  private readonly fish: THREE.InstancedMesh;
  private readonly arrows: THREE.InstancedMesh;
  private readonly goblins: THREE.InstancedMesh;
  private readonly logs: THREE.InstancedMesh;
  /** What bosses throw. Each kind is made when it first turns up. */
  private readonly shots: Partial<Record<Shot, THREE.InstancedMesh>> = {};
  private readonly bright = bendable(new THREE.MeshBasicMaterial({ vertexColors: true }));

  private make(shape: THREE.BufferGeometry, count: number, material: THREE.Material = paint): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(shape, material, count);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    this.group.add(mesh);
    return mesh;
  }

  private shot(look: Shot): THREE.InstancedMesh {
    return (this.shots[look] ??= this.make(SHOTS[look](), look === 'whale' || look === 'king' ? 16 : MOST, SHINING.includes(look) ? this.bright : paint));
  }

  constructor() {
    const make = this.make.bind(this);
    this.fish = make(piranha(), MOST);
    this.arrows = make(arrow(), MOST);
    this.goblins = make(goblin(), 24);

    this.logs = make(join(
      piece(rod(0.42, 0.42, 2, 8), 0x3a2216, { turn: [0, 0, Math.PI / 2] }),
      ...[-1, 1].map((side) => piece(rod(0.36, 0.36, 0.06, 8), 0xff8a2a, { at: [side, 0, 0], turn: [0, 0, Math.PI / 2] })),
      ...[-0.5, 0.05, 0.55].map((x) => piece(rod(0.435, 0.435, 0.1, 8), 0xff6a1f, { at: [x, 0, 0], turn: [0, 0, Math.PI / 2] })),
    ), MOST);
    this.kinds = {
      bird: {
        pace: 9,
        body: make(birdBody(), MOST),
        wings: make(join(
          piece(sheet([[0.2, 0, 0.4], [1, 0.05, 0.45], [1.75, 0, -0.1], [1.25, 0, -0.2], [1.1, 0, -0.45], [0.75, 0, -0.35], [0.2, 0, -0.5]]), 0x66749c),
        ), MOST * 2),
      },
      bat: {
        pace: 19,
        body: make(batBody(), MOST),
        wings: make(batWings(), MOST * 2),
      },
    };
  }

  update(obstacles: readonly Obstacle[], at: number, time: number, hazards: Hazards): void {
    const others = () => [this.logs, this.fish, this.arrows, this.goblins, ...Object.values(this.shots)];
    for (const mesh of others()) mesh.count = 0;
    /** How far the stunned ones have fallen. */
    let fallen = 0;
    const place = (mesh: THREE.InstancedMesh) => {
      if (mesh.count >= mesh.instanceMatrix.count) return;
      root.position.y -= fallen;
      root.updateMatrix();
      mesh.setMatrixAt(mesh.count++, root.matrix);
    };
    for (const { body, wings } of Object.values(this.kinds)) body.count = wings.count = 0;

    for (const obstacle of obstacles) {
      const { path, pushed = 0 } = obstacle;
      // Other worlds have their own: see beings.ts.
      if (pushed > PUSH_SECONDS || (obstacle.realm && !obstacle.boss)) continue;
      fallen = fall(obstacle.stunned);
      if (fallen > DEEP) continue;
      const fires = fallen > 0 ? NO_FIRE : hazards;
      const ahead = obstacle.at - at;
      const flung = 1 + 9 * (pushed / PUSH_SECONDS) ** 1.5;
      obstacle.goblins.forEach(({ x, y }, i) => {
        // They hop with joy on their towers.
        root.position.set(x, y, -ahead - ARCHERS_BEHIND);
        root.rotation.set(0, -Math.sign(x) * 0.5, Math.sin(time * 5 + i * 2) * 0.04);
        root.scale.setScalar(1.9);
        place(this.goblins);
        root.scale.setScalar(1);
      });
      obstacle.flyers.forEach((flyer, i) => {
        const now = flyerAt(flyer, ahead);
        if (flyer.look === 'piranha') {
          if (Math.abs(ahead) >= (flyer.starts ?? 0)) return;
          // Nose up on the way up, and over at the top.
          const over = 1 - ahead / (flyer.starts ?? 1);
          const side = i % 2 ? 1 : -1;
          root.position.set(path.x + (now.x - path.x) * flung, path.y + (now.y - path.y) * flung, -ahead);
          root.rotation.set(0, side < 0 ? Math.PI : 0, over ** 3 * 0.9 + Math.sin(time * 24 + i) * 0.12);
          root.scale.setScalar(1.15);
          place(this.fish);
          root.scale.setScalar(1);
          return;
        }
        if (flyer.look === 'king') {
          if (ahead > (flyer.starts ?? 0) || ahead < -14) return;
          const over = 1 - ahead / (flyer.starts ?? 1);
          root.position.set(path.x + (now.x - path.x) * flung, path.y + (now.y - path.y) * flung, -ahead);
          root.rotation.set(Math.max(0, over - 0.8) * 1.4, Math.sin(time * 3 + i) * 0.2, Math.sin(time * 15) * 0.06);
          root.scale.setScalar(1.02);
          place(this.shot('king'));
          root.scale.setScalar(1);
          return;
        }
        // The eagle is drawn in eagle.ts, and the others in villains.ts.
        if (flyer.look === 'eagle' || flyer.look === 'balloon' || flyer.look === 'rival' || isBeing(flyer.look)) return;
        if (flyer.look === 'feather') {
          const starts = flyer.starts ?? 1;
          if (ahead > starts || obstacle.passed) return;
          const next = flyerAt(flyer, ahead - 1);
          root.position.set(path.x + (now.x - path.x) * flung, path.y + (now.y - path.y) * flung, -ahead);
          root.quaternion.setFromUnitVectors(FORWARD, direction.set(next.x - now.x, next.y - now.y, 1).normalize());
          root.scale.setScalar(1.35);
          place(this.shot('feather'));
          root.scale.setScalar(1);
          return;
        }
        if (flyer.look === 'whale') {
          if (ahead > (flyer.starts ?? 1)) return; // It is still under water.
          const next = flyerAt(flyer, ahead - 1);
          root.position.set(path.x + (now.x - path.x) * flung, path.y + (now.y - path.y) * flung, -ahead);
          // Its nose follows its way, and it turns over as it goes past.
          root.rotation.set(Math.max(0, 6 - ahead) * 0.05, Math.sin(time * 2 + i) * 0.25, Math.atan2(now.x - next.x, Math.max(0.05, next.y - now.y)) * 0.6);
          root.scale.setScalar(1.05);
          place(this.shot('whale'));
          root.scale.setScalar(1);
          return;
        }
        if (isShot(flyer.look)) {
          const starts = flyer.starts ?? 1;
          if (ahead > starts || obstacle.passed) return;
          const next = flyerAt(flyer, ahead - 1);
          root.position.set(path.x + (now.x - path.x) * flung, path.y + (now.y - path.y) * flung, -ahead);
          // A snake holds its head up, so its body can be seen.
          direction.set(next.x - now.x, next.y - now.y + (flyer.look === 'snake' ? 0.8 : 0), 1).normalize();
          root.quaternion.setFromUnitVectors(FORWARD, direction);
          // They grow as they leave the boss.
          root.scale.setScalar(Math.min(1, 0.35 + (starts - ahead) / 12));
          if (flyer.look === 'snake') root.quaternion.multiply(twist.setFromAxisAngle(FORWARD, time * 7 + i));
          if (flyer.look === 'yetimite') root.rotation.set(time * 7 + i, time * 3, i);
          if (flyer.look === 'spark') root.rotation.set(0, 0, Math.sin(time * 16 + i * 2) * 0.35);
          if (flyer.look === 'hex') root.rotation.set(0, 0, time * 9 + i);
          if (flyer.look === 'bomb') {
            root.rotation.set(Math.sin(time * 5 + i) * 0.4, 0, Math.sin(time * 6 + i * 2) * 0.5);
            fires.flame(root.position.x + 0.1, root.position.y + 0.95, root.position.z, 0.7, time + i);
          }
          if (flyer.look === 'net') root.rotation.set(Math.sin(time * 5 + i) * 0.25, 0, time * 3 + i);
          if (flyer.look === 'fireball') {
            root.rotation.set(0, 0, 0);
            const { x, y, z } = root.position;
            // The flames trail behind it.
            for (let k = 0; k < 2; k++) fires.flame(x - direction.x * k * 0.7, y + 0.1 - direction.y * k * 0.7, z - 0.2 - k * 0.8, 1.7 - k * 0.4, time + i + k);
          }
          place(this.shot(flyer.look));
          root.scale.setScalar(1);
          return;
        }
        if (flyer.look === 'arrow') {
          const depth = (metres: number) => -metres - ARCHERS_BEHIND * Math.min(1, metres / (flyer.starts ?? 1));
          const next = flyerAt(flyer, Math.min(ahead, flyer.starts ?? 0) - 1);
          const here = flyerAt(flyer, Math.min(ahead, flyer.starts ?? 0));
          direction.set(next.x - here.x, next.y - here.y, 1 + ARCHERS_BEHIND / (flyer.starts ?? 1)).normalize();
          root.position.set(path.x + (now.x - path.x) * flung, path.y + (now.y - path.y) * flung, depth(ahead));
          root.quaternion.setFromUnitVectors(FORWARD, direction);
          root.scale.setScalar(1.5);
          place(this.arrows);
          root.scale.setScalar(1);
          // Burning tips, so they can be seen coming.
          const { x, y, z } = root.position;
          fires.flame(x, y - 0.35, z + 0.1, 1.25, time + i);
          fires.flame(x - direction.x * 0.6, y - direction.y * 0.6 - 0.2, z - direction.z * 0.6, 0.9, time + i + 2);
          return;
        }
        if (flyer.look === 'blaze') {
          if (this.logs.count >= MOST) return;
          const way = -Math.sign(flyer.dash ?? 1);
          root.position.set(path.x + (now.x - path.x) * flung, path.y + (now.y - path.y) * flung, -ahead);
          root.rotation.set(time * 7 + i, 0, Math.sin(time * 5 + i) * 0.25);
          place(this.logs);
          // The flames trail behind it.
          const { x, y, z } = root.position;
          for (let k = 0; k < 5; k++) fires.flame(x - way * (k * 0.55 - 0.9), y + 0.15, z + 0.1, 1.5 - k * 0.12, time + i + k * 1.7, way * (0.5 + k * 0.16));
          return;
        }
        const { body, wings, pace } = this.kinds[flyer.look];
        // The queen's bats start with her.
        if (body.count >= MOST || (flyer.starts && (ahead > flyer.starts || obstacle.passed))) return;
        const next = flyerAt(flyer, ahead - 0.5);
        const beat = Math.sin(time * pace + i * 1.7);
        // The body rises on each stroke, and leans into its turns.
        root.position.set(path.x + (now.x - path.x) * flung, path.y + (now.y - path.y) * flung - beat * 0.08 - fallen, -ahead);
        root.rotation.set(0, (next.x - now.x) * 1.6, (now.x - next.x) * 1.8 + pushed * 12);
        root.updateMatrix();
        body.setMatrixAt(body.count++, root.matrix);
        for (const side of [1, -1]) {
          // Tipped back, so the wings show from where he is.
          wing.rotation.set(0.55, 0, side * (beat * 0.75 + 0.15));
          wing.scale.x = side;
          wing.updateMatrix();
          wings.setMatrixAt(wings.count++, matrix.multiplyMatrices(root.matrix, wing.matrix));
        }
      });
    }
    for (const mesh of others()) mesh.instanceMatrix.needsUpdate = true;
    for (const { body, wings } of Object.values(this.kinds)) {
      body.instanceMatrix.needsUpdate = true;
      wings.instanceMatrix.needsUpdate = true;
    }
  }
}


const FORWARD = new THREE.Vector3(1, 0, 0);
const direction = new THREE.Vector3();
const twist = new THREE.Quaternion();
const root = new THREE.Object3D();
const wing = new THREE.Object3D();
const matrix = new THREE.Matrix4();
