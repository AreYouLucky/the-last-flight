import * as THREE from 'three';
import { clamp, damp } from './shapes.ts';

const LINES = 54;
/** He is this fast, as a share of the top speed without a boost, when the first lines show, and when all of them do. */
const [FIRST, ALL] = [0.42, 1.5];

/**
 * Lines of wind that rush past the edges of the screen, more and brighter the faster he is.
 * They are placed on the screen itself, and never come near its middle, where he has to look.
 */
export class Rush {
  readonly mesh: THREE.InstancedMesh;
  private readonly values = { time: { value: 0 }, strength: { value: 0 }, aspect: { value: 1 } };

  constructor() {
    // From its tail (0) to its head (1), and to both sides.
    const line = new THREE.BufferGeometry();
    line.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    line.setIndex([0, 1, 2, 0, 2, 3]);
    line.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: LINES * 2 }, (_, i) => (i % 2 ? Math.random() : i / 2 / LINES))), 2));
    const material = new THREE.ShaderMaterial({
      uniforms: this.values,
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `
        uniform float time, strength, aspect;
        attribute vec2 seed;
        varying float shown;
        float chance(float n) { return fract(sin(n * 91.345) * 4753.545); }
        void main() {
          float round = time * (0.8 + seed.y * 0.5) + seed.y * 7.0;
          float life = fract(round);
          // Each time somewhere else.
          float dice = floor(round) * 1.7 + seed.x * 53.0;
          float angle = (seed.x + chance(dice) * 0.08) * 6.28318;
          vec2 way = vec2(cos(angle), sin(angle));
          // On the frame of the screen this is 1 long.
          way /= max(abs(way.x), abs(way.y));
          float head = mix(0.82, 1.3, life);
          float tail = max(0.76, head - 0.1 - 0.2 * strength);
          vec2 across = normalize(vec2(-way.y, way.x * aspect));
          float wide = (0.0016 + 0.0026 * strength) * (0.6 + chance(dice + 3.0)) * mix(0.25, 1.0, position.x);
          gl_Position = vec4(way * mix(tail, head, position.x) + across * position.y * wide / vec2(aspect, 1.0) * max(1.0, aspect), 0.0, 1.0);
          float joins = step(chance(dice + 9.0), 0.25 + strength * 0.75);
          shown = joins * position.x * smoothstep(0.0, 0.2, life) * (0.18 + 0.42 * strength) * step(0.001, strength);
        }`,
      fragmentShader: `
        varying float shown;
        void main() { gl_FragColor = vec4(1.0, 1.0, 1.0, shown); }`,
    });
    this.mesh = new THREE.InstancedMesh(line, material, LINES);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 100;
  }

  /** `wind` is his speed as a share of the top speed without a boost. */
  update(dt: number, wind: number, aspect: number, calm: boolean): void {
    const { time, strength } = this.values;
    strength.value = damp(strength.value, clamp((wind - FIRST) / (ALL - FIRST), 0, 1), 4, dt);
    time.value = (time.value + dt * (0.7 + wind * 1.5)) % 1000;
    this.values.aspect.value = aspect;
    this.mesh.visible = !calm && strength.value > 0.01;
  }
}
