import * as THREE from 'three';
import { type Shown, POWER_COLORS, pickupShape } from './pickups.ts';
import { bend, paint } from './shapes.ts';

const SIZE = 96;
const made = new Map<string, string>();
let studio: { scene: THREE.Scene; camera: THREE.OrthographicCamera; mesh: THREE.Mesh; canvas: HTMLCanvasElement } | null = null;

function open() {
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), paint);
  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.position.set(-2, 4, 5);
  scene.add(mesh, sun, new THREE.HemisphereLight(0xffffff, 0xffffff, 1.6));
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 40);
  camera.position.z = 20;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  return { scene, camera, mesh, canvas };
}

/**
 * A small picture of something he can pick up, on its own colour, as a web address. Drawn once, with
 * the game's own renderer: the next frame of the game covers it up.
 */
export function iconOf(kind: Exclude<Shown, 'coin'>, renderer: THREE.WebGLRenderer): string {
  const known = made.get(kind);
  if (known) return known;
  studio ??= open();
  const { scene, camera, mesh, canvas } = studio;
  mesh.geometry = pickupShape(kind);
  mesh.geometry.computeBoundingSphere();
  const { center, radius } = mesh.geometry.boundingSphere!;
  mesh.rotation.set(0.12, -0.35, 0);
  mesh.position.copy(center).applyEuler(mesh.rotation).negate();
  const half = radius * 1.08;
  Object.assign(camera, { left: -half, right: half, top: half, bottom: -half });
  camera.updateProjectionMatrix();
  scene.background = new THREE.Color(POWER_COLORS[kind]).multiplyScalar(0.42);

  const bent = bend.value.clone();
  bend.value.set(0, 0);
  const { width: across, height: down } = renderer.domElement;
  const side = Math.min(SIZE, across, down);
  const ratio = renderer.getPixelRatio();
  const size = renderer.getSize(new THREE.Vector2());
  renderer.setViewport(0, 0, side / ratio, side / ratio);
  renderer.render(scene, camera);
  canvas.getContext('2d')!.drawImage(renderer.domElement, 0, down - side, side, side, 0, 0, SIZE, SIZE);
  renderer.setViewport(0, 0, size.x, size.y);
  bend.value.copy(bent);
  mesh.geometry.dispose();
  const url = canvas.toDataURL();
  made.set(kind, url);
  return url;
}
