import * as THREE from 'three';
import { PALETTE, ball, box, gear, piece, rod, solid } from './shapes.ts';
import { Wings } from './wings.ts';

const { wood, woodDark, woodLight, brass, canvas, patch } = PALETTE;

/** The corner of the barn where he builds the wings. */
export class Workshop {
  readonly group = new THREE.Group();
  /** The pair being built, on its stand. */
  readonly wings = new Wings();
  private readonly wheels: THREE.Mesh[] = [];
  private readonly lantern = new THREE.PointLight(0xffd9a8, 21, 14, 1.5);

  constructor() {
    const planks = (count: number, make: (i: number, tone: number) => THREE.BufferGeometry) =>
      Array.from({ length: count }, (_, i) => make(i, [wood, 0x94602f, 0x8a5930][i % 3]));

    this.group.add(
      solid(
        ...planks(30, (i, tone) => piece(box(0.58, 0.1, 9), tone, { at: [i * 0.6 - 8.7, -0.05, 1] })),
        ...planks(30, (i, tone) => piece(box(0.58, 7, 0.1), tone, { at: [i * 0.6 - 8.7, 3.5, -1.9] })),
        ...[-8, -4, 0, 4, 8].map((x) => piece(box(0.24, 7, 0.2), woodDark, { at: [x, 3.5, -1.78] })),
        piece(box(18, 0.24, 0.24), woodDark, { at: [0, 4.3, -1.74] }),
      ),
      // Workbench.
      solid(
        piece(box(2.7, 0.12, 1.05), woodLight, { at: [0.95, 0.86, -0.6] }),
        ...[-0.25, 2.15].flatMap((x) => [-1, -0.2].map((z) => piece(box(0.13, 0.82, 0.13), woodDark, { at: [x, 0.41, z] }))),
        piece(box(2.4, 0.08, 0.7), wood, { at: [0.95, 0.28, -0.6] }),
        piece(rod(0.05, 0.05, 1.05), woodDark, { at: [0.95, 1.4, -0.85] }),
        // Jar of brushes, a mallet and offcuts.
        piece(rod(0.1, 0.09, 0.22, 9), patch, { at: [2.05, 1.03, -0.8] }),
        ...[-0.2, 0.05, 0.25].map((lean) => piece(rod(0.014, 0.014, 0.36, 4), woodLight, { at: [2.05 + lean * 0.3, 1.22, -0.8], turn: [0, 0, -lean] })),
        piece(box(0.26, 0.14, 0.14), woodDark, { at: [1.75, 0.99, -0.3], turn: [0, 0.5, 0] }),
        piece(box(0.05, 0.05, 0.4), wood, { at: [1.85, 0.97, -0.13], turn: [0, 0.5, 0] }),
        piece(box(0.5, 0.05, 0.1), wood, { at: [0.1, 0.95, -0.25], turn: [0, 0.3, 0] }),
      ),
      // The plan on the wall: a pair of wings.
      solid(
        piece(box(1.7, 1.1, 0.03), 0x2f6f8f, { at: [-1.75, 2.75, -1.7], turn: [0, 0, 0.03] }),
        ...[-1, 1].flatMap((side) => [
          piece(box(0.66, 0.025, 0.02), canvas, { at: [-1.75 + side * 0.38, 2.92, -1.67], turn: [0, 0, side * 0.22] }),
          piece(box(0.6, 0.02, 0.02), canvas, { at: [-1.75 + side * 0.36, 2.68, -1.67], turn: [0, 0, side * 0.42] }),
          ...[0.2, 0.42, 0.62].map((x) => piece(box(0.02, 0.24, 0.02), canvas, { at: [-1.75 + side * x, 2.8 + x * 0.17, -1.67] })),
        ]),
        piece(rod(0.1, 0.1, 0.02, 12), canvas, { at: [-1.75, 2.78, -1.67], turn: [Math.PI / 2, 0, 0] }),
        ...[-1, 1].map((side) => piece(ball(0.035), brass, { at: [-1.75 + side * 0.78, 3.22, -1.66] })),
      ),
    );

    for (const [x, y, size, color] of [[2.7, 3.35, 0.42, brass], [3.32, 3.0, 0.3, woodLight], [2.55, 2.68, 0.24, patch]] as const) {
      const wheel = solid(gear(size, color, 10));
      wheel.position.set(x, y, -1.66);
      this.wheels.push(wheel);
      this.group.add(wheel);
    }

    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe3a3, fog: false }));
    glow.position.set(0.1, 3.3, -0.1);
    this.lantern.position.set(0.1, 3.1, 0.7);
    this.lantern.castShadow = true;
    this.lantern.shadow.bias = -0.004;
    this.group.add(
      glow,
      this.lantern,
      solid(
        piece(rod(0.02, 0.02, 2.4, 4), woodDark, { at: [0.1, 4.7, -0.1] }),
        piece(rod(0.05, 0.19, 0.12, 8), brass, { at: [0.1, 3.47, -0.1] }),
        piece(rod(0.15, 0.15, 0.05, 8), brass, { at: [0.1, 3.15, -0.1] }),
      ),
    );

    // Tipped up towards the camera, so their shape is easy to see.
    this.wings.group.position.set(0.95, 2, -0.75);
    this.wings.group.rotation.x = 1.05;
    this.wings.group.scale.setScalar(0.72);
    this.group.add(this.wings.group);
    this.group.visible = false;
  }

  update(dt: number, time: number): void {
    this.wheels.forEach((wheel, i) => {
      wheel.rotation.z += (dt * (i % 2 === 0 ? 0.5 : -0.7) * 0.42) / 0.3;
    });
    this.lantern.intensity = 21 + Math.sin(time * 9) * 1.2 + Math.sin(time * 23) * 0.8;
  }
}
