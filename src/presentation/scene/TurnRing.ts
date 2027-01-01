import { AdditiveBlending, Color, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { damping } from './easing';

/** 卓の中央で、手番の人を指し、手番の回る向きに流れる光の輪 */
export class TurnRing {
  readonly object: Mesh<PlaneGeometry, ShaderMaterial>;
  private angle = 0;
  private targetAngle = 0;
  private level = 0;
  private targetLevel = 0;
  private direction = 1;
  private targetDirection = 1;

  constructor() {
    this.object = new Mesh(new PlaneGeometry(5.4, 5.4).rotateX(-Math.PI / 2), new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        angle: { value: 0 }, flow: { value: 0 }, level: { value: 0 }, direction: { value: 1 }, color: { value: new Color() },
      },
      vertexShader: `
        varying vec2 p;
        void main() {
          p = vec2(position.x, position.z);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float angle, flow, level, direction;
        uniform vec3 color;
        varying vec2 p;
        const float PI = 3.14159265;
        void main() {
          float r = length(p);
          float a = atan(p.x, p.y);
          float toSeat = abs(mod(a - angle + PI, 2.0 * PI) - PI);

          float ring = smoothstep(0.07, 0.0, abs(r - 2.05));
          float beam = exp(-toSeat * toSeat * 5.5);

          // 手番の向きを示す山形
          float v = (r - 2.05) / 0.2;
          float chevron = fract((a * direction + flow) * 24.0 / (2.0 * PI) + abs(v) * 0.35);
          float arrows = smoothstep(0.62, 0.7, chevron) * smoothstep(1.0, 0.8, chevron) * step(abs(v), 1.0);

          // 手番の人へ伸びる矢尻
          float spread = (2.68 - r) * 0.34;
          float tip = smoothstep(0.03, 0.0, toSeat * r - spread) * smoothstep(2.3, 2.34, r) * step(r, 2.68);

          float intensity = ring * (0.25 + beam * 2.2) + arrows * (0.22 + beam * 1.3) + tip * 2.6
            + beam * smoothstep(2.7, 1.2, r) * smoothstep(0.2, 2.0, r) * 0.22;
          gl_FragColor = vec4(color * intensity * level, 1.0);
        }`,
    }));
    this.object.position.y = .012;
  }

  /** @param seat 手番の席。誰の手番でもなければ null */
  point(seat: number | null, isReversed: boolean): void {
    this.targetLevel = seat === null ? 0 : 1;
    if (seat !== null) this.targetAngle = -seat * Math.PI / 2;
    this.targetDirection = isReversed ? -1 : 1;
  }

  update(dt: number, color: Color): void {
    const turn = Math.atan2(Math.sin(this.targetAngle - this.angle), Math.cos(this.targetAngle - this.angle));
    this.angle += turn * damping(9, dt);
    this.level += (this.targetLevel - this.level) * damping(6, dt);
    this.direction += (this.targetDirection - this.direction) * damping(5, dt);
    const { uniforms } = this.object.material;
    uniforms.angle.value = this.angle;
    uniforms.level.value = this.level;
    uniforms.direction.value = this.targetDirection;
    // 向きが変わるときは、いったん止まってから逆に流れ出す
    uniforms.flow.value += this.direction * this.targetDirection * dt * .35;
    (uniforms.color.value as Color).copy(color);
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}
