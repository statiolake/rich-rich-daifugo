import {
  AdditiveBlending, BufferGeometry, Color, Group, Mesh, MeshLambertMaterial, PlaneGeometry, Quaternion,
  ShaderMaterial, Texture, Vector3,
} from 'three';
import { CardMove } from '../table/cardMoves';
import { createPose, Pose } from './Pose';
import { damping, easeInOut, easeOut } from './easing';

interface Flight {
  move: CardMove;
  startsAt: number;
  from: Pose;
  hasStarted: boolean;
}

interface CardActorEvents {
  onDeparted: (actor: CardActor, move: CardMove) => void;
  onLanded: (actor: CardActor, move: CardMove) => void;
}

const FORWARD = new Vector3(0, 0, 1);
/** 投げたときに回る角度 */
const PLAY_SPIN = Math.PI * 1.5;

/**
 * 照明で照らす分と、自分で光る分。自分で光る分を多めにして、照明の当たらない場所や
 * 色の付いた照明の下でも数字を読めるようにする。強い照明の下でも、にじむほど明るくはならない
 */
const FACE_LIGHT = { diffuse: .42, emissive: .46 };

const glowGeometry = new PlaneGeometry(1.35, 1.64);

/** 1枚のカード。いつも target に向かい、move を渡されたときはその軌道で飛ぶ */
export class CardActor {
  readonly object = new Group();
  readonly target = createPose();
  /** 飛んでいないときに target へ近づく速さ */
  followRate = 14;
  private face: MeshLambertMaterial;
  private glow: Mesh<PlaneGeometry, ShaderMaterial>;
  private flight: Flight | null = null;
  private brightness = 1;
  private targetBrightness = 1;
  private glowLevel = 0;
  private targetGlow = 0;
  private spin = new Quaternion();

  constructor(
    readonly cardId: string,
    geometry: BufferGeometry,
    faceTexture: Texture,
    back: MeshLambertMaterial,
    edge: MeshLambertMaterial,
    private events: CardActorEvents
  ) {
    // 照明が映り込むと数字が白く飛ぶので、表だけは光沢のない材質にする
    this.face = new MeshLambertMaterial({ map: faceTexture, emissiveMap: faceTexture, emissive: '#ffffff' });
    const body = new Mesh(geometry, [this.face, back, edge]);
    body.castShadow = true;
    body.receiveShadow = true;
    this.glow = new Mesh(glowGeometry, createGlowMaterial());
    this.glow.position.z = -.012;
    this.glow.visible = false;
    this.object.add(body, this.glow);
  }

  get isFlying(): boolean {
    return this.flight !== null;
  }

  /** いまの位置から、delayMs 後に target へ向かって飛び立つ */
  fly(move: CardMove, now: number): void {
    // 描画が遅れて前の動きが終わっていなければ、着いたところから始める。途中の向きから飛ぶと、伏せたカードの表が見えてしまう
    if (this.flight && now >= this.flight.startsAt + this.flight.move.durationMs) this.snap();
    this.flight = { move, startsAt: now + move.delayMs, from: createPose(), hasStarted: false };
  }

  /** target の位置にすぐ置く */
  snap(): void {
    this.flight = null;
    this.object.position.copy(this.target.position);
    this.object.quaternion.copy(this.target.quaternion);
    this.object.scale.setScalar(this.target.scale);
  }

  setLook({ brightness, glow, glowColor }: { brightness: number; glow: number; glowColor?: string }): void {
    this.targetBrightness = brightness;
    this.targetGlow = glow;
    if (glowColor) (this.glow.material.uniforms.color.value as Color).set(glowColor);
  }

  update(dt: number, now: number): void {
    if (this.flight) this.advanceFlight(this.flight, now);
    else this.follow(dt);

    const fade = damping(10, dt);
    this.brightness += (this.targetBrightness - this.brightness) * fade;
    this.glowLevel += (this.targetGlow - this.glowLevel) * fade;
    this.face.color.setScalar(FACE_LIGHT.diffuse * this.brightness);
    this.face.emissiveIntensity = FACE_LIGHT.emissive * this.brightness;
    this.glow.visible = this.glowLevel > .01;
    this.glow.material.uniforms.level.value = this.glowLevel;
    this.object.visible = this.object.scale.x > .01;
  }

  dispose(): void {
    this.face.map?.dispose();
    this.face.dispose();
    this.glow.material.dispose();
  }

  private follow(dt: number): void {
    const amount = damping(this.followRate, dt);
    this.object.position.lerp(this.target.position, amount);
    this.object.quaternion.slerp(this.target.quaternion, amount);
    this.object.scale.setScalar(this.object.scale.x + (this.target.scale - this.object.scale.x) * amount);
  }

  private advanceFlight(flight: Flight, now: number): void {
    if (now < flight.startsAt) return;
    const { move, from } = flight;
    if (!flight.hasStarted) {
      flight.hasStarted = true;
      from.position.copy(this.object.position);
      from.quaternion.copy(this.object.quaternion);
      from.scale = this.object.scale.x;
      this.events.onDeparted(this, move);
    }

    const t = Math.min(1, (now - flight.startsAt) / move.durationMs);
    const isThrown = move.kind === 'play' || move.kind === 'deal';
    const progress = isThrown ? easeOut(t) : easeInOut(t);
    const { position, quaternion } = this.object;
    position.lerpVectors(from.position, this.target.position, progress);
    position.y += arcHeight(move) * 4 * progress * (1 - progress);
    quaternion.slerpQuaternions(from.quaternion, this.target.quaternion, easeInOut(Math.min(1, t * 1.25)));
    if (move.kind === 'play') {
      quaternion.multiply(this.spin.setFromAxisAngle(FORWARD, PLAY_SPIN * (1 - progress) * Math.min(1, t * 6)));
    }
    this.object.scale.setScalar(from.scale + (this.target.scale - from.scale) * progress);

    if (t >= 1) {
      this.flight = null;
      this.events.onLanded(this, move);
    }
  }
}

function arcHeight({ kind }: CardMove): number {
  switch (kind) {
    case 'play': return .9;
    case 'deal': return .5;
    case 'sweep': return .25;
    case 'pass': return 1.3;
    case 'draw': return 1.1;
    case 'gather': return .6;
    case 'burn': return 1.6;
  }
}

function createGlowMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { color: { value: new Color('#ffcc55') }, level: { value: 0 } },
    vertexShader: `
      varying vec2 p;
      void main() {
        p = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 color;
      uniform float level;
      varying vec2 p;
      void main() {
        vec2 q = abs(p) - vec2(0.3, 0.44);
        float d = length(max(q, 0.0)) - 0.055;
        float line = smoothstep(0.02, 0.0, abs(d - 0.006));
        float halo = exp(-max(d, 0.0) * 55.0);
        gl_FragColor = vec4(color * (line * 1.7 + halo * 0.5) * level, 1.0);
      }`,
  });
}
