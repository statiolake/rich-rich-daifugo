import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { Viewport } from '../hooks/useViewport';

const FOV = 38;
/** 卓が画面の横幅に収まるために見えていてほしい幅の半分 */
const TABLE_HALF_WIDTH = 5.7;

export type SceneMode = 'title' | 'table' | 'result';

interface Shot {
  position: Vector3;
  target: Vector3;
}

/** 場面ごとの構図へ滑らかに移り、衝撃で揺れるカメラ */
export class CameraRig {
  readonly camera = new PerspectiveCamera(FOV, 1, 0.1, 120);
  private viewport: Viewport = { width: 1, height: 1 };
  private mode: SceneMode = 'title';
  private position = new Vector3(0, 2.2, 15);
  private target = new Vector3(0, 2.4, 0);
  private trauma = 0;
  private zoom = 0;
  private time = 0;

  constructor(private reducesMotion: boolean) {}

  resize(viewport: Viewport): void {
    this.viewport = viewport;
    this.camera.aspect = viewport.width / viewport.height;
    this.camera.updateProjectionMatrix();
  }

  setMode(mode: SceneMode): void {
    this.mode = mode;
  }

  /** @param strength 0〜1。重なるとより強く揺れる */
  shake(strength: number): void {
    if (this.reducesMotion) return;
    this.trauma = Math.min(1, this.trauma + strength);
    this.zoom = Math.max(this.zoom, strength);
  }

  update(dt: number): void {
    this.time += dt;
    const { position, target } = this.shot();
    const follow = 1 - Math.exp(-dt * 2.6);
    this.position.lerp(position, follow);
    this.target.lerp(target, follow);

    this.camera.position.copy(this.position);
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();

    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.zoom *= Math.exp(-dt * 7);
  }

  /** 揺れを加える。手札の位置を決めたあとに呼ぶと、手札だけが余計に動くことがない */
  applyShake(): void {
    const amount = this.trauma * this.trauma * 0.022;
    const wave = (speed: number, phase: number) => Math.sin(this.time * speed + phase);
    this.camera.rotateX(amount * wave(71, 0) * wave(37, 1));
    this.camera.rotateY(amount * wave(63, 2) * wave(41, 3));
    this.camera.rotateZ(amount * wave(57, 4));
    this.camera.translateZ(-this.zoom * 0.35);
    this.camera.updateMatrixWorld();
  }

  /** 画面上の点（px）に見える、カメラから distance だけ前の位置 */
  screenToWorld(x: number, y: number, distance: number, out: Vector3): Vector3 {
    const { width, height } = this.viewport;
    const unit = this.worldPerPixel(distance);
    return out
      .set((x - width / 2) * unit, (height / 2 - y) * unit, -distance)
      .applyMatrix4(this.camera.matrixWorld);
  }

  worldPerPixel(distance: number): number {
    return 2 * distance * Math.tan(MathUtils.degToRad(FOV / 2)) / this.viewport.height;
  }

  private shot(): Shot {
    const aspect = this.viewport.width / this.viewport.height;
    const halfWidthPerDistance = Math.tan(MathUtils.degToRad(FOV / 2)) * aspect;
    const sway = this.reducesMotion ? 0 : 1;
    switch (this.mode) {
      case 'title':
        return {
          position: new Vector3(Math.sin(this.time * 0.13) * 0.9 * sway, 2.1 + Math.sin(this.time * 0.21) * 0.25 * sway, 13),
          target: new Vector3(0, 2.3, 0),
        };
      case 'result':
        return {
          position: new Vector3(Math.sin(this.time * 0.25) * 1.6 * sway, 4.6, 12),
          target: new Vector3(0, 1.9, 0),
        };
      case 'table': {
        const distance = MathUtils.clamp(TABLE_HALF_WIDTH / halfWidthPerDistance, 10.6, 21);
        const elevation = MathUtils.degToRad(57);
        const target = new Vector3(0, 0, 0.75);
        return {
          position: target.clone().add(new Vector3(
            Math.sin(this.time * 0.17) * 0.12 * sway, Math.sin(elevation) * distance, Math.cos(elevation) * distance)),
          target,
        };
      }
    }
  }
}
