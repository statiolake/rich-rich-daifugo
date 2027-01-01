import {
  CanvasTexture, CatmullRomCurve3, Color, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, MeshPhysicalMaterial,
  Path, RepeatWrapping, Shape, ShapeGeometry, SRGBColorSpace, TubeGeometry, Vector2, Vector3,
} from 'three';
import { TABLE_RADIUS } from './tableSize';

/** 角の丸い長方形に近い楕円 */
function outline(offset: number, count = 160): Vector2[] {
  const exponent = 2 / 3.4;
  return Array.from({ length: count }, (_, i) => {
    const angle = i / count * Math.PI * 2;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    return new Vector2(
      Math.sign(c) * Math.abs(c) ** exponent * (TABLE_RADIUS.x + offset),
      Math.sign(s) * Math.abs(s) ** exponent * (TABLE_RADIUS.z + offset)
    );
  });
}

/** 羅紗を張った、漆と金の卓。羅紗の上面が y = 0 */
export class Table {
  readonly object = new Group();
  private felt: MeshStandardMaterial;

  /** @param crest 中央に象嵌する紋 */
  constructor(crest: HTMLImageElement) {
    const pattern = drawFeltPattern(crest);
    this.felt = new MeshStandardMaterial({
      map: pattern.cloth, bumpMap: pattern.cloth, bumpScale: .6, roughness: .96, envMapIntensity: .15,
    });
    const felt = new Mesh(this.planar(new ShapeGeometry(new Shape(outline(0)))), this.felt);
    felt.receiveShadow = true;

    const gold = new MeshStandardMaterial({ color: '#e8b64c', metalness: 1, roughness: .24 });
    const inlay = new Mesh(
      this.planar(new ShapeGeometry(new Shape(outline(0)))),
      new MeshStandardMaterial({
        color: '#e0b050', metalness: .85, roughness: .35, alphaMap: pattern.inlay, transparent: true, opacity: .62, depthWrite: false,
      })
    );
    inlay.position.y = .004;
    inlay.receiveShadow = true;

    const lacquer = new MeshPhysicalMaterial({
      color: '#2a0c0a', roughness: .28, clearcoat: 1, clearcoatRoughness: .08, metalness: .1,
    });
    const rimShape = new Shape(outline(.78));
    rimShape.holes.push(new Path(outline(.02)));
    const rim = new Mesh(new ExtrudeGeometry(rimShape, {
      depth: .18, bevelEnabled: true, bevelSize: .1, bevelThickness: .12, bevelSegments: 6,
    }).rotateX(-Math.PI / 2), lacquer);
    rim.position.y = -.08;
    rim.castShadow = true;
    rim.receiveShadow = true;
    const apron = new Mesh(new ExtrudeGeometry(new Shape(outline(.6)), { depth: .7, bevelEnabled: false })
      .rotateX(-Math.PI / 2), lacquer);
    apron.position.y = -.82;

    this.object.add(felt, inlay, rim, apron);
    for (const [offset, y, radius] of [[.06, .17, .035], [.42, .225, .022], [.86, .1, .04], [.66, -.5, .05]]) {
      const curve = new CatmullRomCurve3(outline(offset, 90).map(p => new Vector3(p.x, y, p.y)), true);
      this.object.add(new Mesh(new TubeGeometry(curve, 260, radius, 8, true), gold));
    }
  }

  setFeltColor(color: Color): void {
    this.felt.color.copy(color);
  }

  dispose(): void {
    this.object.traverse(child => {
      if (!(child instanceof Mesh)) return;
      child.geometry.dispose();
      const material = child.material as MeshStandardMaterial;
      material.map?.dispose();
      material.alphaMap?.dispose();
      material.dispose();
    });
  }

  /** 形の全体に模様が1枚広がるように UV を振り、水平に寝かせる */
  private planar(geometry: ShapeGeometry): ShapeGeometry {
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      uv.setXY(i, position.getX(i) / (TABLE_RADIUS.x * 2) + .5, position.getY(i) / (TABLE_RADIUS.z * 2) + .5);
    }
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  }
}

/** 羅紗の織り目と、金の象嵌。色は材質で付けるので、どちらも白黒で描く */
function drawFeltPattern(crest: HTMLImageElement): { cloth: CanvasTexture; inlay: CanvasTexture } {
  const width = 2048;
  const height = Math.round(width * TABLE_RADIUS.z / TABLE_RADIUS.x);
  const create = (): CanvasRenderingContext2D => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d')!;
  };

  const cloth = create();
  const glow = cloth.createRadialGradient(width / 2, height / 2, 100, width / 2, height / 2, width * .56);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(1, '#8c8c8c');
  cloth.fillStyle = glow;
  cloth.fillRect(0, 0, width, height);
  const image = cloth.getImageData(0, 0, width, height);
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = (Math.random() - .5) * 34;
    for (let channel = 0; channel < 3; channel++) image.data[i + channel] += grain;
  }
  cloth.putImageData(image, 0, 0);

  const inlay = create();
  inlay.fillStyle = '#000';
  inlay.fillRect(0, 0, width, height);
  inlay.strokeStyle = '#fff';
  inlay.fillStyle = '#fff';
  const unit = width / (TABLE_RADIUS.x * 2);
  const trace = (offset: number, lineWidth: number) => {
    inlay.lineWidth = lineWidth;
    inlay.beginPath();
    outline(offset).forEach(p => inlay.lineTo(width / 2 + p.x * unit, height / 2 + p.y * unit));
    inlay.closePath();
    inlay.stroke();
  };
  trace(-.3, 7);
  trace(-.4, 2);

  // 四隅の扇
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    inlay.save();
    inlay.translate(width / 2 + sx * 4.35 * unit, height / 2 + sy * 2.95 * unit);
    inlay.scale(-sx, -sy);
    inlay.lineWidth = 3;
    for (let r = 1; r <= 5; r++) {
      inlay.beginPath();
      inlay.arc(0, 0, r * 34, 0, Math.PI / 2);
      inlay.stroke();
    }
    for (let k = 0; k <= 8; k++) {
      const angle = k / 8 * Math.PI / 2;
      inlay.beginPath();
      inlay.moveTo(Math.cos(angle) * 34, Math.sin(angle) * 34);
      inlay.lineTo(Math.cos(angle) * 170, Math.sin(angle) * 170);
      inlay.stroke();
    }
    inlay.restore();
  }

  // 象嵌の濃さは明るさで決まるので、金色の紋の透過を白黒に直して重ねる
  const mark = create();
  const size = 4.1 * unit;
  mark.drawImage(crest, width / 2 - size / 2, height / 2 - size / 2, size, size);
  mark.globalCompositeOperation = 'source-in';
  mark.fillStyle = '#fff';
  mark.fillRect(0, 0, width, height);
  inlay.drawImage(mark.canvas, 0, 0);
  inlay.lineWidth = 5;
  inlay.beginPath();
  inlay.arc(width / 2, height / 2, 2.45 * unit, 0, Math.PI * 2);
  inlay.stroke();

  const clothTexture = new CanvasTexture(cloth.canvas);
  clothTexture.colorSpace = SRGBColorSpace;
  clothTexture.wrapS = clothTexture.wrapT = RepeatWrapping;
  clothTexture.anisotropy = 8;
  const inlayTexture = new CanvasTexture(inlay.canvas);
  inlayTexture.anisotropy = 8;
  return { cloth: clothTexture, inlay: inlayTexture };
}
