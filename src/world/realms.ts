import * as THREE from 'three';
import { REALMS, type Realm } from '../flight/portals.ts';
import { saucer, worker } from './beings.ts';
import { Falling } from './falling.ts';
import { PALETTE, ball, bend, bendable, box, cone, gear, hash, join, paint, piece, rod } from './shapes.ts';

/** The air and the light of another world. */
export interface Air {
  haze: THREE.Color;
  low: THREE.Color;
  top: THREE.Color;
  near: number;
  far: number;
  /** How bright the sun and the daylight are, compared with a clear day, and what colour. */
  sun: number;
  day: number;
  light: THREE.Color;
  ground: THREE.Color;
}
const air = (haze: number, low: number, top: number, [near, far]: [number, number], sun: number, day: number, light: number, ground: number): Air => ({
  haze: new THREE.Color(haze), low: new THREE.Color(low), top: new THREE.Color(top), near, far, sun, day, light: new THREE.Color(light), ground: new THREE.Color(ground),
});
export const AIRS: Record<Realm, Air> = {
  underworld: air(0x5e1512, 0x7c1c12, 0x1a0508, [30, 185], 0.5, 1.15, 0xffc0a0, 0xff5a2a),
  olympus: air(0xb9dcf7, 0x8cc4f2, 0x2f7fd6, [70, 290], 1, 1.1, 0xfff8ea, 0xd9dcf0),
  space: air(0x1d1140, 0x2c1658, 0x070414, [90, 330], 0.85, 1.05, 0xd2c8ff, 0x7a4fc0),
  machine: air(0x4a2c1c, 0x4a2c1c, 0x24150f, [28, 175], 0.6, 1.2, 0xffe0b8, 0xb06a3a),
};

type Piece = THREE.BufferGeometry;
/** One stretch of a world. It repeats itself. `solid` is lit by the light, `bright` shines by itself. */
interface Tile {
  length: number;
  solid: Piece[];
  bright: Piece[];
}

/** `many(12, (i, r) => …)`: `r(1)`, `r(2)` and so on are repeatable numbers from 0 to 1. */
const many = (count: number, seed: number, make: (i: number, r: (n: number) => number) => Piece | Piece[]): Piece[] => (
  Array.from({ length: count }, (_, i) => make(i, (n) => hash(i * 13 + n, seed))).flat()
);
const sideOf = (i: number) => (i % 2 ? 1 : -1);

/** A river of lava between black rocks, under a roof of teeth. */
function underworld(): Tile {
  const length = 90;
  const ROCK = [0x3a1a20, 0x4a2226, 0x2c141b];
  const along = (share: number) => -share * length;
  const bigSkull = (x: number, z: number, size: number): Piece[] => {
    const part = (shape: Piece, color: number, at: [number, number, number], stretch: [number, number, number] = [1, 1, 1]) => (
      piece(shape, color, { at: [x + at[0] * size, 6 + at[1] * size, z + at[2] * size], size: [stretch[0] * size, stretch[1] * size, stretch[2] * size] })
    );
    return [part(ball(1, 2), 0xc9b89a, [0, 0.2, 0], [1, 0.95, 1]), part(box(1.1, 0.6, 0.9), 0xb5a284, [0, -0.8, 0.25]), part(cone(0.16, 0.3, 3), 0x1a0a0e, [0, -0.2, 0.98]),
      ...[-0.36, -0.12, 0.12, 0.36].map((at) => part(box(0.05, 0.5, 0.05), 0x1a0a0e, [at, -0.82, 0.71])),
      ...[-1, 1].map((side) => part(ball(0.33, 1), 0x1a0a0e, [side * 0.38, 0.12, 0.76], [1, 1, 0.6]))];
  };
  return {
    length,
    solid: [
      ...many(54, 1, (i, r) => {
        const tall = 6 + r(1) * 15;
        const x = sideOf(i) * (14.5 + r(2) * 17);
        return piece(cone(3.2 + r(3) * 3, tall, 6), ROCK[i % 3], { at: [x, tall / 2 - 2, along(r(4))], turn: [(r(5) - 0.5) * 0.3, r(6) * 6, (r(7) - 0.5) * 0.3] });
      }),
      // The roof.
      ...many(46, 2, (i, r) => {
        const tall = 5 + r(1) * 8;
        return piece(cone(1.4 + r(3) * 2.4, tall, 6), ROCK[i % 3], { at: [(r(2) * 2 - 1) * 30, 25.5 - tall / 2 + r(5) * 3, along(r(4))], turn: [Math.PI, r(6) * 6, 0] });
      }),
      ...many(14, 3, (i, r) => piece(ball(1.2 + r(1) * 1.8, 1), ROCK[i % 3], { at: [(r(2) * 2 - 1) * 11, -1, along(r(4))], size: [1.3, 0.35, 1] })),
      ...bigSkull(-19, along(0.28), 4.6), ...bigSkull(20, along(0.78), 5.4),
      // Ribs of something that was even bigger.
      ...many(5, 4, (i) => [-1, 1].map((side) => piece(new THREE.TorusGeometry(7, 0.42, 5, 9, Math.PI * 0.52), 0xc9b89a, {
        at: [side * 13.5, 1.5, along(0.42 + i * 0.035)], turn: [0, 0, side > 0 ? 0.1 : Math.PI * 0.45],
      }))),
    ],
    bright: [
      ...many(26, 5, (i, r) => piece(ball(1.6 + r(1) * 2.6, 1), i % 2 ? 0xffb02e : 0xff8a1f, { at: [(r(2) * 2 - 1) * 13, -1.35, along(r(4))], size: [1.6, 0.1, 1] })),
      // Lava falls down the walls.
      ...many(8, 6, (i, r) => {
        const x = sideOf(i) * (17 + r(1) * 6);
        const z = along((i + r(2)) / 8);
        return [piece(box(1.3 + r(3), 19, 0.5), 0xff6a1c, { at: [x, 8, z] }), piece(box(0.5, 19, 0.6), 0xffc23a, { at: [x + 0.2, 8, z + 0.05] }), piece(ball(1.9, 1), 0xffc23a, { at: [x, -0.8, z + 0.6], size: [1.2, 0.5, 1] })];
      }),
      ...[[-19, 0.28, 4.6], [20, 0.78, 5.4]].flatMap(([x, share, size]) => [-1, 1].map((side) => piece(ball(0.13 * size, 1), 0xff7a1f, { at: [x + side * 0.38 * size, 6 + 0.12 * size, along(share) + 0.93 * size] }))),
    ],
  };
}

/** Marble temples on a sea of clouds. */
function olympus(): Tile {
  const length = 110;
  const along = (share: number) => -share * length;
  const [WHITE, SHADE, GOLD] = [0xfffaf0, 0xe6dccb, 0xf2b632];
  const temple = (x: number, y: number, z: number, size: number): Piece[] => {
    const part = (shape: Piece, color: number, at: [number, number, number], turn: [number, number, number] = [0, 0, 0]) => (
      piece(shape, color, { at: [x + at[0] * size, y + at[1] * size, z + at[2] * size], size, turn })
    );
    return [
      part(box(9, 0.5, 6), SHADE, [0, 0, 0]), part(box(8, 0.5, 5.2), WHITE, [0, 0.45, 0]),
      ...[-3.4, -1.7, 0, 1.7, 3.4].flatMap((at) => [-2, 2].flatMap((deep) => [
        part(rod(0.34, 0.4, 4.6, 9), WHITE, [at, 3, deep]), part(box(1, 0.25, 1), GOLD, [at, 5.35, deep]),
      ])),
      part(box(8.6, 0.6, 5.6), WHITE, [0, 5.75, 0]),
      part(rod(0.02, 5, 1.9, 4), SHADE, [0, 6.95, 0], [0, Math.PI / 4, 0]),
      part(ball(0.5, 1), GOLD, [0, 8.1, 0]),
      ...[-3.4, -1.2, 1.4, 3.6].map((at, i) => part(ball(2 + (i % 2) * 0.8, 1), 0xffffff, [at, -1.4, (i % 2) * 1.5])),
    ];
  };
  return {
    length,
    solid: [
      ...temple(-24, 5, along(0.16), 1.25), ...temple(26, 3, along(0.55), 1.5), ...temple(-42, 14, along(0.75), 1.7),
      // Columns along the way, some of them broken.
      ...many(12, 7, (i, r) => {
        const tall = i % 3 === 0 ? 5 + r(1) * 4 : 15;
        const [x, z] = [sideOf(i) * 14.5, along((Math.floor(i / 2) + 0.5) / 6)];
        return [
          piece(rod(0.85, 0.95, tall, 10), WHITE, { at: [x, tall / 2 - 3, z] }),
          piece(rod(1.25, 1.25, 0.6, 10), SHADE, { at: [x, -2.4, z] }),
          ...(i % 3 === 0 ? [] : [piece(box(2.6, 0.7, 2.6), GOLD, { at: [x, tall - 2.8, z] }), piece(ball(1, 1), 0xffc94a, { at: [x, tall - 1.5, z] })]),
        ];
      }),
    ],
    bright: [
      ...many(70, 8, (i, r) => {
        const x = (r(1) * 2 - 1) * 62;
        return piece(ball(4 + r(2) * 5, 1), [0xffffff, 0xffeedd, 0xf2f1ff, 0xffe3cf][i % 4], { at: [x, -5.2 - r(3) * 2 + Math.abs(x) * 0.03, along(r(4))], size: [1.6, 0.55, 1.2] });
      }),
      ...many(12, 9, (i, r) => piece(ball(3 + r(2) * 3, 1), i % 2 ? 0xffffff : 0xffeedd, { at: [sideOf(i) * (30 + r(1) * 40), 12 + r(3) * 26, along(r(4))], size: [1.8, 0.55, 1] })),
    ],
  };
}

/** Nothing below him but stars. Rocks drift by. */
function space(): Tile {
  const length = 120;
  const ROCKS = [0x7d7196, 0x64587e, 0x93809c];
  return {
    length,
    solid: many(64, 10, (i, r) => {
      const angle = r(1) * Math.PI * 2;
      const far = 19 + r(2) ** 2 * 45;
      return piece(ball(0.5 + r(3) ** 3 * 4.5, 1), ROCKS[i % 3], {
        at: [Math.cos(angle) * far, 8 + Math.sin(angle) * far, -r(4) * length], turn: [r(5) * 6, r(6) * 6, 0], size: [1, 0.75 + r(7) * 0.4, 0.9],
      });
    }),
    bright: many(26, 11, (i, r) => {
      const angle = r(1) * Math.PI * 2;
      const far = 15 + r(2) * 40;
      return piece(ball(0.12 + r(3) * 0.2, 0), [0x9dfcff, 0xffb8f2, 0xfff2a8][i % 3], { at: [Math.cos(angle) * far, 8 + Math.sin(angle) * far, -r(4) * length] });
    }),
  };
}

/** The inside of a machine, with pipes, lamps and people at work. */
function machine(): Tile {
  const length = 64;
  const { brass } = PALETTE;
  const [IRON, DARKER, COPPER] = [0x5b4638, 0x47362c, 0xb8673a];
  const along = (share: number) => -share * length;
  const middle = -length / 2;
  const workerAt = (x: number, y: number, z: number, turn: number) => {
    const shape = worker(false);
    shape.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0)), new THREE.Vector3(1.5, 1.5, 1.5)));
    return shape;
  };
  return {
    length,
    solid: [
      piece(box(38, 0.6, length), DARKER, { at: [0, -1.6, middle] }), piece(box(38, 0.6, length), DARKER, { at: [0, 24.4, middle] }),
      ...many(32, 12, (i, r) => piece(box(0.6, 25, length / 16 + 0.05), [IRON, 0x654d3d, 0x523f33][Math.floor(r(1) * 3)], { at: [sideOf(i) * 18.5, 11.5, along((Math.floor(i / 2) + 0.5) / 16)] })),
      // Frames all around, which show how fast he is.
      ...[0.12, 0.37, 0.62, 0.87].flatMap((share) => [
        ...[-1, 1].map((side) => piece(box(1.5, 25, 1.2), COPPER, { at: [side * 17.6, 11.5, along(share)] })),
        piece(box(36, 1.5, 1.2), COPPER, { at: [0, 23.4, along(share)] }),
        ...[-1, 1].map((side) => piece(box(1.3, 7, 1), brass, { at: [side * 15, 21, along(share)], turn: [0, 0, side * -0.8] })),
        ...[2, 7, 12, 17].flatMap((y) => [-1, 1].map((side) => piece(ball(0.28, 0), 0xffe09a, { at: [side * 17.4, y, along(share) + 0.65] }))),
      ]),
      ...([[-16.6, 3.5, 0.55, brass], [-16.6, 5, 0.35, COPPER], [16.6, 18.5, 0.6, COPPER], [16.6, 4, 0.45, brass], [-12, 22.6, 0.5, brass], [7, 22.8, 0.4, COPPER]] as const).map(([x, y, r, color]) => (
        piece(rod(r, r, length, 8), color, { at: [x, y, middle], turn: [Math.PI / 2, 0, 0] })
      )),
      // The belt on the floor, and what it carries.
      piece(box(9, 0.4, length), 0x2c2422, { at: [0, -1, middle] }),
      ...[-1, 1].map((side) => piece(box(0.6, 0.9, length), brass, { at: [side * 4.8, -0.9, middle] })),
      ...many(6, 13, (i) => (i % 2
        ? gear(1.1, brass, 9).applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0.8, -0.5, along((i + 0.5) / 6)))
        : piece(box(1.8, 1.3, 1.8), 0xa06a3c, { at: [-0.7, -0.2, along((i + 0.5) / 6)], turn: [0, i, 0] }))),
      ...[-1, 1].map((side) => piece(box(3.4, 0.3, length), IRON, { at: [side * 16, 7.2, middle] })),
      ...many(18, 14, (i) => piece(rod(0.07, 0.07, 1.5, 4), brass, { at: [sideOf(i) * 14.4, 8, along((Math.floor(i / 2) + 0.5) / 9)] })),
      ...[-1, 1].map((side) => piece(box(0.12, 0.12, length), brass, { at: [side * 14.4, 8.75, middle] })),
      workerAt(-15.9, 9.6, along(0.22), 0.8), workerAt(16, 9.6, along(0.5), -0.9), workerAt(-15.8, 9.6, along(0.74), 1.2), workerAt(8.6, 0.9, along(0.32), -0.6), workerAt(-9, 0.9, along(0.6), 0.7),
    ],
    bright: [
      ...[0.12, 0.37, 0.62, 0.87].flatMap((share) => [-9, 0, 9].map((x) => piece(ball(0.55, 1), 0xffd98a, { at: [x, 22.3, along(share)] }))),
      // The fires that drive it all.
      ...many(8, 15, (i) => {
        const [x, z] = [sideOf(i) * 18.1, along((Math.floor(i / 2) + 0.1) / 4 + 0.13)];
        return [piece(box(0.3, 3.4, 4.6), 0xff7a22, { at: [x, 13.5, z] }), ...[-1.2, 0, 1.2].map((at) => piece(box(0.5, 3.6, 0.22), 0x2c1a14, { at: [x - sideOf(i) * 0.05, 13.5, z + at] }))];
      }),
      ...many(16, 16, (i) => piece(box(1.5, 0.1, 0.5), 0xffc629, { at: [sideOf(i) * 1.6, -0.76, along((Math.floor(i / 2) + 0.5) / 8)], turn: [0, sideOf(i) * 0.7, 0] })),
    ],
  };
}

const TILES: Record<Realm, () => Tile> = { underworld, olympus, space, machine };
/** This much of each world is behind the camera. */
const BACK = 24;
const FRONT = 330;

/** How much the far end of each world bends down. */
const BENDS: Record<Realm, number> = { underworld: -0.0002, olympus: -0.0003, space: 0, machine: 0 };

/** The other worlds, one of which is around him while he is behind a portal. */
export class RealmScenery {
  readonly group = new THREE.Group();
  private readonly worlds: Record<Realm, { root: THREE.Group; tiles: THREE.Group[]; length: number }>;
  /** What is far away stays where it is. */
  private readonly distant: Record<Realm, THREE.Group>;
  private readonly gears: THREE.InstancedMesh;
  private readonly ship: THREE.Mesh;
  private readonly embers = new Falling(new THREE.OctahedronGeometry(0.075, 0), 0xffa040, 0.95, 160);
  private readonly dust = new Falling(new THREE.OctahedronGeometry(0.05, 0), 0xffd76a, 0.9, 110);

  constructor() {
    const shine = bendable(new THREE.MeshBasicMaterial({ vertexColors: true }));
    const steady = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    this.worlds = Object.fromEntries(REALMS.map((realm) => {
      const { length, solid, bright } = TILES[realm]();
      const shapes = [[join(...solid), paint], [join(...bright), shine]] as const;
      const root = new THREE.Group();
      const tiles = Array.from({ length: Math.ceil((FRONT + BACK) / length) + 1 }, () => {
        const tile = new THREE.Group();
        for (const [shape, material] of shapes) {
          const mesh = new THREE.Mesh(shape, material);
          mesh.frustumCulled = false;
          tile.add(mesh);
        }
        root.add(tile);
        return tile;
      });
      root.visible = false;
      this.group.add(root);
      return [realm, { root, tiles, length }] as const;
    })) as RealmScenery['worlds'];

    const far = (...pieces: Piece[]) => {
      const mesh = new THREE.Mesh(join(...pieces), steady);
      mesh.frustumCulled = false;
      return mesh;
    };
    this.distant = Object.fromEntries(REALMS.map((realm) => [realm, new THREE.Group()] as const)) as RealmScenery['distant'];
    // The lava reaches the horizon.
    const lava = new THREE.Mesh(new THREE.PlaneGeometry(90, 420).rotateX(-Math.PI / 2).translate(0, -1.5, -180), bendable(new THREE.MeshBasicMaterial({ color: 0xf2521a })));
    lava.frustumCulled = false;
    this.distant.underworld.add(lava);
    // A sun with rays, right where he is heading.
    this.distant.olympus.add(far(
      piece(new THREE.CircleGeometry(30, 40), 0xfff8dc, { at: [0, 52, -395] }),
      piece(new THREE.RingGeometry(34, 37, 48), 0xffe9a8, { at: [0, 52, -395] }),
      ...Array.from({ length: 16 }, (_, i) => piece(cone(3.2, i % 2 ? 46 : 28, 3), 0xffedb8, {
        at: [Math.sin(i * Math.PI / 8) * (i % 2 ? 66 : 56), 52 + Math.cos(i * Math.PI / 8) * (i % 2 ? 66 : 56), -396], turn: [0, 0, -i * Math.PI / 8], size: [1, 1, 0.05],
      })),
    ));
    const stars = new THREE.BufferGeometry();
    const spots = Array.from({ length: 1100 }, (_, i) => new THREE.Vector3().setFromSphericalCoords(390, Math.acos(hash(i, 21) * 2 - 1), hash(i, 22) * Math.PI * 2));
    stars.setFromPoints(spots);
    stars.setAttribute('color', new THREE.Float32BufferAttribute(spots.flatMap((_, i) => {
      const { r, g, b } = new THREE.Color([0xffffff, 0xbfd4ff, 0xffd6f4, 0xfff0c0][i % 4]).multiplyScalar(0.45 + hash(i, 23) * 0.55);
      return [r, g, b];
    }), 3));
    const sky = new THREE.Points(stars, new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true, fog: false }));
    sky.frustumCulled = false;
    const planet = (x: number, y: number, z: number, r: number, colors: number[]) => colors.map((color, i) => (
      // Bands, one above the other.
      piece(new THREE.SphereGeometry(r, 28, 4, 0, Math.PI * 2, (i / colors.length) * Math.PI, Math.PI / colors.length), color, { at: [x, y, z], turn: [0.25, 0, 0.3] })
    ));
    this.distant.space.add(sky, far(
      ...planet(-120, 88, -330, 44, [0xffc98a, 0xf09a68, 0xffd9a0, 0xd97a5c, 0xf6b27a, 0xc9654f]),
      piece(new THREE.RingGeometry(56, 82, 60, 1), 0xe8c9ff, { at: [-120, 88, -330], turn: [-1.2, 0.35, 0] }),
      piece(new THREE.RingGeometry(66, 69, 60, 1), 0x8a5fc0, { at: [-120, 88.4, -329], turn: [-1.2, 0.35, 0] }),
      ...planet(150, 20, -350, 24, [0x8fe8ff, 0x5cc4f0, 0x7fdcf8, 0x4aa8dc]),
      ...planet(70, 128, -340, 11, [0xe8e2f4, 0xcfc6e2, 0xe0d8f0]),
    ));
    // The mother ship watches from afar.
    this.ship = new THREE.Mesh(saucer(), steady);
    this.ship.scale.setScalar(17);
    this.ship.frustumCulled = false;
    this.distant.space.add(this.ship);
    for (const group of Object.values(this.distant)) {
      group.visible = false;
      this.group.add(group);
    }

    this.gears = new THREE.InstancedMesh(gear(1, PALETTE.brass, 12), paint, 26);
    this.gears.frustumCulled = false;
    this.worlds.machine.root.add(this.gears);
    this.group.add(this.embers.mesh, this.dust.mesh);
    this.group.visible = false;
  }

  /** Shows a world as it is `at` metres from the cliff, or nothing. */
  update(realm: Realm | null, at: number, time: number, dt: number, speed: number, camera: THREE.Vector3): void {
    this.group.visible = realm !== null;
    if (!realm) return;
    for (const other of REALMS) this.worlds[other].root.visible = this.distant[other].visible = other === realm;
    const { tiles, length } = this.worlds[realm];
    tiles.forEach((tile, i) => { tile.position.z = BACK + (at % length) - i * length; });
    bend.value.set(0, BENDS[realm]);
    const { position } = this.distant[realm];
    if (realm !== 'underworld') position.set(camera.x * 0.9, camera.y * 0.9 - 8, 0);

    this.embers.update(dt, realm === 'underworld' ? 1 : realm === 'machine' ? 0.3 : 0, wind.set(1, 4.5, speed), camera);
    this.dust.update(dt, realm === 'olympus' ? 1 : 0, wind.set(0.6, -1.4, speed * 0.7), camera);
    if (realm === 'space') {
      this.ship.position.set(Math.sin(time * 0.1) * 60 + 40, 74 + Math.sin(time * 0.6) * 4, -300);
      this.ship.rotation.set(0.25, Math.sin(time * 0.4) * 0.3, Math.sin(time * 0.5) * 0.1);
    }
    if (realm !== 'machine') return;
    // Half of each cogwheel is hidden in the wall. The next one turns the other way.
    const apart = 13;
    for (let i = 0; i < this.gears.count; i++) {
      const row = Math.floor(i / 2);
      const place = Math.floor(at / apart) + row - 1;
      const size = 3.4 + hash(place, i % 2) * 3;
      dummy.position.set(sideOf(i) * 18.3, 3.5 + hash(place, 5 + (i % 2)) * 15, at - place * apart);
      dummy.rotation.z = (time * 4 * (place % 2 ? 1 : -1)) / size;
      dummy.scale.set(size, size, size * 0.6);
      dummy.updateMatrix();
      this.gears.setMatrixAt(i, dummy.matrix);
    }
    this.gears.instanceMatrix.needsUpdate = true;
  }
}

const dummy = new THREE.Object3D();
const wind = new THREE.Vector3();
