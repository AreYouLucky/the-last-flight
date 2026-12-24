import * as THREE from 'three';
import { type Place, placeAt, shareOf } from '../flight/places.ts';
import type { Conditions } from '../flight/weather.ts';
import { PALETTE, damp } from './shapes.ts';

const DROPS = 420;
const FLAKES = 520;
/** The box around the camera that rain and snow fall in. */
const BOX = new THREE.Vector3(36, 24, 46);

const CLEAR: Conditions = { sky: 'clear', push: 0, lift: 0, drag: 0, sink: 0, sight: 1, rain: 0, snow: 0, sand: 0, gloom: 0, mist: 0, night: 0, dread: 0 };

/** Rain or snow: a cloud of bits that wraps around the camera. */
class Falling {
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

/** Everything the weather changes on screen: sky, light, haze, rain, snow and lightning. */
export class WeatherView {
  readonly group = new THREE.Group();
  readonly fog = new THREE.Fog(PALETTE.haze, 60, 270);
  /** The colours of the sky, shared with the sky's shader. */
  readonly skyTop = new THREE.Color(PALETTE.skyTop);
  readonly skyLow = new THREE.Color(PALETTE.skyLow);
  /** How bright the sun and the daylight are. */
  sunlight = 1;
  daylight = 1;

  private readonly rain = new Falling(new THREE.BoxGeometry(0.022, 1.1, 0.022), 0xdcebf2, 0.5, DROPS);
  private readonly snow = new Falling(new THREE.OctahedronGeometry(0.095, 0), 0xffffff, 0.95, FLAKES);
  private readonly sand = new Falling(new THREE.BoxGeometry(0.05, 0.05, 0.7), 0xf0c07a, 0.75, DROPS);
  private readonly bolt: THREE.Mesh;
  /** Called when lightning flashes far away. */
  onFlash = (): void => {};
  private flash = 0;
  private untilBolt = 2;
  private boltFor = 0;

  constructor() {
    this.bolt = new THREE.Mesh(
      new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xf6f0ff, side: THREE.DoubleSide, fog: false }),
    );
    this.bolt.visible = false;
    this.group.add(this.rain.mesh, this.snow.mesh, this.sand.mesh, this.bolt);
  }

  /** `at` is how far he has flown: each place has its own air. */
  update(dt: number, now: Conditions = CLEAR, speed: number, camera: THREE.Vector3, at: number): void {
    const { gloom, mist, sand, night, dread } = now;
    this.lightning(dt, now, camera);

    const { place, before, share } = placeAt(at);
    const [old, air] = [AIR[before], AIR[place]];
    this.fog.color.copy(old.haze).lerp(air.haze, share).lerp(HAZE_GLOOM, gloom).lerp(MIST, mist * 0.75).lerp(SAND, sand * 0.9);
    this.fog.near = 60 * now.sight ** 2;
    this.fog.far = 270 * now.sight;
    this.skyLow.copy(old.low).lerp(air.low, share).lerp(HAZE_GLOOM, gloom).lerp(MIST, mist * 0.75).lerp(SAND, sand * 0.9);
    this.skyTop.copy(old.top).lerp(air.top, share).lerp(TOP_GLOOM, gloom).lerp(MIST, mist * 0.6).lerp(SAND, sand * 0.75)
      .lerp(dark.copy(NIGHT_TOP).lerp(DREAD_TOP, dread), night).lerp(WHITE, this.flash * 0.45);
    dark.copy(NIGHT_HAZE).lerp(DREAD_HAZE, dread);
    this.fog.color.lerp(dark, night);
    this.skyLow.lerp(dark, night);
    const cave = shareOf('cave', at);
    this.sunlight = (1 - 0.72 * Math.max(gloom, mist * 0.75, sand * 0.5)) * (1 - 0.72 * cave) * (1 - 0.88 * night);
    this.daylight = (1 - 0.28 * gloom) * (1 - 0.15 * cave) * (1 - 0.66 * night) + this.flash * 1.6;

    this.rain.update(dt, now.rain, velocity.set(now.push * 2.2, -34, speed), camera);
    this.sand.update(dt, sand, velocity.set(now.push * 5, -2 + now.lift, speed), camera);
    // A few flakes always drift around the mountain.
    this.snow.update(dt, Math.max(now.snow, shareOf('mountain', at) * 0.16), velocity.set(now.push * 1.6, -4.5, speed * 0.8), camera);
  }

  /** Lights up the canyon for a moment. `strength` runs from 0 to 1. */
  flashNow(strength: number): void {
    this.flash = Math.max(this.flash, strength);
  }

  private lightning(dt: number, now: Conditions, camera: THREE.Vector3): void {
    // Fades, rather than flickers: fast flashing can harm some players.
    this.flash = damp(this.flash, 0, 5, dt);
    this.boltFor -= dt;
    this.bolt.visible = this.boltFor > 0;
    if ((now.sky !== 'storm' || now.gloom < 0.9) && now.night < 0.9) return;
    this.untilBolt -= dt;
    if (this.untilBolt > 0) return;

    this.untilBolt = 3 + Math.random() * 4;
    this.flash = 1;
    this.boltFor = 0.2;
    this.onFlash();
    const side = Math.random() < 0.5 ? -1 : 1;
    this.strike(camera.x + side * (6 + Math.random() * 22), camera.y + 75, camera.z - 170);
  }

  /** Draws a new jagged bolt from the clouds down behind the canyon rim. */
  private strike(x: number, y: number, z: number): void {
    const points: number[] = [];
    let from = [x, y];
    for (let i = 0; i < 8; i++) {
      const to = [from[0] + (Math.random() - 0.5) * 13, from[1] - 10];
      const wide = 1.1 - i * 0.11;
      points.push(from[0] - wide, from[1], z, from[0] + wide, from[1], z, to[0] + wide * 0.8, to[1], z);
      points.push(from[0] - wide, from[1], z, to[0] + wide * 0.8, to[1], z, to[0] - wide * 0.8, to[1], z);
      from = to;
    }
    this.bolt.geometry.dispose();
    this.bolt.geometry = new THREE.BufferGeometry();
    this.bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const TOP_GLOOM = new THREE.Color(0x3e4a57);
const air = (haze: number, low: number, top: number) => (
  { haze: new THREE.Color(haze), low: new THREE.Color(low), top: new THREE.Color(top) }
);
/** The colours of the haze and the sky on a clear day. */
const AIR: Record<Place, ReturnType<typeof air>> = {
  canyon: air(PALETTE.haze, PALETTE.skyLow, PALETTE.skyTop),
  forest: air(0xcfe3b4, 0xfff3bd, 0x4aa0a6),
  cave: air(0x2e2650, 0x2e2650, 0x1c1636),
  mountain: air(0xdce9f5, 0xffe4e4, 0x5d92cc),
};
const HAZE_GLOOM = new THREE.Color(0x87908f);
const MIST = new THREE.Color(0xdfe3e0);
const SAND = new THREE.Color(0xd9a05c);
const NIGHT_HAZE = new THREE.Color(0x1d2b4f);
const NIGHT_TOP = new THREE.Color(0x080d22);
const DREAD_HAZE = new THREE.Color(0x5c0f18);
const DREAD_TOP = new THREE.Color(0x16040a);
const dark = new THREE.Color();
const WHITE = new THREE.Color(0xffffff);
const velocity = new THREE.Vector3();
const way = new THREE.Vector3();
