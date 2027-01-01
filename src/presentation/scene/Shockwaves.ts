import { AdditiveBlending, Color, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';

const POOL_SIZE = 6;
const DURATION = .7;

/** 卓の上を広がって消える光の輪 */
export class Shockwaves {
  readonly object = new Group();
  private waves: { mesh: Mesh<PlaneGeometry, ShaderMaterial>; age: number; radius: number }[];
  private geometry = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

  constructor() {
    this.waves = Array.from({ length: POOL_SIZE }, () => {
      const mesh = new Mesh(this.geometry, new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { progress: { value: 0 }, color: { value: new Color() } },
        vertexShader: `
          varying vec2 p;
          void main() {
            p = position.xz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform float progress;
          uniform vec3 color;
          varying vec2 p;
          void main() {
            float r = length(p);
            float front = 0.95 * progress;
            float ring = smoothstep(0.16, 0.0, abs(r - front)) * step(r, 1.0);
            float glow = smoothstep(front, 0.0, r) * 0.25;
            float fade = (1.0 - progress) * (1.0 - progress);
            gl_FragColor = vec4(color * (ring * 1.5 + glow) * fade, 1.0);
          }`,
      }));
      mesh.visible = false;
      this.object.add(mesh);
      return { mesh, age: DURATION, radius: 1 };
    });
  }

  emit(origin: Vector3, color: Color, radius: number): void {
    const wave = this.waves.reduce((oldest, w) => w.age > oldest.age ? w : oldest);
    wave.age = 0;
    wave.radius = radius;
    wave.mesh.position.set(origin.x, .02, origin.z);
    (wave.mesh.material.uniforms.color.value as Color).copy(color);
  }

  update(dt: number): void {
    for (const wave of this.waves) {
      wave.age += dt;
      const t = wave.age / DURATION;
      wave.mesh.visible = t < 1;
      wave.mesh.scale.setScalar(wave.radius);
      wave.mesh.material.uniforms.progress.value = 1 - (1 - Math.min(1, t)) ** 3;
    }
  }

  dispose(): void {
    this.geometry.dispose();
    this.waves.forEach(({ mesh }) => mesh.material.dispose());
  }
}
