import { CylinderGeometry, DynamicDrawUsage, InstancedMesh, MeshStandardMaterial, Object3D } from 'three';

const COUNT = 140;
const FLOOR = -3;
const CEILING = 11;

/** 結果の画面で降り続ける金貨 */
export class CoinRain {
  readonly object: InstancedMesh<CylinderGeometry, MeshStandardMaterial>;
  private coins = Array.from({ length: COUNT }, () => ({
    x: (Math.random() - .5) * 17,
    // 降り始めは上にためておき、画面の外から落とす
    y: CEILING + Math.random() * (CEILING - FLOOR),
    z: (Math.random() - .7) * 10,
    speed: 2.4 + Math.random() * 2.4,
    spin: 2 + Math.random() * 5,
    phase: Math.random() * 6,
  }));
  private dummy = new Object3D();
  private time = 0;
  private isFalling = false;

  constructor() {
    this.object = new InstancedMesh(
      new CylinderGeometry(.17, .17, .035, 28),
      new MeshStandardMaterial({ color: '#ffcb4d', metalness: 1, roughness: .2, envMapIntensity: 1.6 }),
      COUNT
    );
    this.object.instanceMatrix.setUsage(DynamicDrawUsage);
    this.object.frustumCulled = false;
  }

  setFalling(isFalling: boolean): void {
    if (isFalling && !this.isFalling) {
      for (const coin of this.coins) coin.y = CEILING + Math.random() * (CEILING - FLOOR);
    }
    this.isFalling = isFalling;
    this.object.visible = isFalling;
  }

  update(dt: number): void {
    if (!this.isFalling) return;
    this.time += dt;
    this.coins.forEach((coin, i) => {
      coin.y -= coin.speed * dt;
      if (coin.y < FLOOR) coin.y += CEILING - FLOOR;
      this.dummy.position.set(coin.x, coin.y, coin.z);
      this.dummy.rotation.set(this.time * coin.spin + coin.phase, coin.phase, this.time * coin.spin * .6);
      this.dummy.updateMatrix();
      this.object.setMatrixAt(i, this.dummy.matrix);
    });
    this.object.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
    this.object.dispose();
  }
}
