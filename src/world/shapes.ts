import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PALETTE = {
  skyTop: 0x3f86b5,
  skyLow: 0xffdcae,
  haze: 0xf4cfa6,
  rock: 0xc4693f,
  rockDark: 0x9c4c30,
  rockLight: 0xdd8a58,
  sand: 0xe8bd80,
  grass: 0x86a84f,
  grassDark: 0x5f8744,
  river: 0x3c9c9e,
  pine: 0x3f7350,
  bark: 0x7a4c2e,
  wood: 0xa06a3c,
  woodDark: 0x6d4326,
  woodLight: 0xd3a066,
  brass: 0xe3a62f,
  canvas: 0xefc77f,
  patch: 0x3f8f92,
  feather: 0xfffaf0,
  featherShade: 0xe9dcc6,
  comb: 0xd63d2e,
  beak: 0xf0932b,
  dark: 0x2b1c12,
} as const;

/** Bends the far end of the world down and sideways, so the canyon seems to wind. */
export const bend = { value: new THREE.Vector2(0, 0) };

export function bendable<M extends THREE.Material>(material: M): M {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBend = bend;
    shader.vertexShader = `uniform vec2 uBend;\n${shader.vertexShader}`.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      mvPosition.xy += uBend * mvPosition.z * mvPosition.z;
      gl_Position = projectionMatrix * mvPosition;`,
    );
  };
  return material;
}

/** Everything solid shares this one material. The colours are stored in the shapes. */
export const paint = bendable(
  new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }),
);

/** The same, but see-through. For the clones. */
export const ghost = bendable(
  new THREE.MeshLambertMaterial({
    vertexColors: true, flatShading: true, side: THREE.DoubleSide,
    transparent: true, opacity: 0.5, emissive: 0x9a7bff, emissiveIntensity: 0.35,
    // Draws both sides at once, which halves the work.
    forceSinglePass: true,
  }),
);

export const water = bendable(
  new THREE.MeshPhongMaterial({ color: PALETTE.river, specular: 0xffe2b8, shininess: 60, flatShading: true }),
);

type Triple = readonly [number, number, number];

interface Placement {
  at?: Triple;
  turn?: Triple;
  size?: Triple | number;
}

/** Colours a shape and puts it in place, ready to be joined with others. */
export function piece(shape: THREE.BufferGeometry, color: number, { at, turn, size }: Placement = {}): THREE.BufferGeometry {
  const geometry = shape.index ? shape.toNonIndexed() : shape;
  geometry.deleteAttribute('uv');
  const scale = typeof size === 'number' ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...(size ?? [1, 1, 1]));
  geometry.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(...(at ?? [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(turn ?? [0, 0, 0]))),
      scale,
    ),
  );
  const { r, g, b } = new THREE.Color(color);
  const colors = new Float32Array(geometry.getAttribute('position').count * 3);
  for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

export const join = (...pieces: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(pieces);

/** One mesh made of several coloured pieces. */
export function solid(...pieces: THREE.BufferGeometry[]): THREE.Mesh {
  const mesh = new THREE.Mesh(join(...pieces), paint);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const ball = (r: number, detail = 1) => new THREE.IcosahedronGeometry(r, detail);
export const rod = (top: number, bottom: number, length: number, sides = 7) =>
  new THREE.CylinderGeometry(top, bottom, length, sides);
export const cone = (r: number, length: number, sides = 7) => new THREE.ConeGeometry(r, length, sides);

/** A flat sheet lying face up, from the corner points of a fan around the first one. */
export function sheet(points: Triple[]): THREE.BufferGeometry {
  const positions: number[] = [];
  for (let i = 1; i < points.length - 1; i++) positions.push(...points[0], ...points[i], ...points[i + 1]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  // Face up whatever the corner order, or the sheet would cast its shadow on itself.
  const normals = positions.map((_, i) => (i % 3 === 1 ? 1 : 0));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

/** A gear wheel standing upright, facing along z. */
export function gear(radius: number, color: number, teeth = 8): THREE.BufferGeometry {
  const thickness = radius * 0.4;
  const pieces = [
    piece(rod(radius * 0.8, radius * 0.8, thickness, 14), color, { turn: [Math.PI / 2, 0, 0] }),
    piece(rod(radius * 0.3, radius * 0.3, thickness * 1.5, 8), PALETTE.woodDark, { turn: [Math.PI / 2, 0, 0] }),
  ];
  for (let i = 0; i < teeth; i++) {
    const angle = (i / teeth) * Math.PI * 2;
    pieces.push(
      piece(box(radius * 0.32, radius * 0.32, thickness), color, {
        at: [Math.cos(angle) * radius * 0.88, Math.sin(angle) * radius * 0.88, 0],
        turn: [0, 0, angle],
      }),
    );
  }
  return join(...pieces);
}

/** Smooth 0-to-1 step between two edges. */
export const smooth = THREE.MathUtils.smoothstep;
export const { lerp, clamp, damp } = THREE.MathUtils;

/** A repeatable 0-to-1 number for any pair of whole numbers. */
export function hash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Gentle bumps between 0 and 1. */
export function noise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(x - ix, 0, 1);
  const fy = smooth(y - iy, 0, 1);
  return lerp(
    lerp(hash(ix, iy), hash(ix + 1, iy), fx),
    lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), fx),
    fy,
  );
}
