import * as THREE from 'three';
import { TUNING } from '../config.ts';
import type { Kit } from '../flight/equipment.ts';
import { Chicken } from './chicken.ts';
import { bendable, clamp } from './shapes.ts';

/** Further ahead there is only haze. */
const SEEN = 130;

/** The one he races against: a pale blue chicken with their name above it. */
export class GhostView {
  readonly root = new THREE.Group();
  private chicken: Chicken | null = null;
  private readonly skin = bendable(new THREE.MeshLambertMaterial({
    vertexColors: true, flatShading: true, side: THREE.DoubleSide, transparent: true, emissive: 0x4fc4ff, emissiveIntensity: 0.55, forceSinglePass: true, depthWrite: false,
  }));
  private readonly plain = bendable(new THREE.MeshBasicMaterial({ color: 0x9fe4ff, transparent: true, depthWrite: false }));
  private readonly tag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), bendable(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false })));

  constructor() {
    this.root.visible = false;
    this.tag.position.y = 1.7;
    this.tag.frustumCulled = false;
    this.root.add(this.tag);
  }

  /** Dresses it like they were. */
  become(kit: Kit, name: string): void {
    this.chicken?.root.removeFromParent();
    const chicken = new Chicken();
    chicken.wear(kit);
    chicken.root.scale.setScalar(TUNING.inFlight);
    chicken.root.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      part.material = part.geometry.hasAttribute('color') ? this.skin : this.plain;
      part.castShadow = part.receiveShadow = false;
    });
    Object.assign(chicken.pose, { strength: 0.4, flap: 9, twist: 0.4, tuck: 1 });
    this.chicken = chicken;
    this.root.add(chicken.root);

    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [384, 96];
    const draw = canvas.getContext('2d')!;
    draw.font = "700 58px 'Alegreya Sans', sans-serif";
    draw.textAlign = 'center';
    draw.lineJoin = 'round';
    draw.lineWidth = 12;
    draw.strokeStyle = 'rgb(14 40 58 / 0.75)';
    draw.strokeText(name, 192, 66, 360);
    draw.fillStyle = '#d6f4ff';
    draw.fillText(name, 192, 66, 360);
    this.tag.material.map?.dispose();
    this.tag.material.map = new THREE.CanvasTexture(canvas);
    this.tag.material.map.colorSpace = THREE.SRGBColorSpace;
    this.tag.material.needsUpdate = true;
  }

  /** `ahead` is how far in front of him it is, and `aside` how far from him. Null if it isn't there. */
  update(place: { x: number; y: number; ahead: number; aside: number } | null, dt: number): void {
    this.root.visible = place !== null && this.chicken !== null && place.ahead > -1.5 && place.ahead < SEEN;
    if (!place || !this.root.visible || !this.chicken) return;
    const { root, chicken } = this;
    const sideways = clamp((place.x - root.position.x) / Math.max(dt, 0.001) / 8, -1, 1);
    chicken.body.rotation.z += (-sideways * 0.6 - chicken.body.rotation.z) * Math.min(1, dt * 6);
    root.position.set(place.x, place.y, -place.ahead);
    chicken.update(dt, 1);
    // Close to him it would only be in the way. Far away its name would be too small to read.
    const clear = clamp((Math.hypot(place.ahead, place.aside) - 0.6) / 3, 0.12, 1);
    this.skin.opacity = this.plain.opacity = 0.78 * clear;
    this.tag.material.opacity = clear;
    this.tag.scale.setScalar(clamp(0.7 + place.ahead / 22, 0.7, 3));
  }
}
