import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, Group, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Points, RepeatWrapping, ShaderMaterial, SRGBColorSpace, Texture,
} from 'three';

const BOKEH_COUNT = 170;

/** 卓のまわりの広間。奥の壁に描いた大広間、遠くの灯り、磨いた床 */
export class Hall {
  readonly object = new Group();
  private wall: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private bokeh: Points<BufferGeometry, ShaderMaterial>;
  private floor: Mesh<CircleGeometry, MeshStandardMaterial>;

  constructor(backdrop: HTMLImageElement) {
    const texture = new Texture(backdrop);
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
    const height = 34;
    this.wall = new Mesh(
      new PlaneGeometry(height * backdrop.naturalWidth / backdrop.naturalHeight, height),
      new MeshBasicMaterial({ map: texture })
    );
    this.wall.position.set(0, 5.5, -26);

    this.floor = new Mesh(new CircleGeometry(40, 64), new MeshStandardMaterial({
      map: drawFloor(), roughness: .32, metalness: .35, envMapIntensity: .25,
    }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = -3.4;
    this.floor.receiveShadow = true;

    this.bokeh = this.createBokeh();
    this.object.add(this.wall, this.floor, this.bokeh);
  }

  setPixelsPerUnit(value: number): void {
    this.bokeh.material.uniforms.pixelsPerUnit.value = value;
  }

  /** @param tint 場面の色。奥の景色にうっすら被せる */
  update(dt: number, tint: Color, accent: Color): void {
    this.wall.material.color.copy(tint);
    const { uniforms } = this.bokeh.material;
    uniforms.time.value += dt;
    (uniforms.accent.value as Color).copy(accent);
  }

  dispose(): void {
    for (const part of [this.wall, this.floor, this.bokeh]) {
      part.geometry.dispose();
      part.material.dispose();
    }
    this.wall.material.map?.dispose();
    this.floor.material.map?.dispose();
  }

  private createBokeh(): Points<BufferGeometry, ShaderMaterial> {
    const positions = new Float32Array(BOKEH_COUNT * 3);
    const seeds = new Float32Array(BOKEH_COUNT);
    for (let i = 0; i < BOKEH_COUNT; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 14 + Math.random() * 22;
      positions.set([Math.sin(angle) * radius, -2 + Math.random() ** 1.5 * 15, -Math.cos(angle) * radius], i * 3);
      seeds[i] = Math.random();
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('seed', new BufferAttribute(seeds, 1));
    return new Points(geometry, new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { time: { value: 0 }, pixelsPerUnit: { value: 1 }, accent: { value: new Color() } },
      vertexShader: `
        attribute float seed;
        uniform float time, pixelsPerUnit;
        uniform vec3 accent;
        varying vec3 tint;
        void main() {
          vec3 p = position;
          p.y += sin(time * 0.2 + seed * 40.0) * 0.5;
          vec4 view = modelViewMatrix * vec4(p, 1.0);
          float twinkle = 0.55 + 0.45 * sin(time * (0.4 + seed) + seed * 80.0);
          tint = mix(accent, vec3(1.0, 0.85, 0.6), seed) * twinkle * (0.07 + seed * 0.16);
          gl_PointSize = (0.35 + seed * seed * 1.5) * pixelsPerUnit / -view.z;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        varying vec3 tint;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float disc = smoothstep(1.0, 0.86, d) * (0.55 + 0.45 * smoothstep(0.5, 0.95, d));
          gl_FragColor = vec4(tint * disc, 1.0);
        }`,
    }));
  }
}

/** 幾何学模様の大理石 */
function drawFloor(): CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0d0a14';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#1c1524';
  ctx.beginPath();
  for (const [x, y] of [[256, 0], [512, 256], [256, 512], [0, 256]]) ctx.lineTo(x, y);
  ctx.fill();
  ctx.strokeStyle = '#7a5622';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.lineWidth = 2;
  for (const inset of [60, 76]) {
    ctx.beginPath();
    for (const [x, y] of [[256, inset], [512 - inset, 256], [256, 512 - inset], [inset, 256]]) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(26, 26);
  texture.anisotropy = 8;
  return texture;
}
