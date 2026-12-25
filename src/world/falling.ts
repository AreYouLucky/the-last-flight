import * as THREE from 'three';

/** The box around the camera that rain and snow fall in. */
const BOX = new THREE.Vector3(36, 24, 46);

/** Rain or snow: a cloud of bits that wraps around the camera. */
export class Falling {
  readonly mesh: THREE.InstancedMesh;
  private readonly spots: THREE.Vector3[];
  private readonly dummy = new THREE.Object3D();

  constructor(shape: THREE.BufferGeometry, color: number, opacity: number, count: number) {
    this.mesh = new THREE.InstancedMesh(
      shape, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false }), count,
    );
    this.mesh.frustumCulled = false;
    this.spots = Array.from({ length: count }, () => new THREE.Vector3().random().multiply(BOX));
  }

  /** `amount` is the share of the bits to show, from 0 to 1. */
  update(dt: number, amount: number, velocity: THREE.Vector3, camera: THREE.Vector3): void {
    const count = Math.floor(this.spots.length * amount);
    this.mesh.count = count;
    this.mesh.visible = count > 0;
    if (count === 0) return;

    // Points along the way it falls.
    this.dummy.quaternion.setFromUnitVectors(UP, way.copy(velocity).normalize());
    const wrap = (value: number, size: number) => ((value % size) + size) % size;
    for (let i = 0; i < count; i++) {
      const spot = this.spots[i].addScaledVector(velocity, dt);
      spot.set(wrap(spot.x, BOX.x), wrap(spot.y, BOX.y), wrap(spot.z, BOX.z));
      this.dummy.position.set(
        camera.x + spot.x - BOX.x / 2, camera.y + spot.y - BOX.y / 2, camera.z + spot.z - BOX.z - 2,
      );
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const way = new THREE.Vector3();
