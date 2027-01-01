import {
  CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  SphereGeometry, TorusGeometry,
} from 'three';
import { damping } from './easing';

const POINTS = 8;
const RADIUS = 1.15;
const HEIGHT = 1.5;

/** タイトルと結果で宙に浮く、大富豪の冠 */
export class Crown {
  readonly object = new Group();
  private level = 0;
  private time = 0;

  constructor() {
    const gold = new MeshStandardMaterial({ color: '#f2bd4a', metalness: 1, roughness: .18, side: DoubleSide, envMapIntensity: 1.5 });
    const ruby = new MeshPhysicalMaterial({ color: '#d30b33', roughness: .05, clearcoat: 1, emissive: '#8a0018', emissiveIntensity: .8 });
    const sapphire = new MeshPhysicalMaterial({ color: '#1c5cff', roughness: .05, clearcoat: 1, emissive: '#0a2aa0', emissiveIntensity: .8 });
    const velvet = new MeshStandardMaterial({ color: '#6d0b24', roughness: .9 });

    // 上の縁を波打たせて、先の尖った冠の形にする
    const wall = new CylinderGeometry(RADIUS * 1.22, RADIUS, HEIGHT, POINTS * 16, 12, true);
    const { position } = wall.attributes;
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      const level = y / HEIGHT + .5;
      const phase = Math.atan2(z, x) / (Math.PI * 2) * POINTS;
      const peak = Math.abs((phase - Math.floor(phase)) * 2 - 1);
      position.setY(i, (level * (.34 + .66 * peak ** 1.6) - .5) * HEIGHT);
      const flare = 1 + level * level * peak * .12;
      position.setX(i, x * flare);
      position.setZ(i, z * flare);
    }
    wall.computeVertexNormals();
    this.object.add(new Mesh(wall, gold));

    for (const [y, tube] of [[-HEIGHT / 2, .1], [-HEIGHT / 2 + .36, .05]]) {
      const band = new Mesh(new TorusGeometry(RADIUS * (1.02 + (y + HEIGHT / 2) * .12), tube, 16, 96), gold);
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      this.object.add(band);
    }
    const cap = new Mesh(new SphereGeometry(RADIUS * .96, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), velvet);
    cap.position.y = -HEIGHT / 2;
    cap.scale.y = .8;
    this.object.add(cap);

    for (let i = 0; i < POINTS; i++) {
      const angle = i / POINTS * Math.PI * 2;
      const pearl = new Mesh(new SphereGeometry(.12, 24, 16), gold);
      const top = RADIUS * 1.22 * 1.12;
      pearl.position.set(Math.cos(angle) * top, HEIGHT / 2 + .08, Math.sin(angle) * top);
      const gem = new Mesh(new IcosahedronGeometry(.13, 0), i % 2 ? ruby : sapphire);
      gem.position.set(Math.cos(angle) * RADIUS * 1.06, -HEIGHT / 2 + .18, Math.sin(angle) * RADIUS * 1.06);
      this.object.add(pearl, gem);
    }
  }

  update(dt: number, isShown: boolean): void {
    this.time += dt;
    this.level += ((isShown ? 1 : 0) - this.level) * damping(isShown ? 2.5 : 5, dt);
    this.object.visible = this.level > .02;
    this.object.scale.setScalar(this.level);
    this.object.position.set(0, 2.4 + Math.sin(this.time * .9) * .12 + (1 - this.level) * 3, 0);
    this.object.rotation.set(.22, this.time * .45, Math.sin(this.time * .5) * .05);
  }

  dispose(): void {
    this.object.traverse(child => {
      if (!(child instanceof Mesh)) return;
      child.geometry.dispose();
      (child.material as MeshStandardMaterial).dispose();
    });
  }
}
