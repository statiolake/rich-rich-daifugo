import { AdditiveBlending, Color, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { seatsToNextTurn } from '../table/seats';
import { damping } from './easing';

/** 卓の中央で手番の人を指す光の輪。針も矢印も、手番の回る向きに動く */
export class TurnRing {
  readonly object: Mesh<PlaneGeometry, ShaderMaterial>;
  private seat: number | null = null;
  /** 何周したかも含む、針の角度 */
  private angle = 0;
  private targetAngle = 0;
  private hasPendingSkip = false;
  private level = 0;
  private targetLevel = 0;
  /** 1 が席の番号の増える向き、-1 が逆。切り替わる途中は間の値になる */
  private direction = 1;
  private targetDirection = 1;
  /** 向きが変わった直後に速く流す勢い（0〜1） */
  private surge = 0;

  constructor() {
    this.object = new Mesh(new PlaneGeometry(5.4, 5.4).rotateX(-Math.PI / 2), new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        angle: { value: 0 }, lag: { value: 0 }, flow: { value: 0 }, level: { value: 0 }, direction: { value: 1 }, color: { value: new Color() },
      },
      vertexShader: `
        varying vec2 p;
        void main() {
          p = vec2(position.x, position.z);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float angle, lag, flow, level, direction;
        uniform vec3 color;
        varying vec2 p;
        const float PI = 3.14159265;
        void main() {
          float r = length(p);
          float a = atan(p.x, p.y);
          float offset = mod(a - angle + PI, 2.0 * PI) - PI;
          float toSeat = abs(offset);

          float ring = smoothstep(0.07, 0.0, abs(r - 2.05));
          // 動いている間は、通ってきた側に尾を引く
          float trail = offset * lag < 0.0 ? 1.0 + abs(lag) * 2.5 : 1.0;
          float beam = exp(-toSeat * toSeat * 5.5 / (trail * trail));

          // 手番の回る向きを指す山形。向きが変わる途中では、平らになってから反対へ折れる
          float v = (r - 2.05) / 0.2;
          float chevron = fract((a + flow) * 24.0 / (2.0 * PI) - abs(v) * 0.35 * direction);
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
    const direction = isReversed ? -1 : 1;
    if (direction !== this.targetDirection) this.surge = 1;
    this.targetDirection = direction;
    this.targetLevel = seat === null ? 0 : 1;
    if (seat !== null) {
      if (this.seat === null) {
        // 見えないうちに、最初の人へ向けておく
        this.angle = this.targetAngle = -seat * Math.PI / 2;
      } else {
        this.targetAngle -= direction * seatsToNextTurn(this.seat, seat, isReversed, this.hasPendingSkip) * Math.PI / 2;
      }
      this.hasPendingSkip = false;
    }
    this.seat = seat;
  }

  /** 次に手番が移るときに、誰かが飛ばされる。自分に戻ってくる場合でも、飛ばされた人の前を通って一周する */
  expectSkip(): void {
    this.hasPendingSkip = true;
  }

  update(dt: number, color: Color): void {
    this.angle += (this.targetAngle - this.angle) * damping(6.5, dt);
    this.level += (this.targetLevel - this.level) * damping(6, dt);
    this.direction += (this.targetDirection - this.direction) * damping(5, dt);
    this.surge *= 1 - damping(1.6, dt);
    const { uniforms } = this.object.material;
    uniforms.angle.value = this.angle;
    uniforms.level.value = this.level;
    uniforms.lag.value = this.targetAngle - this.angle;
    uniforms.direction.value = this.direction;
    // 向きが変わるときは、いったん止まってから逆に流れ出す
    uniforms.flow.value += this.direction * dt * (.35 + this.surge * 2.6);
    (uniforms.color.value as Color).copy(color);
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}
