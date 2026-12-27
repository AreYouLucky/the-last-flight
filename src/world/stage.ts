import * as THREE from 'three';
import type { Obstacle } from '../flight/course.ts';
import type { Cob, Flight } from '../flight/flight.ts';
import { LASTING, type Lasting, type Pickup } from '../flight/pickups.ts';
import type { Conditions } from '../flight/weather.ts';
import { Chicken } from './chicken.ts';
import { TUNING } from '../config.ts';
import type { Boss } from '../flight/bosses.ts';
import { BossView } from './bosses.ts';
import { Eagle } from './eagle.ts';
import { Beings } from './beings.ts';
import { Flyers } from './flyers.ts';
import { Shadow } from './shadow.ts';
import { Gadgets } from './gadgets.ts';
import { Gates } from './gates.ts';
import { GhostView } from './ghost.ts';
import { Hazards } from './hazards.ts';
import { Obstacles } from './obstacles.ts';
import { Particles } from './particles.ts';
import { QUALITIES, Quality, firstLevel } from './quality.ts';
import { POWER_COLORS, Pickups, swordShape } from './pickups.ts';
import { type Journey, PortalView } from './portal.ts';
import { RealmScenery, airOf } from './realms.ts';
import { Rush } from './rush.ts';
import { Scenery, groundHeight } from './scenery.ts';
import { PALETTE, ball, bend, box, cone, damp, piece, rod, sheet, solid } from './shapes.ts';
import { WeatherView } from './weather.ts';
import { Workshop } from './workshop.ts';

const STREAKS = 26;
const SUN_OFFSET = new THREE.Vector3(12, 26, 17);

/** Birds he looks up to at the start of the story. At its end he flies with them. */
class Flock {
  readonly group = new THREE.Group();
  private readonly birds: { root: THREE.Group; wings: THREE.Mesh[] }[] = [];

  constructor() {
    for (let i = 0; i < 5; i++) {
      const root = new THREE.Group();
      root.add(solid(
        piece(cone(0.16, 1.1, 5), PALETTE.dark, { turn: [-Math.PI / 2, 0, 0] }),
        piece(ball(0.2, 1), 0x5b6a8c, { at: [0, 0, -0.1], size: [0.9, 0.85, 1.9] }),
        piece(ball(0.15, 1), 0xfff4dc, { at: [0, -0.07, -0.08], size: [0.9, 0.85, 1.9] }),
        piece(ball(0.15, 1), 0x5b6a8c, { at: [0, 0.08, -0.5] }),
        piece(cone(0.05, 0.2, 5), 0xf4a02a, { at: [0, 0.06, -0.7], turn: [-Math.PI / 2, 0, 0] }),
        ...[-1, 1].map((side) => piece(ball(0.03, 0), 0x1a0f08, { at: [side * 0.11, 0.13, -0.57] })),
        piece(sheet([[0, 0, 0.2], [-0.22, 0, 0.8], [0.22, 0, 0.8]]), PALETTE.dark),
      ));
      const wings = [1, -1].map((side) => {
        const wing = solid(piece(sheet([[0, 0, -0.3], [side * 1.5, 0, 0.1], [side * 1.2, 0, 0.3], [0, 0, 0.3]]), PALETTE.dark));
        root.add(wing);
        return wing;
      });
      this.birds.push({ root, wings });
      this.group.add(root);
    }
    this.join(false);
  }

  /** In a V, crossing the sky. Or two on each side of him, flying the way he does. */
  join(him: boolean): void {
    this.birds.forEach(({ root }, i) => {
      const place = i - 2;
      const row = Math.abs(place);
      root.visible = !him || place !== 0;
      root.rotation.y = him ? 0 : -Math.PI / 2;
      root.scale.setScalar(him ? 1.35 : 1);
      if (him) root.position.set(Math.sign(place) * (1.6 + row * 3.1), row * 0.35, row * 2.4);
      else root.position.set(-row * 2.2, place * 0.35, place * 2.4);
    });
  }

  update(time: number): void {
    this.birds.forEach(({ wings }, i) => {
      const beat = Math.sin(time * 6 + i * 1.3) * 0.55 + 0.1;
      wings[0].rotation.z = beat;
      wings[1].rotation.z = -beat;
    });
  }
}

/** The shape of a cut through the air: a thin moon, about two units wide. */
function crescent(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 1, 0.1, Math.PI - 0.1, false);
  shape.absarc(0, -0.42, 1.16, Math.PI - 0.52, 0.52, true);
  return new THREE.ShapeGeometry(shape, 24).translate(0, -0.7, 0);
}

/** Everything that is drawn: the camera, the lights and all the actors. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(55, 1, 0.1, 500);
  readonly chicken = new Chicken();
  /** The two clones beside him, while they last. */
  readonly clones = [new Chicken(), new Chicken()];
  readonly particles = new Particles();
  readonly quality = new Quality(firstLevel({ cores: navigator.hardwareConcurrency, memory: (navigator as { deviceMemory?: number }).deviceMemory }));
  readonly workshop = new Workshop();
  readonly flock = new Flock();
  /** 1 on wide screens. Larger on narrow ones, to step back and fit the same picture. */
  stepBack = 1;
  /** Distance from the cliff to where the chicken is. */
  at = 0;
  /** The weather to draw. Leave it out for a clear day. */
  conditions: Conditions | undefined;

  private readonly obstacles = new Obstacles();
  private readonly flyers = new Flyers();
  private readonly hazards = new Hazards();
  /** The bosses he has met. Each is made when it first comes in sight. */
  private readonly bosses: Partial<Record<Boss, (Eagle | BossView)[]>> = {};
  private readonly shadows = new Map<Eagle | BossView, Shadow>();
  private readonly pickups = new Pickups();
  readonly gadgets = new Gadgets();
  /** The one he races against. */
  readonly rival = new GhostView();
  private readonly gates = new Gates();
  private readonly beings = new Beings();
  private readonly portals = new PortalView();
  private readonly realms = new RealmScenery();
  /** The world behind the portal he went through, if he isn't back yet. */
  journey: Journey | null = null;
  /** The ring that spreads out when he pushes everything away. */
  private readonly wave = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.05, 6, 48),
    new THREE.MeshBasicMaterial({ color: 0xd8f7ff, transparent: true, depthWrite: false, fog: false }),
  );
  private waveAge = 1;
  /** Rings of light around him when he gets a power. */
  private readonly rings = [0, 1, 2].map(() => new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.06, 6, 40),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false }),
  ));
  private powerAge = 1;
  /** A thin ring around him for each power that lasts, in its colour. */
  private readonly auras = LASTING.map((power) => {
    const aura = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.022, 5, 44),
      new THREE.MeshBasicMaterial({ color: POWER_COLORS[power], transparent: true, depthWrite: false, fog: false }),
    );
    aura.visible = false;
    return aura;
  });
  /** The sword he swings, and the cut that flies ahead of it. */
  private readonly sword = new THREE.Mesh(swordShape(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, fog: false }));
  private readonly cut = new THREE.Mesh(
    crescent(), new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }),
  );
  private slashAge = 1;
  /** The bubble of his shield. */
  private readonly bubble = new THREE.Group();
  private readonly bubbleSkin = new THREE.MeshBasicMaterial({ color: 0x58b4ff, transparent: true, opacity: 0.2, depthWrite: false, fog: false });
  private readonly bubbleLines = new THREE.MeshBasicMaterial({ color: 0xd4efff, transparent: true, opacity: 0.4, depthWrite: false, fog: false, wireframe: true });
  /** How big he is: smaller than 1 while he is tiny. */
  private size = 1;
  /** The view opens up by this many degrees at full speed. */
  private widened = 0;
  private readonly outdoors = new THREE.Group();
  readonly weather = new WeatherView();
  private readonly scenery = new Scenery(this.weather.skyTop, this.weather.skyLow, this.weather.fog.color);
  private readonly meadow = new THREE.Group();
  private readonly sun = new THREE.DirectionalLight(0xffedd0, 2.7);
  private readonly daylight = new THREE.HemisphereLight(0xdcefff, 0xd99a66, 1.7);
  /** Shines around him at night. Always there, because a new light makes the picture stutter. */
  private readonly glow = new THREE.PointLight(0xffd9a0, 0, 75, 1.1);
  private readonly streaks: THREE.InstancedMesh;
  private readonly streakSpots: THREE.Vector3[] = [];
  private readonly rush = new Rush();
  private time = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.gates.prepare();

    this.scene.fog = this.weather.fog;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.normalBias = 0.06;
    Object.assign(this.sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 });

    this.furnishMeadow();
    this.streaks = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.02, 0.02, 1),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, fog: false }),
      STREAKS,
    );
    this.streaks.frustumCulled = false;
    for (let i = 0; i < STREAKS; i++) this.streakSpots.push(new THREE.Vector3(0, 0, 100));

    this.outdoors.add(this.scenery.group, this.meadow, this.obstacles.group, this.flyers.group, this.hazards.group, this.pickups.group, this.gadgets.group, this.gates.group, this.beings.group, this.portals.group, this.rival.root, this.realms.group,
      this.wave, this.sword, this.cut, this.bubble, ...this.rings, ...this.auras, this.glow, this.flock.group, this.streaks, this.rush.mesh, this.weather.group);
    this.scene.add(
      this.outdoors, this.workshop.group, this.chicken.root, ...this.clones.map(({ root }) => root), this.particles.mesh,
      this.sun, this.sun.target, this.daylight,
    );
    this.bubble.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), this.bubbleSkin), new THREE.Mesh(new THREE.IcosahedronGeometry(1.01, 1), this.bubbleLines));
    this.bubble.visible = false;
    this.flock.group.visible = false;
    for (const { root } of this.clones) root.visible = false;
  }

  /** His coop, a fence and some flowers behind the take-off spot. */
  private furnishMeadow(): void {
    const ground = (x: number, z: number) => groundHeight(x, -z);
    const coop = solid(
      piece(box(2.6, 1.8, 2.2), 0xb8493a, { at: [0, 1.3, 0] }),
      piece(box(3.2, 0.14, 1.75), PALETTE.woodDark, { at: [0, 2.72, 0.68], turn: [0.68, 0, 0] }),
      piece(box(3.2, 0.14, 1.75), PALETTE.woodDark, { at: [0, 2.72, -0.68], turn: [-0.68, 0, 0] }),
      piece(rod(0.02, 1.1, 0.9, 3), 0xb8493a, { at: [-1.28, 2.55, 0], turn: [0, Math.PI / 6, 0], size: [0.03, 1, 1] }),
      piece(box(0.7, 0.95, 0.06), PALETTE.dark, { at: [0.5, 0.95, 1.1] }),
      piece(box(0.5, 0.06, 1.3), PALETTE.woodLight, { at: [0.5, 0.25, 1.65], turn: [0.36, 0, 0] }),
      piece(box(0.5, 0.45, 0.06), 0xffe2a0, { at: [-0.55, 1.5, 1.1] }),
      ...[-1.1, 1.1].flatMap((x) => [-0.9, 0.9].map((z) => piece(box(0.16, 0.6, 0.16), PALETTE.woodDark, { at: [x, 0.2, z] }))),
    );
    coop.position.set(-6.5, ground(-6.5, 13), 13);
    coop.rotation.y = 2.5;

    const posts = Array.from({ length: 9 }, (_, i) => {
      const x = 5 + i * 1.5;
      return [
        piece(box(0.16, 1.1, 0.16), PALETTE.woodLight, { at: [x, ground(x, 11) + 0.45, 11], turn: [0, 0, (i % 3 - 1) * 0.06] }),
        piece(box(1.6, 0.1, 0.07), PALETTE.woodLight, { at: [x + 0.75, ground(x + 0.75, 11) + 0.7, 11] }),
        piece(box(1.6, 0.1, 0.07), PALETTE.woodLight, { at: [x + 0.75, ground(x + 0.75, 11) + 0.35, 11] }),
      ];
    }).flat();

    const flowers = Array.from({ length: 70 }, (_, i) => {
      const x = Math.sin(i * 12.9) * 11;
      const z = 2.6 + ((i * 7.31) % 17);
      const color = [0xffffff, 0xf4c542, 0xe8745a, PALETTE.grassDark, PALETTE.grassDark][i % 5];
      const height = i % 5 > 2 ? 0.34 : 0.2;
      return piece(cone(i % 5 > 2 ? 0.05 : 0.07, height, 4), color, { at: [x, ground(x, z) + height * 0.4, z] });
    });

    this.meadow.add(coop, solid(...posts), solid(...flowers));
  }

  resize(width: number, height: number): void {
    const aspect = width / height;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, QUALITIES[this.quality.level].pixels));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = aspect;
    this.camera.fov = (aspect < 1 ? 66 : 52) + this.widened;
    this.camera.updateProjectionMatrix();
    this.stepBack = aspect < 1 ? Math.min(1.7, 0.72 / aspect) : 1;
  }

  /** Takes the seconds since the last picture, and draws lighter ones if they come too slowly. */
  keepUp(seconds: number): void {
    if (!this.quality.watch(seconds)) return;
    this.sun.castShadow = QUALITIES[this.quality.level].shadows;
    this.resize(window.innerWidth, window.innerHeight);
  }

  /** Draws what is in his way, and what he can collect. `fighting` is the boss that is after him. */
  show(obstacles: readonly Obstacle[], pickups: readonly Pickup[], fighting: { kind: Boss; count: number } | null = null, dt = 0, cobs: readonly Cob[] = [], heading = 1, flight: Flight | null = null): void {
    this.obstacles.update(obstacles, this.at);
    this.hazards.update(obstacles, this.at, this.time);
    this.flyers.update(obstacles, this.at, this.time, this.hazards);
    this.beings.update(obstacles, this.at, this.time, this.hazards);
    this.portals.update(obstacles, pickups, this.journey, this.at, this.time, flight?.door ? { ...flight.door, share: flight.door.age / TUNING.gun.opens } : null);
    // Where he may go next is made while it is still far away.
    const next = pickups.find(({ portal, at }) => portal && at - this.at < 210 && !this.realms.knows(portal.realm));
    if (next) this.realms.prepare(next.portal!.realm);
    this.pickups.update(pickups, this.at, this.time, cobs);
    this.gates.update(obstacles, this.at, this.time, dt, heading);
    const coming = obstacles.find(({ boss }) => boss)?.boss?.kind ?? fighting?.kind;
    if (coming) this.boss(coming);
    for (const [kind, views] of Object.entries(this.bosses)) {
      views.forEach((view, i) => {
        view.update(obstacles, this.at, this.time, dt, fighting?.kind === kind && i < (kind === 'rival' ? 3 : fighting.count));
        // A copy of the rival that isn't there has none.
        this.shadows.get(view)!.under(view.place, view.root.visible && view.figure.scale.x > 0.1);
      });
    }
    this.gadgets.update(flight, this.chicken.root.position, fighting ? this.boss(fighting.kind)[0].place : null, this.time, dt, this.hazards);
  }

  /** A boss, and as many of it as can come at once. */
  private boss(kind: Boss): (Eagle | BossView)[] {
    const known = this.bosses[kind];
    if (known) return known;
    const views = Array.from({ length: { eagle: 2, aliens: 3, rival: 3 }[kind as string] ?? 1 }, (_, i) => (kind === 'eagle' ? new Eagle(i) : new BossView(kind, i)));
    for (const view of views) this.shadows.set(view, new Shadow(view.figure));
    this.outdoors.add(...views.flatMap((view) => [view.root, this.shadows.get(view)!.mesh]));
    this.bosses[kind] = views;
    return views;
  }

  /** The boss shakes from a hit. */
  flinch(kind: Boss): void {
    for (const view of this.boss(kind)) view.flinch();
  }

  hideBosses(): void {
    for (const view of Object.values(this.bosses).flat()) {
      view.hide();
      this.shadows.get(view)!.mesh.visible = false;
    }
  }

  /** Sends out a ring from him, into the canyon. */
  startWave(): void {
    this.waveAge = 0;
    this.wave.position.copy(this.chicken.root.position);
  }

  /** He swings his sword, and the cut flies into the canyon. */
  slash(): void {
    this.slashAge = 0;
  }

  /** The bubble around him, for as many `seconds` as it still lasts. */
  shield(seconds: number, most: number): void {
    this.bubble.visible = seconds > 0;
    if (seconds === 0) return;
    this.bubble.position.copy(this.chicken.root.position);
    const opening = Math.min(1, (most - seconds) * 5 + 0.2);
    this.bubble.scale.setScalar(2 * opening * (1 + Math.sin(this.time * 4) * 0.02));
    this.bubble.rotation.set(this.time * 0.3, this.time * 0.5, 0);
    // Fades slowly in and out near the end.
    const left = seconds > 2 ? 1 : 0.55 + Math.cos(seconds * 7) * 0.4;
    this.bubbleSkin.opacity = 0.17 * left;
    this.bubbleLines.opacity = 0.11 * left;
  }

  /** Lights him up in the colour of the power he just got. */
  empower(color: number): void {
    this.powerAge = 0;
    for (const { material } of this.rings) material.color.setHex(color);
  }

  /** Shows which powers he has, and how big he is. `powers` holds the seconds left of each. */
  power(powers?: Readonly<Record<Lasting, number>>, size = 1): void {
    this.size = size;
    let shown = 0;
    LASTING.forEach((power, i) => {
      const aura = this.auras[i];
      const left = powers?.[power] ?? 0;
      aura.visible = left > 0;
      if (left === 0) return;
      aura.position.copy(this.chicken.root.position);
      aura.rotation.set(Math.PI / 2 - 0.35 + Math.sin(this.time * 1.7 + i) * 0.2, Math.sin(this.time * 1.3 + i * 2) * 0.25, 0);
      aura.scale.setScalar(2.1 + shown * 0.32);
      // Fades slowly in and out near the end.
      aura.material.opacity = left > 2 ? 0.75 : 0.4 + Math.cos(left * 7) * 0.3;
      shown += 1;
    });
  }

  /** Puts the clones beside him, on the `sides` that still have one. `share` runs from 0 (none) to 1 (fully there). */
  showClones(share: number, aside: number, sides: readonly number[] = []): void {
    const { root, body, head, pose } = this.chicken;
    this.clones.forEach((clone, i) => {
      const side = i === 0 ? -1 : 1;
      clone.root.visible = share > 0 && sides.includes(side);
      if (!clone.root.visible) return;
      clone.root.position.set(root.position.x + side * aside * share, root.position.y - 0.2, root.position.z + 0.5);
      clone.root.scale.setScalar(0.72 * share);
      clone.body.rotation.copy(body.rotation);
      clone.head.rotation.copy(head.rotation);
      Object.assign(clone.pose, pose);
    });
  }

  /** Opens the view during a boost, for a feeling of speed. */
  widen(degrees: number, dt: number): void {
    const widened = CALM.matches ? 0 : damp(this.widened, degrees, 5, dt);
    if (Math.abs(widened - this.widened) < 0.01) return;
    this.camera.fov += widened - this.widened;
    this.widened = widened;
    this.camera.updateProjectionMatrix();
  }

  /** Shows the workshop or the outdoors. */
  set indoors(inside: boolean) {
    this.workshop.group.visible = inside;
    this.outdoors.visible = !inside;
    this.sun.visible = !inside;
    if (inside) this.daylight.intensity = 1.1;
    this.scene.background = inside ? new THREE.Color(0x1d120b) : null;
    if (inside) bend.value.set(0, 0);
  }

  /** Moves the picture left and up by a share of the screen, to clear bars and panels. */
  shift(left: number, up: number): void {
    const { innerWidth: width, innerHeight: height } = window;
    if (Math.abs(left) + Math.abs(up) < 0.001) this.camera.clearViewOffset();
    else this.camera.setViewOffset(width, height, width * left, height * up, width, height);
  }

  /** Points the camera, stepping back from `target` on narrow screens. */
  look(from: THREE.Vector3, target: THREE.Vector3, stepBack = this.stepBack): void {
    this.camera.position.copy(from).sub(target).multiplyScalar(stepBack).add(target);
    this.camera.lookAt(target);
  }

  /** Moves everything on by `dt` and draws it. `wind` is his speed: 0 is standing, 1 is the normal top speed. */
  render(dt: number, wind = 0): void {
    this.time += dt;
    this.chicken.update(dt, Math.min(1, wind));
    this.particles.update(dt);
    for (const clone of this.clones) if (clone.root.visible) clone.update(dt, Math.min(1, wind));

    this.waveAge = Math.min(1, this.waveAge + dt * 1.4);
    this.wave.visible = this.waveAge < 1;
    this.wave.scale.setScalar(1 + this.waveAge * 26);
    this.wave.position.z = -this.waveAge * 55;
    this.wave.material.opacity = 1 - this.waveAge;

    this.slashAge = Math.min(1, this.slashAge + dt * 1.9);
    const swung = Math.min(1, this.slashAge * 2.4);
    this.sword.visible = this.slashAge < 0.6;
    this.sword.position.copy(this.chicken.root.position);
    this.sword.position.z -= 1.5;
    // From high on the right to low on the left.
    this.sword.rotation.set(0, 0, -1.1 + (1 - (1 - swung) ** 3) * 3.4);
    this.sword.scale.setScalar(2.6);
    this.sword.material.opacity = Math.min(1, (0.6 - this.slashAge) * 6);
    this.cut.visible = this.slashAge > 0.1 && this.slashAge < 1;
    this.cut.position.copy(this.chicken.root.position);
    this.cut.position.z -= 3 + this.slashAge * 75;
    this.cut.rotation.z = 0.35;
    this.cut.scale.setScalar(3.5 + this.slashAge * 14);
    this.cut.material.opacity = Math.max(0, 1 - this.slashAge) ** 0.7;

    this.powerAge = Math.min(1, this.powerAge + dt * 1.5);
    this.rings.forEach((ring, i) => {
      // One after another, from his feet up, wider and wider.
      const age = Math.min(1, Math.max(0, this.powerAge * 1.6 - i * 0.3));
      ring.visible = age > 0 && age < 1;
      ring.position.copy(this.chicken.root.position);
      ring.position.y += (i - 1) * 0.7;
      ring.rotation.x = Math.PI / 2 - 0.5;
      ring.scale.setScalar(1 + age * 3.4);
      ring.material.opacity = 1 - age;
    });
    // He swells for a moment.
    const swell = CALM.matches || this.powerAge >= 0.5 ? 0 : Math.sin(this.powerAge * 2 * Math.PI) * 0.28;
    this.chicken.root.scale.setScalar((1 + swell) * this.size);

    if (this.workshop.group.visible) {
      this.workshop.update(dt, this.time);
    } else {
      const realm = this.journey?.realm ?? null;
      const air = this.journey ? airOf(this.journey) : undefined;
      if (realm && realm !== 'past') this.scenery.leave(this.camera);
      else this.scenery.update(this.at, dt, this.camera);
      this.realms.update(realm, this.at, this.time, dt, wind * 44, this.camera.position, this.journey?.twist);
      this.weather.update(dt, this.conditions, wind * 44, this.camera.position, this.at, air);
      this.daylight.color.copy(air?.light ?? DAYLIGHT);
      this.daylight.groundColor.copy(air?.ground ?? GROUND_LIGHT);
      const night = this.conditions?.night ?? 0;
      this.scenery.gloom = Math.max(this.conditions?.gloom ?? 0, night * 0.75);
      this.glow.intensity = night * 14;
      // Behind the camera, so it lights what he flies towards and doesn't shine in the water.
      this.glow.position.copy(this.chicken.root.position).add(GLOW_OFFSET);
      this.sun.intensity = 2.7 * this.weather.sunlight;
      this.daylight.intensity = 1.7 * this.weather.daylight;
      this.meadow.position.z = this.at;
      this.meadow.visible = this.at < 60 && !realm;
      this.flock.update(this.time);
      this.blow(dt, wind);
      this.rush.update(dt, wind, this.camera.aspect, CALM.matches);
      this.sun.target.position.copy(this.chicken.root.position);
      this.sun.position.copy(this.chicken.root.position).add(SUN_OFFSET);
    }
    this.renderer.render(this.scene, this.camera);
  }

  /** Thin streaks of wind that give a sense of speed. */
  private blow(dt: number, wind: number): void {
    this.streaks.visible = wind > 0.05;
    const { x, y } = this.camera.position;
    this.streakSpots.forEach((spot, i) => {
      const push = this.conditions?.push ?? 0;
      spot.z += dt * 95 * wind;
      spot.x += dt * push * 5;
      if (spot.z > this.camera.position.z) {
        const angle = Math.random() * Math.PI * 2;
        const away = 3 + Math.random() * 7;
        spot.set(x + Math.cos(angle) * away, y + Math.sin(angle) * away, -30 - Math.random() * 60);
      }
      // Slanted by the wind, so its direction can be seen.
      way.set(push * 5, 0, 95 * Math.max(0.05, wind)).normalize();
      streak.compose(spot, slant.setFromUnitVectors(AHEAD, way), stretch.set(1, 1, 1 + wind * 2.4 + Math.abs(push) * 0.35));
      this.streaks.setMatrixAt(i, streak);
    });
    this.streaks.instanceMatrix.needsUpdate = true;
  }

  /** Eases the camera towards a flying position. */
  chase(from: THREE.Vector3, target: THREE.Vector3, rate: number, dt: number): void {
    const { position } = this.camera;
    position.set(damp(position.x, from.x, rate, dt), damp(position.y, from.y, rate, dt), damp(position.z, from.z, rate, dt));
    this.camera.lookAt(target);
  }
}

const DAYLIGHT = new THREE.Color(0xdcefff);
const GROUND_LIGHT = new THREE.Color(0xd99a66);
const GLOW_OFFSET = new THREE.Vector3(0, 4, 10);
const streak = new THREE.Matrix4();
/** Some players get dizzy from a changing view. */
const CALM = window.matchMedia('(prefers-reduced-motion: reduce)');
const AHEAD = new THREE.Vector3(0, 0, 1);
const way = new THREE.Vector3();
const stretch = new THREE.Vector3();
const slant = new THREE.Quaternion();
