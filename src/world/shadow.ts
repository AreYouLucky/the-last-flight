import * as THREE from 'three';
import { bendable } from './shapes.ts';

/** Just above the river. */
const WATER = 0.13;

/** A round spot that is dark in the middle and fades out at the edge. */
function spot(): THREE.BufferGeometry {
  const shape = new THREE.RingGeometry(0.001, 1, 28, 4).rotateX(-Math.PI / 2);
  const place = shape.getAttribute('position');
  const colors = new Float32Array(place.count * 4);
  for (let i = 0; i < place.count; i++) {
    const out = Math.hypot(place.getX(i), place.getZ(i));
    colors.set([0.02, 0.06, 0.1, (1 - out ** 2) ** 1.3], i * 4);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  return shape;
}
let shared: THREE.BufferGeometry | undefined;

/** The shadow of a boss on the river. The sun's own shadows only reach the things near him. */
export class Shadow {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly wide: number;
  /** How far down it reaches from its origin. */
  private readonly below: number;
  /** How wide the shadow is if it stands on the water: it has to show around what it stands on. */
  private readonly afloat: number;

  constructor(figure: THREE.Object3D) {
    this.mesh = new THREE.Mesh((shared ??= spot()), bendable(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false })));
    const box = new THREE.Box3().setFromObject(figure);
    const { x } = box.getSize(new THREE.Vector3());
    this.wide = Math.min(5.4, Math.max(2.4, x * 0.72));
    this.below = figure.getWorldPosition(new THREE.Vector3()).y - box.min.y;
    this.afloat = Math.min(8, x * 0.8);
    this.mesh.visible = false;
  }

  /** Lies below `place`. The higher the boss, the bigger and fainter it is. */
  under({ x, y, z }: THREE.Vector3, visible: boolean): void {
    const high = Math.min(1, Math.max(0, y / 26));
    this.mesh.visible = visible && high < 1;
    this.mesh.position.set(x, WATER, z);
    // Seen from far away and from low down, so it has to be long.
    const wide = y - this.below < 1.5 ? this.afloat : this.wide * (0.85 + high * 0.5);
    this.mesh.scale.set(wide, 1, wide * 1.7);
    this.mesh.material.opacity = 0.85 * (1 - high) ** 0.6;
  }
}
