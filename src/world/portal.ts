import * as THREE from 'three';
import type { Obstacle } from '../flight/course.ts';
import type { Pickup } from '../flight/pickups.ts';
import { type Portal, type Realm, type Twist, hintOf, isRisky } from '../flight/portals.ts';
import { ball, bendable, clamp, join, piece } from './shapes.ts';

/** The colour of the portal to each world, and of the way back. */
const REALM_COLORS: Record<Realm, number> = {
  underworld: 0xff4a22, olympus: 0xffce4a, space: 0xa06bff, machine: 0x2fd0b8, kitchen: 0xff9a4a, palengke: 0x4fd06a, edsa: 0xf2b632, fiesta: 0xff5fc0, nest: 0x9ad4f6, glitch: 0xff3df0, past: 0x6f9dff,
};
const TWIST_COLORS: Record<Twist, number> = { gold: 0xffc21f, red: 0xff1f2a, mirror: 0xd4e6f6, upside: 0x7dff6a, time: 0x6f9dff, glitch: 0xff3df0 };
export const colorOf = ({ realm, twist }: { realm: Realm; twist?: Twist }): number => (twist ? TWIST_COLORS[twist] : REALM_COLORS[realm]);
const GUN_COLOR = 0xff8a1f;
export const HOME_COLOR = 0x6fd6ff;

const SIZE = 2.7;
/** A portal can be seen from this far. */
const SEEN = 230;

/** A disc with bright arms that wind towards the middle, one unit big. */
function swirl(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const [rings, parts] = [9, 48];
  const corner = (ring: number, part: number) => {
    const r = ring / rings;
    const angle = (part / parts) * Math.PI * 2;
    const wave = Math.sin(angle * 4 + r * 9);
    // Bright in the middle and on the arms, dark in between.
    const shade = clamp(0.32 + 0.42 * wave + 0.75 * (1 - r) ** 2, 0.14, 1);
    positions.push(Math.cos(angle) * r, Math.sin(angle) * r, 0);
    colors.push(shade, shade, shade);
  };
  for (let ring = 0; ring < rings; ring++) {
    for (let part = 0; part < parts; part++) {
      for (const [r, p] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) corner(ring + r, part + p);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

/** The world he is in, and where he came through and gets back. */
export interface Journey {
  realm: Realm;
  twist?: Twist;
  from: number;
  until: number;
  x: number;
  y: number;
}

/** The rings he flies through behind a portal, and those that lead to the way back. */
const RINGS = [...Array.from({ length: 11 }, (_, i) => 5 + i * 7), ...Array.from({ length: 7 }, (_, i) => -8 - i * 7)];

/** What is behind a door, on a small sign above it: green for a safe one, and red for a risky one. */
function signOf(portal: Portal): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [512, 160];
  const draw = canvas.getContext('2d')!;
  const risky = isRisky(portal);
  draw.fillStyle = '#fff4dc';
  draw.roundRect(4, 4, 504, 152, 44);
  draw.fill();
  draw.fillStyle = risky ? '#b3261a' : '#2f7a4d';
  draw.beginPath();
  draw.roundRect(14, 14, 484, 132, 36);
  draw.fill();
  draw.fillStyle = '#fff4dc';
  draw.textAlign = 'center';
  draw.font = "76px Caprasimo, serif";
  draw.fillText(hintOf(portal), 256, 82, 450);
  draw.font = "44px Caprasimo, serif";
  draw.globalAlpha = 0.85;
  draw.fillText(risky ? 'Risky' : 'Safe', 256, 130, 450);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Something to fly through. */
interface Seen {
  at: number;
  x: number;
  y: number;
  color: number;
  size: number;
  portal?: Portal;
}

/** One portal. */
class Door {
  readonly door = new THREE.Group();
  private readonly colors: THREE.MeshBasicMaterial[] = [];
  private readonly core: THREE.Mesh;
  private readonly sparks: THREE.Mesh;
  private readonly sign = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 0.7).translate(0, 1.72, 0.1), bendable(new THREE.MeshBasicMaterial({ transparent: true, fog: false })));
  private shown: Portal | undefined;

  constructor() {
    const glow = (settings: THREE.MeshBasicMaterialParameters = {}) => {
      const material = bendable(new THREE.MeshBasicMaterial({ fog: false, side: THREE.DoubleSide, ...settings }));
      this.colors.push(material);
      return material;
    };
    const mesh = (shape: THREE.BufferGeometry, material: THREE.Material) => {
      const made = new THREE.Mesh(shape, material);
      made.frustumCulled = false;
      this.door.add(made);
      return made;
    };
    this.core = mesh(swirl(), glow({ vertexColors: true, transparent: true, opacity: 0.94 }));
    mesh(new THREE.TorusGeometry(1, 0.075, 8, 48), glow());
    mesh(new THREE.TorusGeometry(1.1, 0.026, 6, 48), bendable(new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })));
    this.sparks = mesh(join(...Array.from({ length: 9 }, (_, i) => {
      const angle = (i / 9) * Math.PI * 2;
      const far = 1.16 + (i % 3) * 0.09;
      return piece(ball(0.035 + (i % 3) * 0.014, 0), 0xffffff, { at: [Math.cos(angle) * far, Math.sin(angle) * far, 0.05] });
    })), glow());
    this.sign.frustumCulled = false;
    this.door.add(this.sign);
  }

  update(seen: Seen | undefined, at: number, time: number, open = clamp((SEEN - ((seen?.at ?? 0) - at)) / 60, 0.02, 1)): void {
    this.door.visible = seen !== undefined && seen.at - at < SEEN && seen.at > at - 3;
    if (!seen || !this.door.visible) return;
    // It opens while he comes closer.
    this.door.position.set(seen.x, seen.y, at - seen.at);
    this.door.scale.setScalar(SIZE * seen.size * open * (1 + Math.sin(time * 4) * 0.035));
    this.core.rotation.z = -time * 2.2;
    this.sparks.rotation.z = time * 1.5;
    for (const material of this.colors) material.color.setHex(seen.color);
    this.sign.visible = seen.portal !== undefined;
    if (!seen.portal || seen.portal === this.shown) return;
    this.shown = seen.portal;
    this.sign.material.map?.dispose();
    this.sign.material.map = signOf(seen.portal);
    this.sign.material.needsUpdate = true;
  }
}

/** Draws the portals, and the rings behind them. */
export class PortalView {
  readonly group = new THREE.Group();
  /** The one on the left, or the way back, and the one on the right. */
  private readonly doors = [new Door(), new Door()];
  /** What his portal gun opened. */
  private readonly shot = new Door();
  private readonly rings: THREE.InstancedMesh;

  constructor() {
    this.rings = new THREE.InstancedMesh(
      new THREE.TorusGeometry(1, 0.022, 6, 40),
      bendable(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, fog: false, depthWrite: false })), RINGS.length,
    );
    this.rings.frustumCulled = false;
    this.group.add(...[...this.doors, this.shot].map(({ door }) => door), this.rings);
  }

  /** `gun` is the door of his portal gun: `share` is how far it has opened. */
  update(obstacles: readonly Obstacle[], pickups: readonly Pickup[], journey: Journey | null, at: number, time: number, gun: { x: number; y: number; share: number } | null = null): void {
    const back = obstacles.find((obstacle) => obstacle.portal);
    const seen: Seen[] = back ? [{ at: back.at, x: back.path.x, y: back.path.y, color: HOME_COLOR, size: 1.3 }]
      : pickups.filter((pickup) => pickup.portal).slice(0, 2).map(({ at: place, x, y, portal }) => ({ at: place, x, y, color: colorOf(portal!), size: 1, portal }));
    this.doors.forEach((door, i) => door.update(seen[i], at, time));
    this.shot.update(gun ? { at: at + 1 + (1 - gun.share) * 16, x: gun.x, y: gun.y, color: GUN_COLOR, size: 0.95 } : undefined, at, time, clamp((gun?.share ?? 0) * 2.5, 0.02, 1));

    this.rings.visible = journey !== null;
    if (!journey) return;
    this.rings.count = 0;
    RINGS.forEach((place, i) => {
      const z = at - (place > 0 ? journey.from + place : journey.until + place);
      if (z > 9 || z < -170) return;
      dummy.position.set(journey.x, journey.y, z);
      dummy.rotation.z = time + i;
      dummy.scale.setScalar(place > 0 ? 4.4 + i * 0.35 : 4.6 + Math.sin(time * 5 + place) * 0.2);
      dummy.updateMatrix();
      this.rings.setMatrixAt(this.rings.count, dummy.matrix);
      this.rings.setColorAt(this.rings.count++, color.setHex(place < 0 ? HOME_COLOR : i % 2 ? 0xffffff : colorOf(journey)));
    });
    this.rings.instanceMatrix.needsUpdate = true;
    if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
  }
}

const dummy = new THREE.Object3D();
const color = new THREE.Color();
