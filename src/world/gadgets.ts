import * as THREE from 'three';
import { TUNING } from '../config.ts';
import type { Flight } from '../flight/flight.ts';
import type { Hazards } from './hazards.ts';
import { hexShape } from './flyers.ts';
import { pickupShape } from './pickups.ts';
import { paint } from './shapes.ts';

const bright = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false, side: THREE.DoubleSide });

/** Draws what he dropped, threw, lit or hangs from, and the ring around a boss that can be hit. */
export class Gadgets {
  readonly group = new THREE.Group();
  private readonly bomb = new THREE.Mesh(pickupShape('bomb'), paint);
  private readonly feather = new THREE.Mesh(pickupShape('boomerang'), paint);
  private readonly decoy = new THREE.Mesh(pickupShape('decoy'), paint);
  private readonly rocket = new THREE.Mesh(pickupShape('rocket'), paint);
  private readonly rope = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 5), new THREE.MeshBasicMaterial({ color: 0xd3a066, fog: false }));
  private readonly shell = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48), bright(0xffe3cf, 0.42));
  /** The blast of the egg bomb, and the crow that stuns everything. */
  private readonly blasts = [0, 1, 2].map(() => new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40), bright(0xffb04a, 1)));
  private blastAge = 1;
  private kind: 'blast' | 'crow' = 'blast';

  /** The attack that he sends back. */
  private readonly door = new THREE.Mesh(new THREE.TorusGeometry(1, 0.16, 6, 28), bright(0xe07bff, 0.95));
  private readonly returned = new THREE.InstancedMesh(hexShape(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), 6);

  constructor() {
    this.group.add(this.door, this.returned, this.bomb, this.feather, this.decoy, this.rocket, this.rope, this.shell, ...this.blasts);
    for (const part of this.group.children) {
      part.visible = false;
      part.frustumCulled = false;
    }
  }

  /** Rings that spread out from him: along the river for a bomb, or straight ahead for a crow. */
  spread(kind: 'blast' | 'crow'): void {
    this.kind = kind;
    this.blastAge = 0;
  }

  /** `him` is where he is drawn, and `boss` where the boss is, if there is one. */
  update(flight: Flight | null, him: THREE.Vector3, boss: THREE.Vector3 | null, time: number, dt: number, hazards: Hazards): void {
    const { bomb, boomerang, decoy, swing, riding, shell, powers } = flight ?? {};
    this.bomb.visible = !!bomb;
    if (bomb) {
      const share = bomb.age / TUNING.bomb.falls;
      this.bomb.position.set(bomb.x, bomb.y - share * share * bomb.y, him.z - share * 6);
      this.bomb.rotation.x = time * 6;
    }
    this.feather.visible = !!boomerang;
    if (boomerang) {
      const { seconds, metres } = TUNING.boomerang;
      this.feather.position.set(boomerang.x, boomerang.y, him.z - 1 - Math.sin(Math.min(1, boomerang.age / seconds) * Math.PI) * metres);
      this.feather.rotation.set(-1.1, 0, time * 22);
      this.feather.scale.setScalar(1.9);
    }
    this.decoy.visible = !!decoy;
    if (decoy) {
      // Flies ahead of him, and wobbles.
      this.decoy.position.set(decoy.x, decoy.y + Math.sin(time * 9) * 0.15, him.z - 12);
      this.decoy.rotation.set(0, Math.PI, Math.sin(time * 11) * 0.3);
      this.decoy.scale.setScalar(1.5);
    }
    this.rope.visible = !!swing;
    if (swing && flight) {
      from.set(him.x, him.y + 0.5, him.z);
      to.set(swing.x, swing.y, him.z - Math.max(1, swing.at - flight.at));
      this.rope.position.copy(from).add(to).multiplyScalar(0.5);
      this.rope.scale.set(1, from.distanceTo(to), 1);
      this.rope.quaternion.setFromUnitVectors(UP, to.sub(from).normalize());
    }
    this.rocket.visible = typeof riding === 'number';
    if (typeof riding === 'number' && flight) {
      const { heat } = flight;
      const shake = heat ** 2 * 0.16;
      this.rocket.position.set(him.x + (Math.random() - 0.5) * shake, him.y - 0.75, him.z);
      this.rocket.rotation.set(-Math.PI / 2, 0, 0);
      this.rocket.scale.setScalar(1.25 + heat * 0.25);
      for (let i = 0; i < 4; i++) hazards.flame(him.x + (i % 2 - 0.5) * 0.4, him.y - 0.75, him.z + 1.6 + i * 0.5, 1.3 + heat * 1.4 - i * 0.15, time + i);
    }
    this.shell.visible = !!shell;
    if (shell) {
      this.shell.position.copy(him);
      this.shell.position.y += 0.1;
      this.shell.rotation.y = time * 0.6;
      this.shell.scale.setScalar(1.75);
    }
    if (powers && powers.chili > 0) {
      // From his beak, wider and wider.
      for (let i = 0; i < 16; i++) {
        const far = ((time * 1.9 + i / 16) % 1);
        const wide = far * 1.7;
        hazards.flame(him.x + Math.sin(i * 2.4) * wide, him.y + 0.2 + Math.cos(i * 2.4) * wide * 0.8, him.z - 1.4 - far * 26, 0.8 + far * 1.5, time + i);
      }
    }

    const fling = flight?.fling;
    this.door.visible = !!fling;
    this.returned.visible = !!fling;
    if (fling && boss) {
      // Into a door in front of him, and out of one behind the boss.
      const share = Math.min(1, fling.age / TUNING.bosses.returns);
      this.door.position.set(fling.x, fling.y, him.z - 14);
      this.door.rotation.z = time * 7;
      this.door.scale.setScalar(2.6 * Math.min(1, fling.age * 9));
      for (let i = 0; i < this.returned.count; i++) {
        const far = share ** 1.4;
        dummy.position.set(
          fling.x + (boss.x - fling.x) * far + Math.cos(i * 1.05) * Math.sin(share * Math.PI) * 3,
          fling.y + (boss.y - fling.y) * far + Math.sin(i * 1.05) * Math.sin(share * Math.PI) * 3,
          him.z - 14 + (boss.z - him.z + 14) * far,
        );
        dummy.rotation.set(0, 0, time * 12 + i);
        dummy.scale.setScalar(i < fling.count ? 1.3 : 0);
        dummy.updateMatrix();
        this.returned.setMatrixAt(i, dummy.matrix);
      }
      this.returned.instanceMatrix.needsUpdate = true;
    }

    this.blastAge = Math.min(1, this.blastAge + dt * 1.7);
    this.blasts.forEach((ring, i) => {
      const age = Math.min(1, Math.max(0, this.blastAge * 1.4 - i * 0.2));
      ring.visible = age > 0 && age < 1 && flight !== null;
      const low = this.kind === 'blast';
      ring.position.set(him.x, low ? 0.6 + i * 0.6 : him.y + 0.3, low ? him.z - 5 - age * 50 : him.z - 2 - age * 60);
      ring.rotation.x = low ? -Math.PI / 2 : 0;
      ring.scale.setScalar(low ? 3 + age * 46 : 1 + age * 20);
      ring.material.opacity = 1 - age;
      ring.material.color.setHex(low ? 0xffb04a : 0xff6a4a);
    });
  }
}

const dummy = new THREE.Object3D();
const UP = new THREE.Vector3(0, 1, 0);
const from = new THREE.Vector3();
const to = new THREE.Vector3();
