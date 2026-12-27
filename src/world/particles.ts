import * as THREE from 'three';

interface Bit {
  life: number;
  age: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  size: number;
  gravity: number;
  color: THREE.Color;
}

interface Burst {
  color: number;
  count: number;
  speed: number;
  size: number;
  life: number;
  /** Feathers drift (low), sparks and splinters drop (high). */
  gravity: number;
}

const MAX = 320;

export const FEATHERS: Burst = { color: 0xfffaf0, count: 26, speed: 5, size: 0.2, life: 1.9, gravity: 2.2 };
export const SPLINTERS: Burst = { color: 0xa06a3c, count: 18, speed: 8, size: 0.16, life: 1.4, gravity: 14 };
export const SPARKS: Burst = { color: 0xffc65a, count: 10, speed: 3.4, size: 0.045, life: 0.5, gravity: 9 };
export const GLITTER: Burst = { color: 0xffe07a, count: 5, speed: 4, size: 0.12, life: 0.45, gravity: 3 };
export const RUBBLE: Burst = { color: 0xc4693f, count: 26, speed: 13, size: 0.42, life: 1.1, gravity: 16 };
export const TIMBER: Burst = { color: 0xa06a3c, count: 26, speed: 12, size: 0.38, life: 1.1, gravity: 14 };
export const LEAVES: Burst = { color: 0x3f7350, count: 12, speed: 9, size: 0.3, life: 1.2, gravity: 5 };
export const PLUMES: Burst = { color: 0x434a63, count: 22, speed: 8, size: 0.24, life: 1.5, gravity: 3 };
/** Stars in the colour of a power. */
export const stars = (color: number): Burst => ({ color, count: 30, speed: 10, size: 0.22, life: 0.9, gravity: 1 });
/** A firework going off, one burst for each colour. */
export const BANG: Burst[] = [0xff5a4a, 0xffd84d, 0x6fd3d6, 0xfff4dc].map((color) => (
  { color, count: 14, speed: 11, size: 0.2, life: 0.9, gravity: 5 }
));
export const SPLASH: Burst = { color: 0xd9f6f4, count: 14, speed: 7, size: 0.22, life: 0.8, gravity: 15 };
/** What is left when a cob hits. */
export const POPCORN: Burst = { color: 0xfff3c4, count: 9, speed: 7, size: 0.3, life: 0.8, gravity: 7 };
/** What the chili burns, and the pieces of an eggshell. */
export const EMBERS: Burst = { color: 0xff7a1f, count: 12, speed: 6, size: 0.24, life: 0.6, gravity: -3 };
export const SHELLS: Burst = { color: 0xffe6d2, count: 22, speed: 11, size: 0.26, life: 0.9, gravity: 11 };
export const DUST: Burst = { color: 0xe8cfa0, count: 14, speed: 1.8, size: 0.16, life: 0.8, gravity: -0.6 };

/** Feathers, sparks and splinters. */
export class Particles {
  readonly mesh: THREE.InstancedMesh;
  /** Used over and over: the first `alive` of them are in the air. New ones for every burst would make cheap phones stutter. */
  private readonly bits: Bit[] = Array.from({ length: MAX }, () => ({
    life: 0, age: 0, size: 0, gravity: 0, position: new THREE.Vector3(), velocity: new THREE.Vector3(), spin: new THREE.Vector3(), color: new THREE.Color(),
  }));
  private alive = 0;
  private readonly dummy = new THREE.Object3D();

  constructor() {
    this.mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.5, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), MAX,
    );
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  /** `past` sends the bits flying back past the camera, in metres per second. */
  burst(from: THREE.Vector3, { color, count, speed, size, life, gravity }: Burst, past = 0): void {
    for (let i = 0; i < count && this.alive < MAX; i++) {
      const bit = this.bits[this.alive++];
      bit.life = life * (0.6 + Math.random() * 0.4);
      bit.age = 0;
      bit.size = size * (0.6 + Math.random() * 0.8);
      bit.gravity = gravity;
      bit.position.copy(from);
      bit.velocity.randomDirection().multiplyScalar(speed * (0.3 + Math.random() * 0.7));
      bit.velocity.z += past * (0.6 + Math.random() * 0.4);
      bit.spin.randomDirection().multiplyScalar(6);
      bit.color.setHex(color);
    }
  }

  update(dt: number): void {
    for (let i = this.alive - 1; i >= 0; i--) {
      const bit = this.bits[i];
      bit.age += dt;
      if (bit.age >= bit.life) {
        // The last one takes its place.
        this.alive -= 1;
        this.bits[i] = this.bits[this.alive];
        this.bits[this.alive] = bit;
        continue;
      }
      bit.velocity.multiplyScalar(Math.exp(-1.6 * dt));
      bit.velocity.y -= bit.gravity * dt;
      bit.position.addScaledVector(bit.velocity, dt);
    }
    for (let i = 0; i < this.alive; i++) {
      const bit = this.bits[i];
      this.dummy.position.copy(bit.position);
      this.dummy.rotation.set(bit.spin.x * bit.age, bit.spin.y * bit.age, bit.spin.z * bit.age);
      this.dummy.scale.setScalar(bit.size * Math.min(1, (1 - bit.age / bit.life) * 3));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, bit.color);
    }
    this.mesh.count = this.alive;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  clear(): void {
    this.alive = 0;
  }
}
