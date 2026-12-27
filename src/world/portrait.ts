import * as THREE from 'three';
import type { Cause } from '../flight/deaths.ts';
import type { Kit } from '../flight/equipment.ts';
import type { Looks } from '../flight/looks.ts';
import { Chicken } from './chicken.ts';
import { angel, asteroid, ghost, skull, worker, wrench } from './beings.ts';
import { WAX, bangus, doodle, echo, jeepney, knife, kwitis, lechon, paperPlane, trafficCone, tsinelas, vendor } from './locals.ts';
import { kingShape } from './villains.ts';
import { arrow, bladeShape, bombShape, hexShape, batBody, batWings, birdBody, piranha, quill, snake, spark, yetimite } from './flyers.ts';
import { whale } from './whale.ts';
import { pickupShape } from './pickups.ts';
import { PALETTE, ball, bend, box, cone, gear, join, paint, piece, rod, solid } from './shapes.ts';
import { discard } from './wings.ts';

type Eyes = 'dizzy' | 'shocked' | 'none';

/** What a scene needs besides its props. */
interface Mood {
  /** The two colours of the rays behind him. */
  rays: [number, number];
  /** The floor, if he isn't in the air. */
  floor?: number;
  eyes: Eyes;
  /** Paints him in one colour: burnt, roasted or stone. */
  skin?: number;
}

type Scene = (me: Chicken, props: THREE.Group) => Mood;

const { wood, woodDark, woodLight, comb } = PALETTE;
const STAND = 0.62;
const GOLD = 0xffd21f;
const CREAM = 0xfff4dc;

const glow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
const clearGlow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.45, depthWrite: false });
const bright = (...pieces: THREE.BufferGeometry[]) => new THREE.Mesh(join(...pieces), glow);
const clear = (shape: THREE.BufferGeometry, color: number, opacity: number) =>
  new THREE.Mesh(shape, new THREE.MeshLambertMaterial({ color, transparent: true, opacity, depthWrite: false, flatShading: true }));

/** Puts something in its place. */
function put<T extends THREE.Object3D>(thing: T, at: [number, number, number], turn: [number, number, number] = [0, 0, 0], size = 1): T {
  thing.position.set(...at);
  thing.rotation.set(...turn);
  thing.scale.setScalar(size);
  return thing;
}

function star(size: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(Array.from({ length: 10 }, (_, i) => {
    const far = i % 2 ? size * 0.45 : size;
    return new THREE.Vector2(Math.sin(i * Math.PI / 5) * far, Math.cos(i * Math.PI / 5) * far);
  }));
  return new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false });
}

/** The stars that circle a head that was hit. */
const stars = (x: number, y: number, z: number, wide = 0.62) => bright(...Array.from({ length: 5 }, (_, i) => {
  const angle = i * Math.PI * 0.4 + 0.5;
  return piece(star(0.13), i % 2 ? 0xffffff : GOLD, { at: [x + Math.cos(angle) * wide, y + Math.sin(angle) * 0.17, z + Math.sin(angle) * wide * 0.6], turn: [0, 0, i] });
}));

const flame = (x: number, z: number, size: number, y = 0) => [
  piece(cone(0.24 * size, 0.9 * size, 5), 0xff6a1f, { at: [x, y + 0.42 * size, z], turn: [0, x * 3, x * 0.2] }),
  piece(cone(0.14 * size, 0.6 * size, 5), 0xffd84d, { at: [x, y + 0.28 * size, z + 0.12 * size], turn: [0, z, 0] }),
];

const smoke = (x: number, y: number, z: number) => solid(...[0.11, 0.16, 0.22, 0.28].map((r, i) =>
  piece(ball(r, 1), 0x8a8580, { at: [x + Math.sin(i * 1.9) * 0.14, y + i * 0.3, z] })));

/** The leaves he is served on, and the plate below them. */
const plate = () => solid(
  piece(rod(1.35, 1.1, 0.1, 20), 0xc9d2da, { at: [0, 0.05, 0] }),
  piece(rod(1.18, 1.18, 0.04, 20), 0xeef3f7, { at: [0, 0.11, 0] }),
  ...Array.from({ length: 11 }, (_, i) => piece(ball(0.3, 0), i % 2 ? 0x6fbf3f : 0x4d9a34, {
    at: [Math.cos(i * 0.571) * 0.85, 0.17, Math.sin(i * 0.571) * 0.75], size: [1, 0.3, 0.8], turn: [0, i, 0.2],
  })),
  ...[-0.95, 0.95].flatMap((x) => [
    piece(rod(0.2, 0.2, 0.06, 12), 0xffd84d, { at: [x, 0.36, 0.55], turn: [1.1, 0, x * 0.4] }),
    piece(rod(0.15, 0.15, 0.07, 12), 0xfff3a8, { at: [x, 0.36, 0.55], turn: [1.1, 0, x * 0.4] }),
  ]),
);

/** Lying on his back with his feet up. */
function onHisBack(me: Chicken, y: number): void {
  me.root.position.set(0, y, 0);
  me.root.rotation.set(0, Math.PI / 2 + 0.35, 0);
  me.body.rotation.x = Math.PI / 2 + 0.25;
}

/** Seen from the side, on his way to the left. */
function sideways(me: Chicken, x: number, y: number): void {
  me.root.position.set(x, y, 0);
  me.root.rotation.set(0, Math.PI / 2 + 0.3, 0);
  me.head.rotation.y = 0.5;
}

/** He took the lightning. Zeus and an ordinary storm leave him looking the same. */
const struck = (sky: [number, number]): Scene => (me, props) => {
  me.root.rotation.y += 0.25;
  // Every feather stands on end.
  const spikes = Array.from({ length: 34 }, (_, i) => {
    const up = 1 - (i / 33) * 1.55;
    const angle = i * 2.4;
    const flat = Math.sqrt(1 - up * up);
    const way = new THREE.Vector3(Math.cos(angle) * flat, up, Math.sin(angle) * flat);
    const { x, y, z } = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way));
    return piece(cone(0.06, 0.42, 4), i % 3 ? 0x2c2830 : 0x4a4450, { at: [way.x * 0.52, way.y * 0.5, way.z * 0.62], turn: [x, y, z] });
  });
  me.body.add(put(solid(...spikes), [0, 0, 0]));
  props.add(
    put(new THREE.Mesh(spark(), glow), [-1.35, 1.35, -0.4], [0, 0, 0.3], 0.62), put(new THREE.Mesh(spark(), glow), [1.4, 1.5, -0.4], [0, 0, -0.35], 0.72),
    smoke(0.05, 1.75, -0.2),
  );
  return { rays: sky, floor: 0x3d3a55, eyes: 'shocked', skin: 0x3a343c };
};

const SCENES: Record<Cause, Scene> = {
  /** As flat as a pancake, against the rock. */
  rock: (me, props) => {
    me.root.position.set(0, 1.05, 0.15);
    me.root.scale.set(1.45, 1.3, 0.3);
    me.body.rotation.z = 0.22;
    props.add(
      put(solid(piece(ball(2.3, 1), PALETTE.rock, { size: [1.15, 0.95, 0.5] }), piece(ball(1.2, 0), PALETTE.rockDark, { at: [-2, -0.7, 0.2] }), piece(ball(1, 0), PALETTE.rockLight, { at: [2, -0.9, 0.3] })), [0, 1, -1.15]),
      solid(...Array.from({ length: 9 }, (_, i) => piece(box(0.05, 0.75, 0.05), 0x5a2a1c, { at: [Math.sin(i * 0.7) * 1.15, 1.1 + Math.cos(i * 0.7) * 1.02, -0.02], turn: [0, 0, -i * 0.7 + (i % 2 ? 0.3 : -0.3)] }))),
      stars(0.15, 2.15, 0.3),
    );
    return { rays: [0xffc46b, 0xffd58f], floor: PALETTE.sand, eyes: 'dizzy' };
  },
  /** Folded over the log like the washing. */
  log: (me, props) => {
    me.root.position.set(0, 0.95, 0.1);
    me.body.rotation.set(0.75, 0, 0.12);
    me.head.rotation.x = -0.35;
    const trunk = solid(
      piece(rod(0.36, 0.4, 6, 9), wood, { turn: [0, 0, Math.PI / 2] }),
      ...[-1.7, -1.1, 1.2, 1.8].map((x) => piece(rod(0.41, 0.41, 0.07, 9), woodDark, { at: [x, 0, 0], turn: [0, 0, Math.PI / 2] })),
      piece(rod(0.1, 0.14, 0.6, 6), wood, { at: [1.45, 0.48, 0], turn: [0, 0, -0.4] }),
      piece(ball(0.2, 0), PALETTE.grass, { at: [1.6, 0.8, 0] }),
    );
    props.add(put(trunk, [0, 0.36, 0.1], [0, 0, 0.05]), stars(0, 1.72, 0.7));
    return { rays: [0x8fd3e8, 0xa9e0f0], eyes: 'dizzy' };
  },
  /** Hanging by his feet. */
  branch: (me, props) => {
    me.root.position.set(0, 1.42, 0);
    me.root.rotation.z = Math.PI + 0.12;
    props.add(
      solid(
        piece(rod(0.12, 0.2, 6, 7), PALETTE.bark, { at: [0.3, 2.1, 0], turn: [0, 0, Math.PI / 2 - 0.05] }),
        piece(rod(0.06, 0.1, 1.1, 6), PALETTE.bark, { at: [-1.2, 2.4, 0], turn: [0, 0, 0.8] }),
        ...[-1.75, -1.35, 1.2, 1.7, 2.1].map((x, i) => piece(ball(0.42, 0), i % 2 ? PALETTE.pine : 0x5c9a4c, { at: [x, 2.35 + (i % 2) * 0.15, -0.1 + (i % 3) * 0.15] })),
      ),
      stars(0.1, 0.35, 0.4),
    );
    return { rays: [0xb9e08a, 0xcbeb9f], eyes: 'dizzy' };
  },
  /** Burnt, and still smoking. */
  fire: (me, props) => {
    me.root.rotation.y += 0.45;
    props.add(
      bright(...flame(-1.25, -0.5, 1.5), ...flame(-0.75, -0.9, 1.9), ...flame(0.85, -0.9, 2), ...flame(1.35, -0.4, 1.4), ...flame(0.38, 0.35, 0.5, 1.02)),
      smoke(-0.35, 1.85, 0),
      solid(piece(rod(0.2, 0.22, 2.4, 8), 0x3a2216, { at: [0, 0.1, -0.7], turn: [0, 0.1, Math.PI / 2] })),
    );
    return { rays: [0xff9a3d, 0xffb35c], floor: 0x6d3a24, eyes: 'shocked', skin: 0x3a3230 };
  },
  lightning: struck([0x5a5f9a, 0x6d73b0]),
  zeus: struck([0x7a4fb8, 0x9366d0]),
  /** The bird keeps the trophy. */
  bird: (me, props) => {
    onHisBack(me, 0.55);
    props.add(put(new THREE.Group().add(solid(birdBody()), solid(piece(rod(0.025, 0.025, 0.3, 5), 0xf0932b, { at: [-0.12, -0.42, 0] }), piece(rod(0.025, 0.025, 0.3, 5), 0xf0932b, { at: [0.12, -0.42, 0] })),
      solid(piece(cone(0.13, 0.34, 8), 0xff5fa8, { at: [0, 0.6, 0.6] }))), [0.05, 1.62, 0], [0, 0.55, 0], 0.9), stars(-0.95, 1.15, 0.4, 0.45));
    return { rays: [0x8fd3e8, 0xa9e0f0], floor: PALETTE.grass, eyes: 'dizzy' };
  },
  /** It has made itself at home on his head. */
  bat: (me, props) => {
    me.root.rotation.y += 0.2;
    me.root.position.y = 0.5;
    const bat = new THREE.Group().add(solid(batBody()));
    for (const side of [-1, 1]) {
      const wing = solid(batWings());
      wing.scale.x = side;
      wing.rotation.set(1.1, 0, side * -0.45);
      bat.add(wing);
    }
    props.add(put(bat, [-0.1, 1.72, 0.42], [0.1, 0, 0.08], 0.95));
    return { rays: [0x7a5aa8, 0x8d6cbc], floor: 0x4a3a6a, eyes: 'shocked' };
  },
  /** It has him by the tail. */
  piranha: (me, props) => {
    sideways(me, -0.45, 1.05);
    me.body.rotation.x = 0.35;
    me.pose.stride = 1.4;
    const drops = Array.from({ length: 12 }, (_, i) => piece(ball(0.05 + (i % 3) * 0.03, 0), 0xc8f3ff, { at: [Math.sin(i * 2.1) * 1.8, 0.35 + ((i * 7) % 10) * 0.16, 0.3] }));
    props.add(put(solid(piranha()), [1.05, 0.88, 0], [0, 0, 1.25], 0.95), solid(...drops), put(clear(new THREE.CylinderGeometry(4, 4, 0.3, 24), 0x2f8fa0, 0.85), [0, -0.05, 0]));
    return { rays: [0x7fd6d0, 0x97e2dc], eyes: 'shocked' };
  },
  /** Right where he sits. */
  arrow: (me, props) => {
    sideways(me, -0.35, 1.15);
    me.body.rotation.x = 0.5;
    me.pose.stride = 1.5;
    props.add(
      put(solid(arrow()), [0.2, 1.1, 0.1], [0, Math.PI, 0.32], 0.68),
      put(bright(...[-0.5, 0, 0.5].map((turn) => piece(box(0.06, 0.34, 0.04), 0xffffff, { at: [Math.sin(-turn) * 0.5, Math.cos(turn) * 0.5, 0], turn: [0, 0, turn] }))), [0.45, 1.35, 0.4], [0, 0, -0.5]),
    );
    return { rays: [0xb7d96a, 0xc7e580], floor: 0x7a9a45, eyes: 'shocked' };
  },
  /** Pinned to a board. The knife thrower would be proud. */
  eagle: (me, props) => {
    me.root.position.set(0, 1.05, 0.1);
    me.pose.strength = 1;
    const around = [[-0.85, 1.75], [0.85, 1.7], [-0.95, 0.7], [0.95, 0.75], [0, 2.3]];
    props.add(
      solid(
        piece(rod(1.75, 1.75, 0.12, 24), 0xf4ead0, { at: [0, 1.15, -0.75], turn: [Math.PI / 2, 0, 0] }),
        piece(rod(1.32, 1.32, 0.13, 24), 0xd63d2e, { at: [0, 1.15, -0.74], turn: [Math.PI / 2, 0, 0] }),
        piece(rod(0.85, 0.85, 0.14, 24), 0xf4ead0, { at: [0, 1.15, -0.73], turn: [Math.PI / 2, 0, 0] }),
      ),
      ...around.map(([x, y], i) => put(solid(quill()), [x, y, -0.55], [0, Math.PI / 2 + x * 0.25, 0.25 - i * 0.07], 0.62)),
    );
    return { rays: [0xe0b070, 0xecc088], eyes: 'shocked' };
  },
  /** Roasted, on a bed of salad. */
  dragon: (me, props) => {
    onHisBack(me, 0.68);
    const steel = 0xc5ced6;
    props.add(
      plate(), smoke(0.45, 1.5, -0.3),
      put(solid(piece(rod(0.05, 0.06, 0.9, 6), steel), ...[-0.12, 0, 0.12].map((x) => piece(box(0.045, 0.42, 0.04), steel, { at: [x, 0.7, 0] })), piece(box(0.3, 0.08, 0.05), steel, { at: [0, 0.48, 0] })), [-1.62, 0.65, 0.3], [0, 0, 0.12]),
      put(solid(piece(rod(0.05, 0.06, 0.7, 6), woodDark), piece(box(0.17, 0.75, 0.04), steel, { at: [0.03, 0.7, 0] })), [1.62, 0.6, 0.3], [0, 0, -0.12]),
    );
    return { rays: [0xe8552f, 0xf26a40], floor: 0xf3e3c3, eyes: 'dizzy', skin: 0xc4722c };
  },
  /** A statue already, with a visitor. */
  medusa: (me, props) => {
    me.root.position.y = 1.02;
    me.root.rotation.y += 0.3;
    me.pose.strength = 0.8;
    const bird = put(new THREE.Group().add(solid(birdBody())), [0.02, 2.1, 0.35], [0, 0.9, 0], 0.5);
    props.add(
      solid(piece(box(1.5, 0.34, 1.3), 0xa9a69c, { at: [0, 0.2, 0] }), piece(box(1.75, 0.14, 1.5), 0x8d8a80, { at: [0, 0.03, 0] }), piece(box(0.6, 0.16, 0.03), GOLD, { at: [0, 0.21, 0.66] }),
        // What pigeons do to statues.
        piece(ball(0.1, 0), 0xffffff, { at: [0.36, 1.32, 0.4], size: [0.7, 1.5, 0.5] }), piece(ball(0.08, 0), 0xffffff, { at: [0.62, 0.4, 0.5], size: [1.5, 0.3, 1] })),
      bird, put(solid(snake()), [-1.15, 0.4, 0.5], [0, 0.5, 0.35], 0.4),
    );
    return { rays: [0x8fc48a, 0xa3d29d], floor: 0x6f9a62, eyes: 'none', skin: 0x9c9a94 };
  },
  /** On his way up, whether he likes it or not. */
  ufo: (me, props) => {
    me.root.position.set(0.05, 0.86, 0);
    me.root.scale.setScalar(0.92);
    me.root.rotation.z = 2.7;
    me.pose.strength = 1;
    props.add(
      put(clear(new THREE.CylinderGeometry(0.55, 1.35, 2, 20, 1, true), 0xb6ff5a, 0.42), [0, 0.6, 0]),
      put(solid(
        piece(ball(1.3, 2), 0x9fb0c4, { at: [0, 2.08, 0], size: [1.15, 0.2, 0.8] }), piece(rod(0.62, 0.8, 0.2, 14), 0x6d7d92, { at: [0, 1.87, 0] }),
        piece(ball(0.23, 1), 0x7ddc5a, { at: [0, 2.45, 0], size: [1, 1.1, 1] }),
        ...[-1, 1].map((side) => piece(ball(0.08, 1), 0x14181c, { at: [side * 0.1, 2.48, 0.19], size: [0.8, 1.3, 0.6], turn: [0, 0, side * -0.4] })),
      ), [0, -0.24, 0]),
      put(clear(new THREE.SphereGeometry(0.52, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xcff4ff, 0.35), [0, 1.98, 0]),
      bright(...[-1.15, -0.6, 0, 0.6, 1.15].map((x, i) => piece(ball(0.1, 1), i % 2 ? 0xff5fa8 : GOLD, { at: [x, 1.76, 0.95 - Math.abs(x) * 0.35] }))),
    );
    return { rays: [0x2c3a68, 0x37477c], eyes: 'shocked' };
  },
  /** One snowball too many. */
  yeti: (me, props) => {
    me.root.position.y = 0.85;
    me.root.rotation.y += 0.3;
    me.pose.strength = 0.8;
    props.add(
      put(clear(box(1.7, 1.95, 1.7), 0x8fdcff, 0.5), [0, 1.02, 0], [0, 0.35, 0]),
      put(solid(...[[-0.86, -0.2], [0.86, 0.3]].map(([x, y]) => piece(box(0.03, 0.6, 0.06), 0xffffff, { at: [x * 0.6, y + 0.3, 0.87], turn: [0, 0, 0.6] }))), [0, 1.02, 0], [0, 0.35, 0]),
      put(solid(yetimite()), [1.45, 0.62, 0.5], [0, -0.45, 0.1], 0.6),
      solid(...Array.from({ length: 16 }, (_, i) => piece(ball(0.045, 0), 0xffffff, { at: [Math.sin(i * 2.3) * 2, 0.4 + ((i * 11) % 16) * 0.15, -0.5 + (i % 3) * 0.7] }))),
    );
    return { rays: [0x9fcfe8, 0xb4dcf0], floor: 0xf2f8ff, eyes: 'shocked' };
  },
  /** On top of the water, in the bath he didn't ask for. */
  geyser: (me, props) => {
    me.root.position.set(0, 1.35, 0);
    me.body.rotation.set(-0.25, 0, 0.2);
    me.pose.tuck = -0.9;
    const FOAM = 0xe6fbff;
    props.add(
      solid(
        piece(rod(0.75, 0.55, 1.5, 9), 0x4fb7d8, { at: [0, 0.2, -0.1] }), ...[0, 1, 2, 3, 4, 5].map((i) => piece(ball(0.34, 1), FOAM, { at: [Math.cos(i * 1.05) * 0.72, 0.9 + (i % 2) * 0.1, Math.sin(i * 1.05) * 0.5] })),
        ...Array.from({ length: 14 }, (_, i) => piece(ball(0.06 + (i % 3) * 0.03, 0), 0xa8e8fa, { at: [Math.sin(i * 1.7) * 1.6, 0.6 + ((i * 5) % 9) * 0.2, -0.2] })),
        // A rubber duck keeps him company.
        piece(ball(0.22, 1), GOLD, { at: [1.15, 1.02, 0.5], size: [1.25, 0.8, 1] }), piece(ball(0.15, 1), GOLD, { at: [1.05, 1.28, 0.55] }), piece(cone(0.06, 0.14, 5), 0xf0732b, { at: [0.95, 1.26, 0.7], turn: [1.4, 0, 0.6] }), piece(ball(0.03, 0), 0x1a120c, { at: [1.02, 1.33, 0.69] }),
        // Soap.
        ...[[-0.15, 0.95], [0.12, 1.02], [-0.02, 1.1]].map(([x, y]) => piece(ball(0.15, 1), 0xffffff, { at: [x, 1.35 + y * 0.92, 0.3] })),
      ),
    );
    return { rays: [0x6fc3e0, 0x86d0ea], eyes: 'shocked' };
  },
  /** Only the end of him is left outside. */
  whale: (me, props) => {
    me.root.position.set(0.02, 1.52, 0);
    me.root.rotation.set(0, 0.5, 0);
    me.body.rotation.x = -1.35;
    me.pose.stride = 1.4;
    props.add(
      put(solid(whale()), [0, -0.05, 0], [0, 0, 0], 0.85),
      put(solid(piece(new THREE.TorusGeometry(0.52, 0.12, 6, 16), 0x2b78b8, { turn: [Math.PI / 2, 0, 0], size: [1, 1, 0.8] })), [0, 1.1, 0.02]),
      put(clear(new THREE.CylinderGeometry(4, 4, 0.3, 24), 0x2f8fa0, 0.85), [0, -0.05, 0]),
    );
    return { rays: [0xffb99a, 0xffc9ae], eyes: 'none' };
  },
  /** Weighed, and ready for the market. */
  net: (me, props) => {
    me.root.position.set(0, 0.95, 0);
    me.body.rotation.z = 0.35;
    me.pose.strength = 0.5;
    const ROPE = 0xe9d3a0;
    const loop = (r: number) => new THREE.TorusGeometry(r, 0.022, 4, 28);
    const bag = solid(
      ...Array.from({ length: 7 }, (_, i) => piece(loop(1.02), ROPE, { turn: [0, (i / 7) * Math.PI, 0] })),
      ...[-0.66, -0.33, 0, 0.33, 0.66].map((y) => piece(loop(Math.sqrt(1.04 - y * y)), ROPE, { at: [0, y, 0], turn: [Math.PI / 2, 0, 0] })),
    );
    const tag = put(solid(piece(box(0.72, 0.4, 0.03), 0xfff4dc), piece(box(0.5, 0.05, 0.035), comb, { at: [0, 0.07, 0] }), piece(box(0.36, 0.05, 0.035), comb, { at: [0, -0.07, 0] })), [0.85, 0.42, 0.85], [0, 0, -0.2]);
    props.add(
      put(bag, [0, 1, 0]), tag, solid(piece(rod(0.05, 0.05, 1.4, 6), ROPE, { at: [0, 2.6, 0] }), piece(ball(0.12, 1), ROPE, { at: [0, 2.06, 0] })),
      put(solid(piranha()), [-1.5, 0.75, -0.2], [0, 0, 0.3], 0.5),
      solid(piece(rod(0.02, 0.02, 1.4, 4), ROPE, { at: [-1.55, 2, -0.2] }), piece(rod(0.08, 0.08, 5, 6), woodLight, { at: [0, 2.72, -0.3], turn: [0, 0, Math.PI / 2] })),
    );
    return { rays: [0xf2c46a, 0xf8d283], eyes: 'shocked' };
  },
  /** As white as a sheet. Two old hands welcome him to the club. */
  ghost: (me, props) => {
    me.root.position.set(0, 0.95, 0.2);
    me.pose.strength = 1;
    me.body.rotation.z = 0.12;
    props.add(
      put(solid(ghost()), [-1.32, 1.5, -0.35], [0, 0.4, 0.18], 0.95), put(solid(ghost()), [1.38, 1.25, -0.2], [0, -0.45, -0.2], 0.8),
      put(bright(piece(new THREE.TorusGeometry(0.34, 0.04, 6, 20), 0xffe27a)), [0.02, 2.12, 0.1], [Math.PI / 2 - 0.25, 0.1, 0]),
      solid(piece(box(0.75, 0.95, 0.2), 0x9a96a8, { at: [0.95, 0.4, -1] }), piece(rod(0.375, 0.375, 0.2, 14), 0x9a96a8, { at: [0.95, 0.88, -1], turn: [Math.PI / 2, 0, 0] })),
    );
    return { rays: [0x4b3f78, 0x5a4c8c], floor: 0x3c3560, eyes: 'shocked', skin: 0xe3dcff };
  },
  /** In the pot, and it isn't a bath. */
  demon: (me, props) => {
    me.root.position.set(0, 1.12, 0);
    me.pose.strength = 0.7;
    const POT = 0x2e2a33;
    props.add(
      solid(
        piece(ball(1, 2), POT, { at: [0, 0.72, 0], size: [1.15, 0.72, 1] }), piece(new THREE.TorusGeometry(0.98, 0.1, 6, 22), 0x4a4450, { at: [0, 1.08, 0], turn: [Math.PI / 2, 0, 0], size: [1.12, 0.96, 1] }),
        piece(ball(0.17, 1), 0xf0732b, { at: [-0.7, 1.15, 0.5] }), piece(ball(0.15, 0), 0x6fbf3f, { at: [0.72, 1.16, 0.45] }),
      ),
      put(bright(piece(rod(0.93, 0.93, 0.05, 20), 0xff9a3a)), [0, 1.05, 0]),
      bright(...flame(-0.75, 0.55, 0.9), ...flame(-0.25, 0.85, 0.7), ...flame(0.3, 0.85, 0.8), ...flame(0.8, 0.5, 0.95)),
      put(solid(skull()), [-1.65, 0.85, 0.25], [0, 0.5, 0.1], 0.8), put(solid(skull()), [1.7, 1.25, -0.2], [0, -0.5, -0.12], 0.7), smoke(0.5, 1.7, -0.4),
    );
    return { rays: [0xa8241c, 0xc03526], floor: 0x4a1a1a, eyes: 'shocked' };
  },
  /** Only the thumbs up is missing. */
  lava: (me, props) => {
    me.root.position.set(0, 0.62, 0);
    me.pose.strength = 1;
    me.body.rotation.z = -0.16;
    props.add(
      put(bright(piece(rod(3.8, 3.8, 0.5, 26), 0xff5a1a), ...[[-1.3, 0.8, 0.5], [1.2, 0.4, 0.62], [0.3, 1.3, 0.4], [-0.5, -0.9, 0.7]].map(([x, z, r]) => piece(rod(r, r, 0.03, 12), 0xffb52a, { at: [x, 0.26, z] }))), [0, 0.12, 0]),
      put(bright(piece(new THREE.TorusGeometry(0.72, 0.07, 6, 22), 0xffe07a)), [0, 0.4, 0], [Math.PI / 2, 0, 0]),
      bright(...flame(-1.25, -0.6, 1.1, 0.3), ...flame(1.3, -0.5, 1.3, 0.3), ...flame(0.45, 0.45, 0.5, 0.35)), smoke(-0.4, 1.55, -0.2),
    );
    return { rays: [0x7c1c14, 0x94261a], eyes: 'shocked' };
  },
  /** A fine for flying without a halo. */
  angel: (me, props) => {
    onHisBack(me, 0.6);
    const cloud = [-1.5, -0.8, 0, 0.8, 1.5].map((x, i) => piece(ball(0.55, 1), i % 2 ? 0xffffff : 0xeef4ff, { at: [x, 0.05, (i % 2) * 0.4 - 0.2], size: [1.2, 0.6, 1.2] }));
    props.add(
      solid(...cloud), put(solid(angel()), [-0.95, 1.6, -0.45], [0, 0.35, 0.05], 0.98), stars(0.95, 1.15, 0.4, 0.42),
      put(solid(piece(box(0.62, 0.8, 0.02), 0xfff8e6), ...[0.22, 0.08, -0.06].map((y) => piece(box(0.42, 0.05, 0.03), 0xb7a98c, { at: [0, y, 0] })), piece(box(0.3, 0.12, 0.03), comb, { at: [0.05, -0.24, 0] })), [1.25, 1.75, 0], [0, -0.2, -0.18]),
    );
    return { rays: [0x8cc6f0, 0xa4d4f6], eyes: 'dizzy' };
  },
  /** He came through it. Not beside it. */
  column: (me, props) => {
    me.root.position.set(0, 1.12, 0.35);
    me.root.scale.set(1.3, 1.22, 0.5);
    me.body.rotation.z = -0.2;
    const [MARBLE, SHADE] = [0xfffaf0, 0xded2be];
    props.add(
      solid(
        piece(rod(0.85, 0.95, 3.4, 14), MARBLE, { at: [0, 1.2, -0.75] }), ...[-0.6, -0.2, 0.2, 0.6].map((x) => piece(box(0.07, 3.4, 0.07), SHADE, { at: [x, 1.2, -0.75 + Math.sqrt(0.78 - x * x)] })),
        piece(box(2.3, 0.3, 2), GOLD, { at: [0, 2.72, -0.75] }), piece(rod(1.25, 1.25, 0.25, 14), SHADE, { at: [0, 0.1, -0.75] }),
        ...Array.from({ length: 9 }, (_, i) => piece(box(0.05, 0.65, 0.05), 0x8c7c66, { at: [Math.sin(i * 0.7) * 0.98, 1.15 + Math.cos(i * 0.7) * 0.95, 0.1], turn: [0, 0, -i * 0.7 + (i % 2 ? 0.3 : -0.3)] })),
        ...[[-1.45, 0.4], [1.4, 0.5], [1.8, -0.2]].map(([x, z], i) => piece(ball(0.24 + i * 0.05, 0), MARBLE, { at: [x, 0.17, z] })),
      ),
      stars(0.1, 2.12, 0.5),
    );
    return { rays: [0xf6d48a, 0xfadf9f], floor: 0xe9dcc0, eyes: 'dizzy' };
  },
  /** The last thing the dinosaurs saw, too. */
  meteor: (me, props) => {
    me.root.position.set(0.25, 0.5, 0.35);
    me.root.scale.set(1.3, 0.72, 1.2);
    props.add(
      put(solid(asteroid()), [0, 1.72, -0.15], [0.4, 0.7, 0], 0.98),
      put(solid(piece(rod(0.02, 0.02, 1.2, 4), 0xdfe6ea, { at: [0, 0.6, 0] }), piece(box(0.6, 0.38, 0.03), comb, { at: [0.3, 1.02, 0] }), piece(ball(0.09, 1), 0xfff4dc, { at: [0.3, 1.02, 0.03] })), [-1.5, 0, 0.1]),
      stars(0.2, 1.05, 0.7, 0.85),
      bright(...Array.from({ length: 26 }, (_, i) => piece(ball(0.02 + (i % 3) * 0.012, 0), 0xffffff, { at: [Math.sin(i * 2.3) * 2.6, 0.7 + ((i * 7) % 26) * 0.09, -2] }))),
    );
    return { rays: [0x2a1c52, 0x342463], floor: 0x9a90ac, eyes: 'dizzy' };
  },
  /** Halfway through the works. */
  cog: (me, props) => {
    me.root.position.set(0.02, 1.18, 0.12);
    me.body.rotation.z = 1.25;
    me.pose.strength = 0.9;
    props.add(
      put(solid(gear(1.05, PALETTE.brass, 11)), [-1.12, 1.98, -0.4], [0, 0, 0.1]), put(solid(gear(1.15, 0xb8673a, 12)), [1.02, 0.42, -0.35], [0, 0, 0.25]), put(solid(gear(0.55, 0x9aa5b0, 8)), [1.5, 2.05, -0.45], [0, 0, 0]),
      solid(...Array.from({ length: 10 }, (_, i) => piece(ball(0.09, 0), 0xfffaf0, { at: [Math.sin(i * 2.2) * 1.7, 0.5 + ((i * 5) % 10) * 0.2, 0.4], size: [0.5, 1.8, 0.25], turn: [0, 0, i] }))),
      stars(0.5, 1.95, 0.4, 0.45),
    );
    return { rays: [0xc98a4a, 0xd89c5a], eyes: 'dizzy' };
  },
  /** Fresh from the press. */
  piston: (me, props) => {
    me.root.position.set(0, 0.42, 0.25);
    me.root.scale.set(1.75, 0.34, 1.7);
    const STEEL = 0x9aa5b0;
    props.add(
      solid(
        piece(rod(1.15, 1.15, 0.6, 18), STEEL, { at: [0, 1.62, -0.1] }), piece(rod(0.38, 0.38, 2, 12), 0xd6dee6, { at: [0, 2.7, -0.1] }),
        ...Array.from({ length: 12 }, (_, i) => piece(box(0.56, 0.24, 0.06), i % 2 ? 0x241c1a : 0xffc629, { at: [Math.sin(i * Math.PI / 6) * 1.14, 1.62, Math.cos(i * Math.PI / 6) * 1.14 - 0.1], turn: [0, i * Math.PI / 6, 0] })),
        piece(box(4, 0.22, 2.4), 0x59626e, { at: [0, 0.02, 0] }), ...[-1.7, 1.7].map((x) => piece(gear(0.35, PALETTE.brass, 8), 0xe3a62f, { at: [x, 0.05, 1.2] })),
      ),
      stars(0, 0.98, 0.7, 1.05),
    );
    return { rays: [0x8a6a52, 0x9c7a5f], floor: 0x47362c, eyes: 'dizzy' };
  },
  /** Black with soot, and the rocket still smoking. */
  rocket: (me, props) => {
    me.root.position.set(0, 0.6, 0.1);
    me.pose.strength = 1;
    me.body.rotation.z = 0.2;
    props.add(
      put(new THREE.Mesh(pickupShape('rocket'), paint), [1.35, 0.55, -0.3], [0, 0, 1.2], 0.8),
      bright(...flame(-1.2, -0.2, 0.7), ...flame(0.75, 0.6, 0.45), ...flame(1.85, 0.1, 0.6)),
      smoke(0.1, 1.95, -0.2), smoke(1.3, 1.3, -0.4), smoke(-1.2, 1.1, -0.4), stars(0, 2, 0.5),
    );
    return { rays: [0xff8a2e, 0xffa648], floor: 0x5a3a2c, eyes: 'dizzy', skin: 0x3a3430 };
  },
  /** The delivery has arrived. */
  bomb: (me, props) => {
    onHisBack(me, 0.42);
    props.add(
      put(solid(bombShape()), [1.15, 0.62, 0.25], [0, -0.2, 0.25], 0.95), bright(...flame(1.28, 0.25, 0.4, 1.35)),
      put(solid(...Array.from({ length: 7 }, (_, i) => piece(box(0.5, 0.05, 0.2), i % 2 ? wood : woodDark, { at: [Math.cos(i * 0.9) * 1.5, 0.05, Math.sin(i * 0.9) * 0.8], turn: [0, i, 0] }))), [0, 0, 0]),
      smoke(-0.6, 1.2, -0.3), smoke(0.2, 1.6, -0.4), stars(-0.2, 1.6, 0.4),
    );
    return { rays: [0xd8a13a, 0xe8b552], floor: 0x6b5a3a, eyes: 'dizzy', skin: 0x4a423c };
  },
  /** Only his legs and tail are still to be seen. */
  king: (me, props) => {
    me.root.position.set(0.05, 1.7, 0.15);
    me.body.rotation.set(2.5, 0.35, 0);
    props.add(
      put(solid(kingShape()), [0, 0.02, 0], [0.12, 0.15, 0], 0.72),
      solid(...Array.from({ length: 11 }, (_, i) => piece(ball(0.22 + (i % 3) * 0.07, 1), i % 2 ? 0xe6fbff : 0x7fd0e2, { at: [Math.cos(i * 0.571) * 1.35, 0.06, Math.sin(i * 0.571) * 0.9], size: [1, 0.6, 1] }))),
    );
    return { rays: [0x2f8f8a, 0x3fa39d], floor: 0x2f7f9c, eyes: 'shocked' };
  },
  /** One door for his front, and one for the rest. */
  hex: (me, props) => {
    me.root.position.set(0, 1.15, 0);
    me.body.rotation.set(0.2, 0.7, 0.5);
    const ring = (x: number, y: number, turn: number) => put(bright(
      piece(new THREE.TorusGeometry(0.82, 0.09, 6, 28), 0xf08aff), piece(new THREE.CircleGeometry(0.78, 24), 0x3a1470),
      ...Array.from({ length: 12 }, (_, i) => piece(ball(0.08, 0), i % 2 ? 0xd46bff : 0x9b5cff, { at: [Math.cos(i * 0.9) * (0.66 - i * 0.045), Math.sin(i * 0.9) * (0.66 - i * 0.045), 0.04] })),
    ), [x, y, -0.7], [0, turn, 0]);
    props.add(ring(-1.25, 1.25, 0.35), ring(1.3, 1.3, -0.35), put(new THREE.Mesh(hexShape(), glow), [0.85, 2.1, 0.3], [0, 0, 0.4], 0.45), put(new THREE.Mesh(hexShape(), glow), [-0.9, 0.35, 0.5], [0, 0, 1], 0.4), stars(0, 2.05, 0.3));
    return { rays: [0x5b3aa0, 0x6c49b4], eyes: 'dizzy' };
  },
  /** Bolted down with steel feathers. */
  rival: (me, props) => {
    me.root.position.set(0, 0.95, 0);
    me.body.rotation.set(0.15, 0, 0.12);
    props.add(
      ...[[-0.75, 1.5, -0.6], [0.8, 1.35, 0.5], [-0.65, 0.55, 0.35], [0.7, 0.5, -0.4]].map(([x, y, turn]) => put(solid(bladeShape()), [x, y, 0.15], [0, Math.PI / 2 - turn, turn], 0.62)),
      solid(piece(box(2.6, 2.4, 0.16), woodLight, { at: [0, 1.15, -0.75] }), ...[-1.2, 1.2].map((x) => piece(box(0.16, 2.6, 0.24), woodDark, { at: [x, 1.15, -0.72] }))),
      put(solid(gear(0.42, PALETTE.brass, 8)), [1.75, 0.45, 0.1], [0, 0, 0.3]), put(solid(gear(0.3, 0xb4c0cc, 7)), [-1.7, 0.32, 0.2], [0, 0, 0.1]),
    );
    return { rays: [0xa03a44, 0xb14a54], floor: 0x4a4f5c, eyes: 'shocked' };
  },
  /** Sliced bread, but he is the bread. */
  knife: (me, props) => {
    me.root.position.set(0, 0.78, 0.1);
    me.body.rotation.x = 0.25;
    me.pose.strength = 0.9;
    props.add(
      solid(piece(box(4.4, 0.3, 2.4), 0xc98a50, { at: [0, 0.08, 0] }), piece(box(4.4, 0.05, 0.3), 0xa9683a, { at: [0, 0.24, 0.6] })),
      ...[[-0.95, 0.15], [0.98, -0.15], [-1.6, -0.1], [1.65, 0.2]].map(([x, tilt], i) => put(solid(knife()), [x, 1.35 + (i % 2) * 0.1, -0.1 - (i > 1 ? 0.5 : 0)], [0, 0.25 - x * 0.2, tilt], 0.78)),
      solid(...[0, 1, 2, 3].map((i) => piece(rod(0.26, 0.26, 0.09, 12), 0xf08a2c, { at: [-0.75 + i * 0.5, 0.29, 0.95], turn: [0.1 * i, 0, 0.15] })), ...[0, 1, 2, 3, 4].map((i) => piece(ball(0.09, 0), 0xfffaf0, { at: [Math.sin(i * 2) * 1.2, 0.35, 0.6 + (i % 2) * 0.3], size: [0.5, 0.25, 1.6], turn: [0, i, 0] }))),
    );
    return { rays: [0xf0c27a, 0xf6d294], floor: 0x9cc7c0, eyes: 'shocked' };
  },
  /** Sunny side up. */
  pan: (me, props) => {
    onHisBack(me, 0.6);
    props.add(
      put(solid(piece(rod(1.75, 1.5, 0.34, 26), 0x3a3f46), piece(rod(1.6, 1.6, 0.06, 26), 0x23262b, { at: [0, 0.16, 0] }), piece(new THREE.TorusGeometry(1.75, 0.07, 6, 30), 0x8d97a2, { at: [0, 0.17, 0], turn: [Math.PI / 2, 0, 0] }), piece(box(2.2, 0.16, 0.36), 0xd63d2e, { at: [2.7, 0.14, 0.3], turn: [0, -0.1, 0.08] })), [0, 0.12, 0]),
      solid(piece(rod(0.55, 0.55, 0.05, 12), 0xffffff, { at: [-0.95, 0.35, 0.7] }), piece(ball(0.22, 1), 0xffb52a, { at: [-0.95, 0.4, 0.7], size: [1, 0.6, 1] }), piece(box(0.75, 0.06, 0.22), 0xc0392b, { at: [0.95, 0.35, 0.85], turn: [0, 0.4, 0] }), piece(box(0.75, 0.07, 0.07), 0xffd9c0, { at: [0.95, 0.36, 0.85], turn: [0, 0.4, 0] })),
      bright(...[-0.9, -0.3, 0.3, 0.9].flatMap((x) => flame(x, 1.35 - Math.abs(x) * 0.3, 0.42, -0.1))), smoke(0.6, 1.4, -0.4), smoke(-0.7, 1.25, -0.5),
    );
    return { rays: [0xffb648, 0xffc766], floor: 0x7a5a48, eyes: 'dizzy', skin: 0xd99a52 };
  },
  /** With a towel on his head, as if he had booked this. */
  steam: (me, props) => {
    me.root.position.set(0, 0.62, 0);
    const puffs = Array.from({ length: 12 }, (_, i) => piece(ball(0.3 + (i % 3) * 0.1, 1), i % 2 ? 0xffffff : 0xe6eff4, { at: [Math.sin(i * 2.1) * 1.75, 0.45 + ((i * 5) % 12) * 0.18, -0.6 - (i % 2) * 0.4] }));
    props.add(
      put(solid(piece(rod(1.25, 1.15, 0.7, 22), 0xd9a566), piece(rod(1.3, 1.3, 0.1, 22), 0xa9683a, { at: [0, 0.32, 0] }), piece(rod(1.21, 1.18, 0.1, 22), 0xa9683a, { at: [0, -0.18, 0] })), [0, 0.32, 0]), solid(...puffs),
      put(solid(piece(ball(0.3, 1), 0xffffff, { size: [1.15, 0.6, 1.1] }), piece(box(0.6, 0.09, 0.12), 0x58b4ff, { at: [0, -0.02, 0.27] }), piece(ball(0.13, 1), 0xf4f7fa, { at: [0, 0.2, 0] })), [0.02, 1.6, 0.36], [0.1, 0, 0.1]),
      ...[-1.55, 1.6].map((x) => put(solid(piece(ball(0.36, 1), 0xfffaf0, { size: [1, 0.75, 1] }), piece(ball(0.1, 0), 0xfffaf0, { at: [0, 0.27, 0] }), ...[0, 1, 2, 3, 4].map((i) => piece(box(0.03, 0.2, 0.03), 0xe6d8c0, { at: [Math.cos(i * 1.25) * 0.2, 0.17, Math.sin(i * 1.25) * 0.2] }))), [x, 0.3, 0.6])),
    );
    return { rays: [0x9ad4e0, 0xb0e0ea], floor: 0xe9d2a6, eyes: 'dizzy', skin: 0xf08a72 };
  },
  /** On the scale, with a price. */
  market: (me, props) => {
    me.root.position.set(0, 0.98, 0);
    me.pose.strength = 0.8;
    props.add(
      solid(
        piece(box(1.3, 0.6, 1), 0xe0402c, { at: [0, 0.3, 0] }), piece(rod(0.27, 0.27, 0.08, 16), CREAM, { at: [0, 0.32, 0.5], turn: [Math.PI / 2, 0, 0] }), piece(box(0.03, 0.22, 0.04), 0x1a120c, { at: [0.05, 0.38, 0.56], turn: [0, 0, -0.5] }),
        piece(rod(1.05, 0.9, 0.12, 20), 0xc9d3dc, { at: [0, 0.68, 0] }), piece(box(5, 0.5, 2), wood, { at: [0, -0.2, -0.2] }),
        ...Array.from({ length: 8 }, (_, i) => piece(ball(0.27, 1), [0xffd23c, 0xe0402c, 0x5fae3c][i % 3], { at: [(i < 4 ? -1.9 : 1.35) + (i % 4 % 2) * 0.5, 0.25 + Math.floor((i % 4) / 2) * 0.3, 0.2 + (i % 2) * 0.2] })),
      ),
      put(solid(piece(box(0.95, 0.55, 0.04), CREAM), piece(box(0.6, 0.09, 0.05), 0xe0402c, { at: [0, 0.1, 0] }), piece(box(0.4, 0.07, 0.05), 0xe0402c, { at: [0, -0.1, 0] })), [1.05, 1.62, 0.2], [0, 0, -0.14]),
      put(solid(bangus()), [-1.65, 1.9, -0.3], [0, 0.3, 0.05], 0.62), put(solid(bangus()), [1.85, 2.05, -0.7], [0, -0.3, -0.05], 0.55),
    );
    return { rays: [0x4fa87a, 0x62b98b], floor: 0x8f9490, eyes: 'shocked' };
  },
  /** The mark will stay for a week. */
  tsinelas: (me, props) => {
    me.root.position.set(-0.1, 0.62, 0);
    me.body.rotation.z = -0.35;
    me.head.rotation.z = -0.3;
    props.add(
      put(solid(tsinelas()), [0.72, 1.5, 0.35], [0.1, -0.5, 0.9], 1), put(solid(tsinelas()), [-1.6, 0.25, 0.7], [1.45, 0, 0.5], 0.8), put(solid(vendor()), [1.75, 1.5, -1.1], [0, -0.6, 0], 0.78), stars(-0.3, 1.8, 0.4),
      put(bright(...[-0.5, 0, 0.5].map((turn) => piece(box(0.07, 0.36, 0.04), 0xffffff, { at: [Math.sin(-turn) * 0.5, Math.cos(turn) * 0.5, 0], turn: [0, 0, turn] }))), [0.25, 1.75, 0.6], [0, 0, -0.9]),
    );
    return { rays: [0x3fa6d6, 0x55b5e0], eyes: 'dizzy' };
  },
  /** On the hood, next to the horses. */
  traffic: (me, props) => {
    me.root.position.set(0, 1.46, 0.35);
    me.root.scale.set(1.15, 1.05, 0.55);
    me.body.rotation.z = 0.25;
    me.pose.strength = 1;
    props.add(put(solid(jeepney()), [0, 1, -0.7], [0, 0, 0], 1.02), put(solid(trafficCone()), [-1.65, 0.45, 0.5], [0, 0, 0.15], 0.8), put(solid(trafficCone()), [1.7, 0.42, 0.6], [0, 0, -0.9], 0.8),
      solid(piece(box(7, 0.04, 0.2), 0xffc93c, { at: [0, 0.02, 1.3] })), stars(0, 2.3, 0.2));
    return { rays: [0xe89a5a, 0xf2ac6c], floor: 0x4f5157, eyes: 'dizzy' };
  },
  /** An apple for him, too. */
  lechon: (me, props) => {
    onHisBack(me, 0.62);
    props.add(
      put(solid(...Array.from({ length: 9 }, (_, i) => piece(ball(0.5, 1), i % 2 ? 0x5fae3c : 0x86c95a, { at: [-1.6 + i * 0.4, 0.1, (i % 2) * 0.5 - 0.1], size: [1.2, 0.3, 1.6], turn: [0, i, 0] }))), [0, 0.05, 0.1]), put(solid(lechon()), [-0.95, 1.95, -0.7], [0.1, 0.5, 0.08], 0.7),
      solid(piece(rod(0.07, 0.07, 5.4, 8), 0x8fc04a, { at: [0, 0.62, 0], turn: [0, 0, Math.PI / 2] }), piece(ball(0.17, 1), 0xe0402c, { at: [-1.02, 0.75, 0.25] }), piece(ball(0.06, 0), 0x4d9a34, { at: [-1, 0.93, 0.25] })), stars(0.95, 1.4, 0.3, 0.45),
      ...[0xff4f6d, 0xffd23c, 0x3fd0ff, 0x7be86a, 0xff8a2e, 0xc06bff, 0xff4f6d].map((color, i) => put(bright(piece(cone(0.17, 0.4, 3), color, { size: [1, 1, 0.2] })), [-1.9 + i * 0.63, 2.62 - Math.sin((i / 6) * Math.PI) * 0.16, -0.9], [Math.PI, 0, 0])),
    );
    return { rays: [0xc0503a, 0xd0624a], floor: 0x8a5a34, eyes: 'dizzy', skin: 0xd0803a };
  },
  /** Oooh. Aaah. */
  kwitis: (me, props) => {
    me.root.position.set(0, 1.05, 0.2);
    me.pose.strength = 1;
    me.body.rotation.z = -0.2;
    const spark = (x: number, y: number, color: number, size: number) => put(bright(...Array.from({ length: 12 }, (_, i) => piece(cone(0.05, 0.5, 3), i % 2 ? color : 0xfff6c4, { at: [Math.cos(i * Math.PI / 6) * 0.5, Math.sin(i * Math.PI / 6) * 0.5, 0], turn: [0, 0, i * Math.PI / 6 - Math.PI / 2] }))), [x, y, -0.8], [0, 0, 0], size);
    props.add(spark(-1.35, 2, 0xff5a7a, 1), spark(1.45, 1.7, 0x5ae0ff, 1.15), spark(0.1, 1.15, 0xffc83c, 2.4), put(new THREE.Mesh(kwitis(), glow), [1.05, 0.55, 0.4], [0, 0, 0.9], 0.45), put(new THREE.Mesh(kwitis(), glow), [-1.1, 0.5, 0.4], [0, 0, 2.2], 0.42), smoke(0.45, 1.85, 0.1));
    return { rays: [0x3a2a6a, 0x46347c], floor: 0x2c2450, eyes: 'shocked', skin: 0x4a3c44 };
  },
  /** He is the biggest flag of them all. */
  string: (me, props) => {
    me.root.position.set(0, 1.35, 0);
    me.root.rotation.z = Math.PI - 0.25;
    me.pose.strength = 0.5;
    const line = (y: number, tilt: number, seed: number) => put(solid(piece(rod(0.035, 0.035, 6, 5), CREAM, { turn: [0, 0, Math.PI / 2] }), ...Array.from({ length: 13 }, (_, i) => piece(cone(0.17, 0.42, 3), [0xff4f6d, 0xffd23c, 0x3fd0ff, 0x7be86a, 0xff8a2e, 0xc06bff][(i + seed) % 6], { at: [-2.4 + i * 0.4, -0.22, 0], turn: [Math.PI, 0, 0], size: [1, 1, 0.2] }))), [0, y, 0.45], [0, 0, tilt]);
    props.add(line(2.2, 0.04, 0), line(1.35, -0.16, 2), line(0.85, 0.2, 4), stars(0.05, 0.4, 0.4));
    return { rays: [0xe87ab0, 0xf08fc0], floor: 0x6a4a8a, eyes: 'dizzy' };
  },
  /** Now he is on paper too. */
  drawing: (me, props) => {
    me.root.position.set(0.05, 1.15, 0.05);
    me.root.scale.set(1.25, 1.25, 0.12);
    me.pose.strength = 0.6;
    props.add(
      put(solid(piece(box(4, 3, 0.08), 0xfffdf4), ...[-1.1, -0.75, -0.4, -0.05, 0.3, 0.65, 1, 1.3].map((y) => piece(box(4, 0.02, 0.1), 0xb4d4f0, { at: [0, y, 0] })), piece(box(0.03, 3, 0.1), 0xf29a9a, { at: [-1.6, 0, 0] })), [0, 1.2, -0.35], [0, 0, 0.03]),
      put(solid(doodle()), [1.4, 1.75, -0.1], [0, -0.3, 0.1], 0.5), put(solid(paperPlane()), [-1.35, 1.95, 0.1], [0.3, 0.9, 0.2], 0.45),
      ...WAX.slice(0, 4).map((color, i) => put(solid(piece(rod(0.13, 0.13, 1.1, 10), color), piece(cone(0.13, 0.28, 10), color, { at: [0, 0.68, 0] }), piece(rod(0.137, 0.137, 0.07, 10), 0x3a3a48, { at: [0, 0.35, 0] })), [-1.4 + i * 0.95, 0.14, 0.95 + (i % 2) * 0.15], [0, 0.4 + i * 0.7, Math.PI / 2])),
      put(solid(...[0, 1, 2, 3, 4, 5].map((i) => piece(box(0.55, 0.045, 0.03), 0xf2695c, { at: [-0.95 + (i % 2) * 0.12, 0.75 - i * 0.09, -0.26], turn: [0, 0, i % 2 ? 0.45 : -0.45] }))), [0, 0, 0]),
    );
    return { rays: [0xa9dcf6, 0xbde6fa], floor: 0xd9a066, eyes: 'dizzy' };
  },
  /** They have met. */
  echo: (me, props) => {
    me.root.position.set(-0.55, 0.78, 0.1);
    me.root.rotation.y += 0.9;
    me.body.rotation.z = 0.2;
    props.add(put(new THREE.Mesh(echo(), glow), [0.85, 0.98, 0.05], [0, 1.9, -0.2], 0.92), put(new THREE.Mesh(echo(), clearGlow), [1.6, 1.5, -0.7], [0, 1.7, -0.35], 0.75), stars(0.1, 1.95, 0.3),
      put(solid(piece(rod(0.55, 0.55, 0.12, 20), 0xf4ead0, { turn: [Math.PI / 2, 0, 0] }), piece(new THREE.TorusGeometry(0.55, 0.07, 6, 22), GOLD), piece(box(0.05, 0.36, 0.05), 0x2b1c12, { at: [0, 0.15, 0.09] }), piece(box(0.05, 0.28, 0.05), 0x2b1c12, { at: [-0.12, 0.02, 0.09], turn: [0, 0, 1.4] })), [-1.55, 1.95, -0.6], [0, 0.3, 0.15]));
    return { rays: [0xc9a06a, 0xd6b07c], floor: 0x9a7450, eyes: 'dizzy' };
  },
  /** The worker regrets nothing. */
  wrench: (me, props) => {
    onHisBack(me, 0.55);
    props.add(
      put(solid(wrench()), [0.55, 1.55, 0.35], [0, 0, 0.7], 0.72), stars(0.95, 1.05, 0.4, 0.42), put(solid(worker(false)), [-1.15, 1.42, -0.5], [0, 0.45, 0], 0.98),
      put(solid(gear(0.45, PALETTE.brass, 8)), [1.75, 0.45, -0.5], [0, 0, 0.2]),
    );
    return { rays: [0x6aa8b8, 0x80bccb], floor: 0x59626e, eyes: 'dizzy' };
  },
};

export const PICTURED = Object.keys(SCENES) as Cause[];

/** Takes the funny picture of how a flight ended. */
export class Portrait {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(27, 4 / 3, 0.1, 60);
  private readonly me = new Chicken();
  private readonly props = new THREE.Group();
  private readonly face = new THREE.Group();
  private readonly skin = new THREE.MeshLambertMaterial({ flatShading: true, side: THREE.DoubleSide });
  private readonly rays: THREE.MeshBasicMaterial[] = [];
  private readonly floor = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 0.2, 28), new THREE.MeshLambertMaterial());
  private readonly shade = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20), new THREE.MeshBasicMaterial({ color: 0x2b1c12, transparent: true, opacity: 0.25 }));

  constructor() {
    for (const odd of [0, 1]) {
      const corners = Array.from({ length: 12 }, (_, i) => [0, 0.04].flatMap(() => {
        const [a, b] = [i * 2 + odd, i * 2 + odd + 1].map((n) => (n / 24) * Math.PI * 2 + 0.1);
        return [0, 0, 0, Math.cos(a) * 14, Math.sin(a) * 14, 0, Math.cos(b) * 14, Math.sin(b) * 14, 0];
      })).flat();
      const shape = new THREE.BufferGeometry();
      shape.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
      const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
      this.rays.push(material);
      this.scene.add(put(new THREE.Mesh(shape, material), [0, 1.2, -7]));
    }
    const sun = new THREE.DirectionalLight(0xfff2dc, 2.4);
    sun.position.set(-3, 5, 6);
    this.floor.position.y = -0.1;
    this.shade.rotation.x = -Math.PI / 2;
    this.shade.position.y = 0.012;
    this.scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xd9b08a, 1.9), this.floor, this.shade, this.me.root, this.props);
    this.camera.position.set(0, 1.45, 6.1);
    this.camera.lookAt(0, 1.14, 0);
  }

  /** Big eyes, and his tongue out. */
  private grimace(eyes: Eyes): void {
    discard(this.face);
    if (eyes === 'none') return;
    const DARK = 0x1a120c;
    this.face.add(bright(
      ...[-1, 1].flatMap((side) => [
        piece(ball(eyes === 'shocked' ? 0.165 : 0.145, 2), 0xffffff, { at: [side * 0.145, 0.1, -0.17] }),
        ...(eyes === 'shocked'
          ? [piece(ball(0.05, 1), DARK, { at: [side * 0.13 + 0.015, 0.11, -0.32] })]
          : [-1, 1].map((way) => piece(box(0.035, 0.19, 0.02), DARK, { at: [side * 0.15, 0.1, -0.32], turn: [0, 0, way * Math.PI / 4] }))),
      ]),
      piece(ball(0.07, 1), 0xff7a94, { at: [0.05, -0.17, -0.36], size: [0.8, 1.7, 0.45], turn: [0.25, 0, 0.3] }),
    ));
  }

  /** Draws the picture with the game's own renderer, and copies it to `canvas`. The next frame of the game covers it up. */
  take(cause: Cause, renderer: THREE.WebGLRenderer, canvas: HTMLCanvasElement, kit: Kit, looks: Looks): void {
    const { me, props, face, scene, camera } = this;
    me.wear(kit, looks);
    me.reset();
    // His gear is somewhere in the river by now.
    me.equipped = false;
    me.root.position.set(0, STAND, 0);
    me.root.rotation.set(0, Math.PI, 0);
    me.root.scale.setScalar(1.12);
    me.head.add(face);
    const extras = new Set(me.body.children);
    const { rays, floor, eyes, skin } = SCENES[cause](me, props);
    // Long enough for him to take up the pose.
    for (let i = 0; i < 12; i++) me.update(0.1);
    this.grimace(eyes);
    this.rays.forEach((ray, i) => ray.color.setHex(rays[i]));
    this.floor.visible = this.shade.visible = floor !== undefined;
    if (floor !== undefined) this.floor.material.color.setHex(floor);
    const painted: THREE.Mesh[] = [];
    if (skin !== undefined) {
      this.skin.color.setHex(skin);
      me.root.traverse((part) => {
        if (part instanceof THREE.Mesh && part.material === paint) painted.push(part);
      });
      for (const part of painted) part.material = this.skin;
    }

    const bent = bend.value.clone();
    bend.value.set(0, 0);
    // As sharp as the game's own canvas allows.
    const { width: across, height: down } = renderer.domElement;
    const width = Math.floor(Math.min(canvas.width, across, down * (canvas.width / canvas.height)));
    const height = Math.floor(width * (canvas.height / canvas.width));
    const ratio = renderer.getPixelRatio();
    const size = renderer.getSize(new THREE.Vector2());
    renderer.setViewport(0, 0, width / ratio, height / ratio);
    renderer.render(scene, camera);
    canvas.getContext('2d')!.drawImage(renderer.domElement, 0, down - height, width, height, 0, 0, canvas.width, canvas.height);
    renderer.setViewport(0, 0, size.x, size.y);
    bend.value.copy(bent);

    for (const part of painted) part.material = paint;
    for (const extra of [...me.body.children]) {
      if (extras.has(extra)) continue;
      me.body.remove(extra);
      if (extra instanceof THREE.Mesh) extra.geometry.dispose();
    }
    discard(props);
  }
}
