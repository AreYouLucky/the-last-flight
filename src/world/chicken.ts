import * as THREE from 'three';
import { type Kit, TRIM_COLORS } from '../flight/equipment.ts';
import { FIRST_LOOKS, type Looks, type Pattern, wareIn } from '../flight/looks.ts';
import { PALETTE, ghost, paint, ball, box, clamp, cone, damp, hash, piece, rod, smooth, solid } from './shapes.ts';
import { rockets } from './pickups.ts';
import { Wings, discard } from './wings.ts';

const { feather, featherShade, comb, beak, dark, brass, wood, woodDark, woodLight } = PALETTE;

/** Which colour of a pattern goes on one small face of his feathers, or null for the colour below it. */
function patterned(pattern: Pattern, colors: readonly THREE.Color[], face: number, x: number, y: number, z: number, below: THREE.Color): THREE.Color | null {
  switch (pattern) {
    case 'spots': return Math.sin(x * 11 + 1) + Math.sin(y * 13) + Math.sin(z * 10 + 2) > 0.75 ? colors[0] : null;
    case 'stripes': return Math.sin(z * 26 + Math.abs(x) * 7) > 0.35 ? colors[0] : null;
    case 'fade': return below.clone().lerp(colors[0], clamp(0.35 - y * 2.4, 0, 1));
    case 'stars': return hash(face, 7) > 0.86 ? colors[0] : null;
    case 'bands': return colors[Math.floor(clamp((z + 0.6) / 1.25, 0, 0.999) * colors.length)];
  }
}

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
  private readonly armor = new THREE.Group();
  readonly part = new THREE.Group();
  /** A hat from the shop. */
  private readonly hat = new THREE.Group();
  /** The parts with feathers, and which of their corners are light and which are dark. */
  private readonly plumage: { color: THREE.BufferAttribute; place: THREE.BufferAttribute; light: number[]; shade: number[] }[] = [];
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
    this.head.add(this.comb, this.headgear, this.hat);
    this.body.add(this.head, this.tail, this.armor, this.part, this.rockets);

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
    this.findPlumage();
  }

  private findPlumage(): void {
    const [light, shade] = [feather, featherShade].map((color) => new THREE.Color(color));
    this.body.traverse((part) => {
      const color = part instanceof THREE.Mesh ? part.geometry.getAttribute('color') : undefined;
      if (!(color instanceof THREE.BufferAttribute)) return;
      const cornersLike = ({ r, g, b }: THREE.Color) => Array.from({ length: color.count }, (_, i) => i)
        .filter((i) => Math.abs(color.getX(i) - r) + Math.abs(color.getY(i) - g) + Math.abs(color.getZ(i) - b) < 0.001);
      const place = (part as THREE.Mesh).geometry.getAttribute('position') as THREE.BufferAttribute;
      const found = { color, place, light: cornersLike(light), shade: cornersLike(shade) };
      if (found.light.length + found.shade.length > 0) this.plumage.push(found);
    });
  }

  private dye([light, shade, ...others]: readonly number[], pattern?: Pattern): void {
    // Bands show every colour, the others only the ones on top.
    const extra = (pattern === 'bands' ? [light, ...others] : others).map((color) => new THREE.Color(color));
    for (const part of this.plumage) {
      for (const [corners, value] of [[part.light, light], [part.shade, shade]] as const) {
        const plain = new THREE.Color(value);
        for (const i of corners) {
          // Three corners make a face, which has one colour.
          const face = Math.floor(i / 3);
          const middle = (get: 'getX' | 'getY' | 'getZ') => (part.place[get](face * 3) + part.place[get](face * 3 + 1) + part.place[get](face * 3 + 2)) / 3;
          const { r, g, b } = (pattern && patterned(pattern, extra, face, middle('getX'), middle('getY'), middle('getZ'), plain)) ?? plain;
          part.color.setXYZ(i, r, g, b);
        }
      }
      part.color.needsUpdate = true;
    }
  }

  /** Before he builds the wings he only has his own, and no gear. */
  set equipped(on: boolean) {
    this.wings.group.visible = on;
    this.headgear.visible = on;
    this.tail.visible = on;
    this.armor.visible = this.part.visible = on;
  }

  /** Makes him see-through, for a clone. Call it after `wear`. */
  fade(): void {
    this.root.traverse((part) => {
      if (part instanceof THREE.Mesh && part.material === paint) part.material = ghost;
      part.castShadow = false;
    });
  }

  /** Puts on the equipment he has picked, and what he bought in the shop. */
  wear(kit: Kit, looks: Looks = FIRST_LOOKS): void {
    this.wings.fit(kit);
    const { colors, pattern } = wareIn('feathers', looks.feathers);
    this.dye(colors, pattern);
    this.wearHat(looks.hat);
    this.wearHeadgear(kit.head, !['none', 'halo'].includes(looks.hat));
    this.wearTail(kit.tail, TRIM_COLORS[kit.trim]);
    this.wearArmor(kit.armor, kit.levels[kit.armor] ?? 1);
    this.wearPart(kit.part);
  }

  /** A rare part shines on his back. */
  private wearPart(part: string): void {
    discard(this.part);
    if (part === 'plain') return;
    const shapes: Record<string, () => THREE.BufferGeometry[]> = {
      phoenix: () => [-0.3, 0, 0.3].map((turn, i) => piece(ball(0.1, 1), i === 1 ? 0xffd23c : 0xff6a1f, { at: [turn * 0.5, 0.62 - Math.abs(turn) * 0.25, 0.02], size: [0.7, 2.6, 0.35], turn: [0.35, 0, -turn * 1.6] })),
      rivet: () => [-0.22, 0, 0.22].flatMap((x) => [piece(ball(0.075, 1), 0xdfe9f2, { at: [x, 0.5 - Math.abs(x) * 0.35, 0.05] }), piece(ball(0.04, 0), 0x58b4ff, { at: [x, 0.56 - Math.abs(x) * 0.35, 0.05] })]),
      silk: () => [piece(new THREE.TorusGeometry(0.3, 0.07, 6, 16), 0xd6c8ff, { at: [0, 0.2, -0.36], turn: [0.5, 0, 0] }), ...[-0.12, 0.12].map((x) => piece(box(0.14, 0.04, 0.75), 0xefe8ff, { at: [x, 0.47, 0.15], turn: [-0.12, x * 2, 0] }))],
      spring: () => [0, 1, 2, 3].map((i) => piece(new THREE.TorusGeometry(0.13, 0.032, 5, 12), i % 2 ? 0xf2b632 : 0xffe07a, { at: [0, 0.48 + i * 0.075, 0.02], turn: [Math.PI / 2 + 0.2, 0, 0] })),
      crystal: () => [piece(ball(0.17, 0), 0x7dfcff, { at: [0, 0.6, 0.02], size: [0.75, 1.5, 0.75] }), piece(ball(0.09, 0), 0xffffff, { at: [0.03, 0.66, -0.05], size: [0.6, 1.4, 0.6] }), piece(rod(0.14, 0.18, 0.1, 8), brass, { at: [0, 0.44, 0.02] })],
    };
    const make = shapes[part];
    if (make) this.part.add(solid(...make()));
  }

  /** Around his chest and back, with a brass stud for each level. */
  private wearArmor(armor: string, level: number): void {
    discard(this.armor);
    if (armor === 'none') return;
    const [plate, edge] = { padded: [0xb5563a, 0x7d3320], iron: [0x93a3b3, 0x5d6b7a], scale: [0x1f9a6d, 0x0f5f49] }[armor] ?? [brass, wood];
    const middle = -0.1;
    const around = (z: number, angle: number, out = 1) => {
      const wide = Math.sqrt(Math.max(0.05, 1 - (z / 0.6) ** 2));
      return [Math.sin(angle) * 0.46 * wide * out, Math.cos(angle) * 0.45 * wide * out, z] as [number, number, number];
    };
    const parts = [
      piece(ball(0.475, 2), plate, { at: [0, -0.005, middle], size: [0.96, 0.93, 0.86] }),
      ...[-0.2, 0.17].map((z) => piece(new THREE.TorusGeometry(z < 0 ? 0.405 : 0.425, 0.035, 6, 18), edge, { at: [0, 0, z] })),
    ];
    if (armor === 'padded') {
      for (let i = 0; i < 8; i++) parts.push(piece(box(0.025, 0.03, 0.36), edge, { at: around(middle, (i / 8) * Math.PI * 2, 1.0), turn: [0, 0, -(i / 8) * Math.PI * 2] }));
    } else if (armor === 'iron') {
      parts.push(
        piece(box(0.09, 0.05, 0.42), edge, { at: [0, 0.445, middle] }),
        ...[-1, 1].map((side) => piece(ball(0.17, 1), plate, { at: [side * 0.38, 0.22, middle], size: [1, 0.8, 1.2] })),
      );
    } else {
      // Rows of scales that point backwards.
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 9; i++) {
          const angle = ((i + (row % 2) / 2) / 9) * Math.PI * 2;
          parts.push(piece(cone(0.1, 0.2, 4), row % 2 ? plate : 0x37c48d, { at: around(-0.24 + row * 0.15, angle, 1.0), turn: [Math.PI / 2 - 0.25, 0, -angle], size: [1, 1, 0.5] }));
        }
      }
      parts.push(...[0, 1, 2].map((i) => piece(cone(0.06, 0.2, 4), 0xf2b648, { at: [0, 0.52 - i * 0.02, -0.24 + i * 0.17], turn: [0.5, 0, 0] })));
    }
    for (let i = 0; i < level; i++) parts.push(piece(ball(0.04, 1), brass, { at: around(0.17, (i - (level - 1) / 2) * 0.32, 1.04) }));
    this.armor.add(solid(...parts));
  }

  private wearHat(hat: string): void {
    discard(this.hat);
    const around = (count: number, far: number) => Array.from({ length: count }, (_, i) => (i / count) * Math.PI * 2)
      .map((angle) => [Math.cos(angle) * far, Math.sin(angle) * far] as const);
    if (hat === 'straw') {
      this.hat.add(solid(
        piece(rod(0.42, 0.45, 0.035, 12), 0xe8c46a, { at: [0, 0.18, 0.02], turn: [0.1, 0, 0] }),
        piece(ball(0.25, 1), 0xf2d583, { at: [0, 0.2, 0.02], size: [1, 0.85, 1] }),
        piece(rod(0.258, 0.262, 0.06, 12), comb, { at: [0, 0.225, 0.02] }),
      ));
    } else if (hat === 'party') {
      this.hat.add(solid(
        piece(cone(0.2, 0.52, 10), 0xff5fa8, { at: [0, 0.46, 0], turn: [0.08, 0, 0] }),
        ...[0.32, 0.45].map((y, i) => piece(rod(0.13 - i * 0.05, 0.15 - i * 0.05, 0.05, 10), 0xffe45c, { at: [0, y, 0.01] })),
        piece(ball(0.075, 1), 0x58e6ff, { at: [0, 0.74, 0.02] }),
      ));
    } else if (hat === 'viking') {
      this.hat.add(solid(
        piece(ball(0.275, 1), 0x9aa7b4, { at: [0, 0.15, 0.01], size: [1, 0.95, 1] }),
        piece(rod(0.285, 0.285, 0.06, 12), brass, { at: [0, 0.15, 0.01] }),
        ...[-1, 1].flatMap((side) => [
          piece(cone(0.085, 0.26, 6), 0xfff4dc, { at: [side * 0.34, 0.28, 0], turn: [0, 0, -side * 1.1] }),
          piece(cone(0.06, 0.28, 6), 0xfff4dc, { at: [side * 0.43, 0.42, 0], turn: [0, 0, -side * 0.15] }),
        ]),
      ));
    } else if (hat === 'top') {
      this.hat.add(solid(
        piece(rod(0.35, 0.35, 0.03, 14), dark, { at: [0, 0.2, 0] }),
        piece(rod(0.23, 0.2, 0.4, 14), dark, { at: [0, 0.4, 0] }),
        piece(rod(0.208, 0.205, 0.08, 14), comb, { at: [0, 0.26, 0] }),
      ));
    } else if (hat === 'chef') {
      this.hat.add(solid(
        piece(rod(0.23, 0.22, 0.2, 12), 0xffffff, { at: [0, 0.27, 0] }),
        ...around(6, 0.15).map(([x, z]) => piece(ball(0.15, 1), 0xf4f6fa, { at: [x, 0.44, z] })),
        piece(ball(0.17, 1), 0xffffff, { at: [0, 0.52, 0] }),
      ));
    } else if (hat === 'cowboy') {
      this.hat.add(solid(
        piece(rod(0.42, 0.42, 0.035, 14), 0x9a6234, { at: [0, 0.19, 0], size: [0.85, 1, 1.15] }),
        ...[-1, 1].map((side) => piece(box(0.05, 0.14, 0.62), 0x9a6234, { at: [side * 0.36, 0.25, 0], turn: [0, 0, side * -0.35] })),
        piece(rod(0.17, 0.235, 0.28, 10), 0xb0733f, { at: [0, 0.33, 0], size: [0.9, 1, 1.1] }),
        piece(rod(0.232, 0.24, 0.05, 10), 0x4a2c18, { at: [0, 0.23, 0], size: [0.92, 1, 1.12] }),
        piece(ball(0.045, 0), brass, { at: [0, 0.24, -0.26] }),
      ));
    } else if (hat === 'santa') {
      this.hat.add(solid(
        piece(new THREE.TorusGeometry(0.22, 0.065, 6, 14), 0xffffff, { at: [0, 0.18, 0.01], turn: [Math.PI / 2, 0, 0] }),
        piece(cone(0.225, 0.34, 10), 0xd8262c, { at: [0, 0.34, 0.03], turn: [0.2, 0, 0] }),
        piece(cone(0.12, 0.3, 8), 0xb81c22, { at: [0.07, 0.45, 0.17], turn: [1.35, 0, -0.35] }),
        piece(ball(0.08, 1), 0xffffff, { at: [0.12, 0.45, 0.33] }),
      ));
    } else if (hat === 'pirate') {
      this.hat.add(solid(
        piece(ball(0.25, 1), 0x2b2836, { at: [0, 0.2, 0.02], size: [1, 0.85, 1] }),
        // The brim, turned up at the front and the back.
        ...[-1, 1].map((side) => piece(rod(0.4, 0.33, 0.26, 3), 0x363246, { at: [0, 0.3, side * 0.17 + 0.02], turn: [side * 0.25, Math.PI, 0], size: [1.15, 1, 0.14] })),
        piece(ball(0.07, 1), 0xffffff, { at: [0, 0.35, 0.265] }),
        piece(ball(0.07, 1), 0xffffff, { at: [0, 0.35, -0.225] }),
        ...[-1, 1].flatMap((side) => [-0.225, 0.265].map((z) => piece(box(0.2, 0.025, 0.025), 0xffffff, { at: [0, 0.28, z], turn: [0, 0, side * 0.5] }))),
      ));
    } else if (hat === 'wizard') {
      this.hat.add(solid(
        piece(rod(0.42, 0.44, 0.03, 14), 0x4a35a8, { at: [0, 0.19, 0], turn: [0.08, 0, 0] }),
        piece(cone(0.235, 0.5, 10), 0x5a42c4, { at: [0, 0.42, 0.01], turn: [0.1, 0, 0] }),
        piece(cone(0.1, 0.32, 8), 0x5a42c4, { at: [0, 0.69, 0.11], turn: [0.75, 0, 0] }),
        piece(rod(0.225, 0.238, 0.06, 12), 0xffcf3a, { at: [0, 0.24, 0] }),
        ...around(5, 0.18).map(([x, z], i) => piece(ball(0.035, 0), 0xffe98a, { at: [x * (1 - (i % 2) * 0.35), 0.35 + (i % 2) * 0.12, z * (1 - (i % 2) * 0.35) + 0.02] })),
      ));
    } else if (hat === 'alien') {
      this.hat.add(solid(
        piece(new THREE.TorusGeometry(0.235, 0.03, 5, 16), 0xaebccd, { at: [0, 0.14, 0], turn: [Math.PI / 2, 0, 0] }),
        ...[-1, 1].flatMap((side) => [
          piece(rod(0.02, 0.026, 0.42, 5), 0x7ddc5a, { at: [side * 0.18, 0.36, 0], turn: [0, 0, side * -0.32] }),
          piece(ball(0.085, 1), 0xb6ff5a, { at: [side * 0.255, 0.59, 0] }),
        ]),
      ));
    } else if (hat === 'dragon') {
      this.hat.add(solid(
        piece(ball(0.27, 1), 0xc0281f, { at: [0, 0.12, 0.03], size: [1, 0.95, 1] }),
        ...[-1, 1].flatMap((side) => [
          piece(cone(0.075, 0.36, 6), 0xf2b648, { at: [side * 0.17, 0.42, 0.06], turn: [0.35, 0, side * -0.4] }),
          piece(cone(0.05, 0.24, 5), 0xf2b648, { at: [side * 0.26, 0.26, 0.12], turn: [0.6, 0, side * -1] }),
        ]),
        ...[0, 1, 2].map((i) => piece(cone(0.06, 0.18, 4), 0xff7a2f, { at: [0, 0.42 - i * 0.09, 0.02 + i * 0.12], turn: [0.4 + i * 0.4, 0, 0] })),
      ));
    } else if (hat === 'halo') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 8, 24), new THREE.MeshBasicMaterial({ color: 0xffeb8a }));
      ring.position.y = 0.52;
      ring.rotation.x = Math.PI / 2 - 0.12;
      this.hat.add(ring);
    } else if (hat === 'crown') {
      this.hat.add(solid(
        piece(rod(0.245, 0.225, 0.13, 10), 0xffcf3a, { at: [0, 0.26, 0] }),
        ...around(7, 0.225).map(([x, z]) => piece(cone(0.065, 0.2, 4), 0xffcf3a, { at: [x, 0.4, z] })),
        ...around(7, 0.24).map(([x, z], i) => piece(ball(0.036, 0), [0xff4a5a, 0x58e6ff, 0x7dffb8][i % 3], { at: [x, 0.27, z] })),
      ));
    }
  }

  private wearHeadgear(head: string, covered: boolean): void {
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
    } else if (head === 'rainhat' && covered) {
      // Only its cord shows under another hat.
      this.headgear.add(solid(piece(new THREE.TorusGeometry(0.25, 0.035, 5, 14), 0xf2c230, { at: [0, 0.1, 0], turn: [Math.PI / 2 + 0.2, 0, 0] })));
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
    // A hat hides his comb.
    this.comb.visible = head !== 'rainhat' && !covered;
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
