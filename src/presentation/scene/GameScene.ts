import {
  Color, DirectionalLight, HalfFloatType, HemisphereLight, MathUtils, NeutralToneMapping, PCFSoftShadowMap, PMREMGenerator,
  PointLight, Scene, SpotLight, Texture, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Card } from '../../core/domain/card/Card';
import { Viewport } from '../hooks/useViewport';
import { CardMove, CardMoveKind } from '../table/cardMoves';
import { CameraRig, SceneMode } from './CameraRig';
import { CardTroupe, TroupeState } from './CardTroupe';
import { CoinRain } from './CoinRain';
import { Crown } from './Crown';
import { damping } from './easing';
import { gradingShader } from './gradingShader';
import { Hall } from './Hall';
import { MOODS, Mood, MoodName } from './Mood';
import { SceneArt } from './sceneArt';
import { Shockwaves } from './Shockwaves';
import { Sparks } from './Sparks';
import { Table } from './Table';
import { TurnRing } from './TurnRing';

export interface SceneState extends TroupeState {
  mode: SceneMode;
  mood: MoodName;
  /** 手番の席。誰の手番でもなければ null */
  currentSeat: number | null;
  isReversed: boolean;
}

interface SceneEvents {
  onCardDeparted: (kind: CardMoveKind) => void;
  /** @param weight 場に出したカードの迫力（0〜1）。それ以外は 0 */
  onCardLanded: (kind: CardMoveKind, weight: number) => void;
}

/** 塗りつぶす画素が増えすぎないように、高精細な画面でも抑える */
const MAX_PIXEL_RATIO = 1.75;

/** 3D の画面全体。state を渡すと、そこへ向かって動き続ける */
export class GameScene {
  private renderer: WebGLRenderer;
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private grading = new ShaderPass(gradingShader);
  private environment: Texture;
  private scene = new Scene();
  private rig: CameraRig;
  private cards: CardTroupe;
  private table: Table;
  private ring = new TurnRing();
  private sparks = new Sparks();
  private shockwaves = new Shockwaves();
  private crown = new Crown();
  private coins = new CoinRain();
  private hall: Hall;
  private key = new SpotLight('#ffffff', 150, 34, .6, .85, 1.7);
  private accents = [new PointLight('#ffffff', 16, 18, 1.8), new PointLight('#ffffff', 16, 18, 1.8)];
  private mode: SceneMode = 'title';
  private targetMood: Mood = MOODS.calm;
  private mood: Mood = {
    felt: MOODS.calm.felt.clone(), key: MOODS.calm.key.clone(), accent: MOODS.calm.accent.clone(),
    sky: MOODS.calm.sky.clone(), embers: 0,
  };
  private impact = 0;
  private flash = 0;
  private lastFrameAt = performance.now();

  /**
   * @param container 描画先を中に加える要素
   * @param reducesMotion 揺れや閃光を出さないか
   * @throws WebGL が使えないとき
   */
  constructor(
    container: HTMLElement, deck: readonly Card[], art: SceneArt, private reducesMotion: boolean, events: SceneEvents
  ) {
    this.renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    const pmrem = new PMREMGenerator(this.renderer);
    this.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
    pmrem.dispose();
    this.scene.environment = this.environment;
    this.scene.environmentIntensity = .5;

    this.rig = new CameraRig(reducesMotion);
    this.table = new Table(art.crest);
    this.hall = new Hall(art.hall);
    this.cards = new CardTroupe(deck, art.cards, this.rig, {
      onDeparted: move => events.onCardDeparted(move.kind),
      onLanded: (move, position, count) => events.onCardLanded(move.kind, this.land(move, position, count)),
    });
    this.addLights();
    this.scene.add(
      this.hall.object, this.table.object, this.ring.object, this.shockwaves.object, this.cards.object,
      this.crown.object, this.coins.object, this.sparks.object
    );

    this.composer = new EffectComposer(
      this.renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }));
    // 白いカードまで光らないように、1より明るい部分だけをにじませる
    this.bloom = new UnrealBloomPass(new Vector2(1, 1), .5, .7, 1);
    this.composer.addPass(new RenderPass(this.scene, this.rig.camera));
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.composer.addPass(this.grading);
    this.renderer.setAnimationLoop(now => this.render(now));
  }

  setState(state: SceneState): void {
    this.mode = state.mode;
    this.targetMood = MOODS[state.mood];
    this.rig.setMode(state.mode);
    this.ring.point(state.currentSeat, state.isReversed);
    this.coins.setFalling(state.mode === 'result');
    this.cards.setState(state);
    this.resize(state.viewport);
  }

  play(moves: readonly CardMove[]): void {
    this.cards.play(moves, performance.now());
  }

  /** 次に手番が移るときに、誰かが飛ばされることを伝える */
  expectSkip(): void {
    this.ring.expectSkip();
  }

  /** 効果が1つ起きるたびの衝撃。@param weight 迫力（0〜1） */
  jolt(weight: number): void {
    this.rig.shake(.12 + weight * .4);
    this.impact = Math.max(this.impact, .25 + weight * .5);
  }

  /** 大きな効果の衝撃。画面が揺れて光り、卓に波が走る */
  strike(): void {
    this.rig.shake(.9);
    this.impact = 1;
    this.flash = .55;
    const center = new Vector3(0, 0, -.2);
    this.shockwaves.emit(center, this.targetMood.accent, 7);
    this.sparks.burst(center, this.targetMood.accent, { count: 420, speed: 8, lift: 6, size: .2, lifeSeconds: 1.4 });
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    for (const part of [
      this.cards, this.table, this.ring, this.sparks, this.shockwaves, this.crown, this.coins, this.hall,
    ]) part.dispose();
    this.environment.dispose();
    this.bloom.dispose();
    this.grading.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private addLights(): void {
    this.key.position.set(1.5, 11, 2.5);
    this.key.target.position.set(0, 0, 0);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -.0004;
    this.key.shadow.normalBias = .02;
    this.key.shadow.radius = 5;
    this.accents[0].position.set(-7.5, 3.2, -3);
    this.accents[1].position.set(7.5, 3.2, -3);
    // 手前に立てた手札を正面から照らす
    const fill = new DirectionalLight('#fff4e0', .3);
    fill.position.set(0, 8, 12);
    this.scene.add(this.key, this.key.target, ...this.accents, fill, new HemisphereLight('#8fa0ff', '#2a1408', .35));
  }

  /** 着地の演出。出したカードの枚数が多いほど派手になる */
  private land({ kind }: CardMove, position: Vector3, count: number): number {
    if (kind !== 'play') return 0;
    const weight = MathUtils.clamp(.2 + (count - 1) * .22, 0, 1);
    this.sparks.burst(position, this.mood.accent, {
      count: 14 + Math.round(weight * 30), speed: 1.6 + weight * 3, lift: 1.6 + weight * 2, size: .09, lifeSeconds: .55,
    });
    this.shockwaves.emit(position, this.mood.accent, 1.1 + weight * 1.8);
    if (count >= 3) {
      this.rig.shake(.16);
      this.impact = Math.max(this.impact, weight * .5);
    }
    return weight;
  }

  private resize({ width, height }: Viewport): void {
    const pixelRatio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    const size = this.renderer.getSize(new Vector2());
    if (size.x === width && size.y === height && this.renderer.getPixelRatio() === pixelRatio) return;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.rig.resize({ width, height });
    const pixelsPerUnit = height * pixelRatio / this.rig.worldPerPixel(1) / height;
    this.sparks.setPixelsPerUnit(pixelsPerUnit);
    this.hall.setPixelsPerUnit(pixelsPerUnit);
  }

  private render(now: number): void {
    // 裏に回っていたタブが戻ったとき、一気に進まないようにする
    const dt = Math.min(.05, (now - this.lastFrameAt) / 1000);
    this.lastFrameAt = now;

    this.blendMood(dt);
    this.rig.update(dt);
    this.cards.update(dt, performance.now());
    this.rig.applyShake();
    this.ring.update(dt, this.mood.accent);
    this.sparks.update(dt, this.mood.accent, this.reducesMotion ? 0 : this.mood.embers);
    this.shockwaves.update(dt);
    this.crown.update(dt, this.mode !== 'table');
    this.coins.update(dt);
    this.hall.update(dt, this.mood.sky, this.mood.accent);

    this.impact *= Math.exp(-dt * 4);
    this.flash *= Math.exp(-dt * 9);
    this.grading.uniforms.impact.value = this.reducesMotion ? 0 : this.impact;
    this.grading.uniforms.flash.value = this.reducesMotion ? 0 : this.flash;
    this.composer.render(dt);
  }

  private blendMood(dt: number): void {
    const amount = damping(2.4, dt);
    for (const key of ['felt', 'key', 'accent', 'sky'] as const) {
      (this.mood[key] as Color).lerp(this.targetMood[key], amount);
    }
    this.mood.embers += (this.targetMood.embers - this.mood.embers) * amount;
    this.table.setFeltColor(this.mood.felt);
    this.key.color.copy(this.mood.key);
    this.accents.forEach(light => light.color.copy(this.mood.accent));
  }
}
