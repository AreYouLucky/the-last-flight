import * as THREE from 'three';
import type { Boss } from '../flight/bosses.ts';
import type { Kit, Slot } from '../flight/equipment.ts';
import { FIRST_LOOKS, type Looks, type Part } from '../flight/looks.ts';
import { BossView } from './bosses.ts';
import { Chicken } from './chicken.ts';
import { Eagle } from './eagle.ts';
import { bend } from './shapes.ts';

const SIZE = 168;
const BEHIND = 0x6b4c33;
const BEHIND_BOSSES = 0x7a3a3a;

/** What to look at, how much of it, and from which side: 0 is from behind, and half a turn is from the front. */
interface View {
  at: [number, number, number];
  half: number;
  turn: number;
  above: number;
  wings?: boolean;
}

/** Rare parts are missing here: they are small, so their pictures show nothing else. */
const VIEWS: Record<Exclude<Slot | Part, 'part' | 'trail'>, View> = {
  wings: { at: [0, 0.42, 0.1], half: 1.75, turn: 0.45, above: 0.75, wings: true },
  engine: { at: [0, 0.42, 0.12], half: 0.62, turn: 0.55, above: 0.65, wings: true },
  tail: { at: [0, 0.22, 0.8], half: 0.85, turn: 0.95, above: 0.4 },
  head: { at: [0, 0.58, -0.52], half: 0.46, turn: 2.45, above: 0.12 },
  armor: { at: [0, 0.08, -0.05], half: 0.78, turn: 2.2, above: 0.22 },
  hat: { at: [0, 0.76, -0.5], half: 0.58, turn: 2.45, above: 0.12 },
  feathers: { at: [0, 0.12, 0], half: 0.92, turn: 2.2, above: 0.2 },
};

/** Takes small pictures: of him with one thing on, for the cards in the workshop and the shop, and of the bosses. Each is taken once. */
export class Pictures {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly made = new Map<string, string>();
  private studio: { scene: THREE.Scene; camera: THREE.OrthographicCamera; model: Chicken } | null = null;

  constructor(renderer: THREE.WebGLRenderer) {
    this.renderer = renderer;
  }

  private open() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BEHIND);
    const model = new Chicken();
    const sun = new THREE.DirectionalLight(0xffffff, 2.5);
    scene.add(model.root, sun, sun.target, new THREE.HemisphereLight(0xffffff, 0xe0c8a8, 1.7));
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
    camera.add(sun);
    sun.position.set(-3, 4, 2);
    scene.add(camera);
    return { scene, camera, model };
  }

  private readonly waiting: (() => void)[] = [];

  /** Takes a picture as soon as there is time, and passes it on. */
  later(take: () => void): void {
    this.waiting.push(take);
  }

  /** Call it right before the game draws a frame, so nobody sees the pictures being taken. One at a time, so the game stays smooth. */
  work(): void {
    this.waiting.shift()?.();
  }

  /** A boss, from the front. */
  ofBoss(kind: Boss): string {
    const known = this.made.get(kind);
    if (known) return known;
    this.studio ??= this.open();
    const { scene, model } = this.studio;
    const view = kind === 'eagle' ? new Eagle() : new BossView(kind);
    view.pose();
    const { figure } = view;
    figure.position.set(0, 0, 0);
    model.root.visible = false;
    scene.add(figure);
    scene.background = new THREE.Color(BEHIND_BOSSES);
    figure.updateMatrixWorld(true);
    const box = new THREE.Box3();
    figure.traverseVisible((part) => { if (part instanceof THREE.Mesh) box.union(new THREE.Box3().setFromObject(part)); });
    const [{ x, y, z }, size] = [box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3())];
    // Wide wings may stick out.
    const half = Math.max(size.y * 0.46, size.x * 0.21);
    const picture = this.shoot(kind, { at: [x, y, z], half, turn: 0.3, above: 0.12 });
    scene.background = new THREE.Color(BEHIND);
    scene.remove(figure);
    figure.traverse((part) => { if (part instanceof THREE.Mesh) part.geometry.dispose(); });
    model.root.visible = true;
    return picture;
  }

  /** A piece of equipment, in the colours of this kit. */
  ofItem(slot: Slot, kit: Kit): string {
    if (slot === 'part') return this.ofPart(kit);
    return this.take(`${slot} ${kit[slot]} ${slot === 'wings' || slot === 'engine' || slot === 'tail' ? `${kit.canvas} ${kit.trim}` : ''}`, VIEWS[slot], kit, FIRST_LOOKS);
  }

  /** Only the part itself. Without one there is nothing to see. */
  private ofPart(kit: Kit): string {
    if (kit.part === 'plain') return '';
    this.studio ??= this.open();
    const { model } = this.studio;
    const { part, body } = model;
    model.wear(kit, FIRST_LOOKS);
    const others = body.children.filter((one) => one !== part && one.visible);
    for (const one of others) one.visible = false;
    const { center, radius } = new THREE.Box3().setFromObject(part).getBoundingSphere(new THREE.Sphere());
    const picture = this.take(`part ${kit.part}`, { at: [center.x, center.y, center.z], half: radius * 1.35, turn: 0.6, above: 0.5 }, kit, FIRST_LOOKS);
    for (const one of others) one.visible = true;
    return picture;
  }

  /** A hat, or feathers. */
  ofLook(part: Exclude<Part, 'trail'>, looks: Looks, kit: Kit): string {
    return this.take(`${part} ${looks[part]}`, VIEWS[part], { ...kit, armor: 'none', part: 'plain' }, { ...FIRST_LOOKS, [part]: looks[part] });
  }

  private take(name: string, view: View, kit: Kit, looks: Looks): string {
    const known = this.made.get(name);
    if (known) return known;
    this.studio ??= this.open();
    const { model } = this.studio;
    model.wear(kit, looks);
    model.wings.group.visible = view.wings ?? false;
    Object.assign(model.pose, { fold: 0, strength: 0, twist: 0.3 });
    model.update(0.5, 0);
    model.root.position.set(0, 0, 0);
    return this.shoot(name, view);
  }

  private shoot(name: string, { at, half, turn, above }: View): string {
    const { renderer } = this;
    const { scene, camera } = this.studio!;
    Object.assign(camera, { left: -half, right: half, top: half, bottom: -half });
    camera.updateProjectionMatrix();
    camera.position.set(at[0] + Math.sin(turn) * 9 * Math.cos(above), at[1] + Math.sin(above) * 9, at[2] + Math.cos(turn) * 9 * Math.cos(above));
    camera.lookAt(...at);

    const bent = bend.value.clone();
    bend.value.set(0, 0);
    const { width, height } = renderer.domElement;
    const side = Math.min(SIZE, width, height);
    const ratio = renderer.getPixelRatio();
    const size = renderer.getSize(new THREE.Vector2());
    renderer.setViewport(0, 0, side / ratio, side / ratio);
    renderer.render(scene, camera);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    canvas.getContext('2d')!.drawImage(renderer.domElement, 0, height - side, side, side, 0, 0, SIZE, SIZE);
    renderer.setViewport(0, 0, size.x, size.y);
    bend.value.copy(bent);
    const picture = canvas.toDataURL('image/jpeg', 0.9);
    this.made.set(name, picture);
    return picture;
  }
}
