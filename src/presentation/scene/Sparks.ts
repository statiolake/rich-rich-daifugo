import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Points, ShaderMaterial, Vector3,
} from 'three';

const CAPACITY = 2400;

interface BurstOptions {
  count: number;
  speed: number;
  /** 上向きの勢い */
  lift: number;
  size: number;
  lifeSeconds: number;
}

/** 火花と火の粉。決まった数の粒を使い回し、足りなければ古い粒から置き換える */
export class Sparks {
  readonly object: Points<BufferGeometry, ShaderMaterial>;
  private positions = new Float32Array(CAPACITY * 3);
  private colors = new Float32Array(CAPACITY * 3);
  /** 大きさと、残りの寿命の割合 */
  private looks = new Float32Array(CAPACITY * 2);
  private velocities = new Float32Array(CAPACITY * 3);
  private gravities = new Float32Array(CAPACITY);
  private ages = new Float32Array(CAPACITY).fill(1);
  private lives = new Float32Array(CAPACITY).fill(1);
  private next = 0;
  private pendingEmbers = 0;

  constructor() {
    const geometry = new BufferGeometry();
    for (const [name, array, size] of [
      ['position', this.positions, 3], ['color', this.colors, 3], ['look', this.looks, 2],
    ] as const) {
      geometry.setAttribute(name, new BufferAttribute(array, size).setUsage(DynamicDrawUsage));
    }
    this.object = new Points(geometry, new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { pixelsPerUnit: { value: 1 } },
      vertexShader: `
        attribute vec3 color;
        attribute vec2 look;
        uniform float pixelsPerUnit;
        varying vec3 tint;
        void main() {
          tint = color * look.y;
          vec4 view = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = look.y > 0.0 ? look.x * (0.4 + 0.6 * look.y) * pixelsPerUnit / -view.z : 0.0;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        varying vec3 tint;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float core = smoothstep(0.35, 0.0, d) * 2.0 + pow(max(0.0, 1.0 - d), 2.5);
          gl_FragColor = vec4(tint * core, 1.0);
        }`,
    }));
    this.object.frustumCulled = false;
  }

  /** @param pixelHeight 描画先の高さ（px）を視野の高さで割った値 */
  setPixelsPerUnit(value: number): void {
    this.object.material.uniforms.pixelsPerUnit.value = value;
  }

  /** 1点から四方に飛び散る火花 */
  burst(origin: Vector3, color: Color, { count, speed, lift, size, lifeSeconds }: BurstOptions): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (.35 + Math.random() * .9);
      this.emit(
        origin.x, origin.y + .05, origin.z,
        Math.cos(angle) * v, lift * (.2 + Math.random()), Math.sin(angle) * v,
        color, size * (.5 + Math.random()), lifeSeconds * (.5 + Math.random() * .8), -7
      );
    }
  }

  update(dt: number, emberColor: Color, embersPerSecond: number): void {
    this.pendingEmbers += embersPerSecond * dt;
    for (; this.pendingEmbers >= 1; this.pendingEmbers--) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 2 + Math.random() * 6;
      this.emit(
        Math.cos(angle) * radius, -.5, Math.sin(angle) * radius * .8,
        (Math.random() - .5) * .8, .8 + Math.random() * 1.4, (Math.random() - .5) * .8,
        emberColor, .07 + Math.random() * .08, 2.5 + Math.random() * 2, .25
      );
    }

    for (let i = 0; i < CAPACITY; i++) {
      if (this.ages[i] >= this.lives[i]) {
        this.looks[i * 2 + 1] = 0;
        continue;
      }
      this.ages[i] += dt;
      this.velocities[i * 3 + 1] += this.gravities[i] * dt;
      const drag = Math.exp(-dt * 1.4);
      for (let axis = 0; axis < 3; axis++) {
        this.velocities[i * 3 + axis] *= drag;
        this.positions[i * 3 + axis] += this.velocities[i * 3 + axis] * dt;
      }
      this.looks[i * 2 + 1] = Math.max(0, 1 - this.ages[i] / this.lives[i]);
    }
    for (const attribute of Object.values(this.object.geometry.attributes)) attribute.needsUpdate = true;
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }

  private emit(
    x: number, y: number, z: number, vx: number, vy: number, vz: number,
    color: Color, size: number, life: number, gravity: number
  ): void {
    const i = this.next;
    this.next = (this.next + 1) % CAPACITY;
    this.positions.set([x, y, z], i * 3);
    this.velocities.set([vx, vy, vz], i * 3);
    this.colors.set([color.r * 1.6, color.g * 1.6, color.b * 1.6], i * 3);
    this.looks.set([size, 1], i * 2);
    this.gravities[i] = gravity;
    this.ages[i] = 0;
    this.lives[i] = life;
  }
}
