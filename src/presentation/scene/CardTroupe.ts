import {
  BufferAttribute, BufferGeometry, Euler, ExtrudeGeometry, Group, MathUtils, MeshLambertMaterial, Quaternion, Shape, ShapeGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Card } from '../../core/domain/card/Card';
import { Viewport } from '../hooks/useViewport';
import { CardMove } from '../table/cardMoves';
import { CardZone, CardZones } from '../table/cardZones';
import { CARD_ASPECT, handSlot, openHandSlot } from '../table/handLayout';
import { CameraRig } from './CameraRig';
import { CardActor } from './CardActor';
import { CardArt, drawCardBack, drawCardFace } from './cardTextures';
import { SEAT_DISTANCE } from './tableSize';

/** 手札を置く、カメラからの距離 */
const HAND_DISTANCE = 5;
const THICKNESS = .012;
const TABLE_SCALE = 1.16;

/** 手札の見た目。選んでいないときは null */
export interface HandSelection {
  selectableIds: ReadonlySet<string>;
  selectedIds: ReadonlySet<string>;
}

export interface TroupeState {
  /** ゲーム中でなければ null。カードは宙を舞う */
  zones: CardZones | null;
  seats: ReadonlyMap<string, number>;
  localPlayerId: string | null;
  /** 全員の手札の表を見せるか */
  areHandsOpen: boolean;
  selection: HandSelection | null;
  hoveredId: string | null;
  viewport: Viewport;
}

interface TroupeEvents {
  onDeparted: (move: CardMove, position: Vector3) => void;
  /** @param count 一緒に出されたカードの枚数（場に出したときだけ1以上） */
  onLanded: (move: CardMove, position: Vector3, count: number) => void;
}

/** 54枚のカードすべてと、その並べ方 */
export class CardTroupe {
  readonly object = new Group();
  private actors: CardActor[];
  private back: MeshLambertMaterial;
  private edge = new MeshLambertMaterial({ color: '#cbbd9f' });
  private geometry = createCardGeometry();
  private state: TroupeState = {
    zones: null, seats: new Map(), localPlayerId: null, areHandsOpen: false, selection: null, hoveredId: null, viewport: { width: 1, height: 1 },
  };
  private time = 0;
  private needsSnap = true;
  private hasState = false;
  private scratch = { euler: new Euler(), quaternion: new Quaternion(), offset: new Vector3() };

  constructor(deck: readonly Card[], art: CardArt, private rig: CameraRig, events: TroupeEvents) {
    const back = drawCardBack(art);
    // 何枚も重なって見え続けるので、角度で見え方が変わる光沢は付けない
    this.back = new MeshLambertMaterial({ map: back, emissiveMap: back, emissive: '#ffffff', emissiveIntensity: .3 });
    this.actors = deck.map(card => new CardActor(card.id, this.geometry, drawCardFace(card, art), this.back, this.edge, {
      onDeparted: (actor, move) => events.onDeparted(move, actor.object.position),
      onLanded: (actor, move) => {
        const zone = this.state.zones?.get(actor.cardId);
        events.onLanded(move, actor.object.position, zone?.kind === 'field' ? zone.count : 0);
      },
    }));
    this.actors.forEach(actor => this.object.add(actor.object));
  }

  setState(state: TroupeState): void {
    this.state = state;
    // 読み込みが終わる前にゲームが始まっていたら、そこまでの動きを見せずに並べる
    if (!this.hasState) this.needsSnap = true;
    this.hasState = true;
  }

  play(moves: readonly CardMove[], now: number): void {
    const byId = new Map(moves.map(move => [move.cardId, move]));
    for (const actor of this.actors) {
      const move = byId.get(actor.cardId);
      if (move) actor.fly(move, now);
    }
  }

  update(dt: number, now: number): void {
    this.time += dt;
    this.actors.forEach((actor, i) => {
      const zone = this.state.zones?.get(actor.cardId);
      if (zone) this.placeInZone(actor, zone, i);
      else this.placeInVortex(actor, i);
      if (this.needsSnap) actor.snap();
      actor.update(dt, now);
    });
    this.needsSnap = false;
  }

  dispose(): void {
    this.actors.forEach(actor => actor.dispose());
    this.back.map?.dispose();
    this.back.dispose();
    this.edge.dispose();
    this.geometry.dispose();
  }

  private placeInZone(actor: CardActor, zone: CardZone, seed: number): void {
    const { target } = actor;
    target.scale = TABLE_SCALE;
    actor.followRate = 14;
    switch (zone.kind) {
      case 'hand':
        if (zone.playerId === this.state.localPlayerId) this.placeInLocalHand(actor, zone);
        else if (this.state.areHandsOpen) this.placeInOpenHand(actor, zone);
        else this.placeInOpponentHand(actor, zone);
        return;
      case 'field': {
        const step = Math.min(.86, 4.4 / Math.max(1, zone.count - 1));
        const tilt = zone.playIndex === 0 ? 0 : (noise(zone.playIndex) - .5) * .36;
        const along = (zone.index - (zone.count - 1) / 2) * step;
        target.position.set(
          Math.cos(tilt) * along + (noise(zone.playIndex + 50) - .5) * .5,
          .03 + (zone.playIndex * 14 + zone.index) * .0035,
          -Math.sin(tilt) * along + (noise(zone.playIndex + 90) - .5) * .4 - .25
        );
        this.lay(target.quaternion, tilt + (noise(seed) - .5) * .05, true);
        actor.setLook({ brightness: zone.depth === 0 ? 1 : .42, glow: 0 });
        return;
      }
      case 'discard':
        target.position.set(3.05 + (noise(seed) - .5) * .35, .02 + zone.index * THICKNESS, -1.75 + (noise(seed + 60) - .5) * .3);
        this.lay(target.quaternion, (noise(seed + 120) - .5) * 1.2, false);
        actor.setLook({ brightness: 1, glow: 0 });
        return;
      case 'deck':
        target.position.set(-3.05, .02 + zone.index * THICKNESS, -1.75);
        this.lay(target.quaternion, .25, false);
        actor.followRate = 5;
        actor.setLook({ brightness: 1, glow: 0 });
        return;
      case 'removed':
        target.position.set(0, 3.5, -2);
        this.lay(target.quaternion, 3, true);
        target.scale = 0;
        actor.setLook({ brightness: 1, glow: 2, glowColor: '#ff5a1f' });
    }
  }

  private placeInLocalHand(actor: CardActor, { index, count }: Extract<CardZone, { kind: 'hand' }>): void {
    const { selection, hoveredId, viewport } = this.state;
    const slot = handSlot(index, count, viewport);
    const isSelected = selection?.selectedIds.has(actor.cardId) ?? false;
    const isSelectable = selection?.selectableIds.has(actor.cardId) ?? false;
    const isHovered = hoveredId === actor.cardId && selection !== null;
    const lift = (isSelected ? slot.height * .24 : 0) + (isHovered ? slot.height * .1 : 0);

    // 右のカードほど手前に置いて、重なりの順を保つ
    const distance = HAND_DISTANCE - index * .006 - (isHovered ? .05 : 0);
    const { target } = actor;
    this.rig.screenToWorld(slot.x, slot.y - lift, distance, target.position);
    target.quaternion.copy(this.rig.camera.quaternion)
      .multiply(this.scratch.quaternion.setFromEuler(this.scratch.euler.set(0, 0, slot.rotation)));
    target.scale = slot.height * this.rig.worldPerPixel(distance) * (isHovered ? 1.05 : 1);
    actor.followRate = 20;
    actor.setLook({
      brightness: !selection || isSelectable || isSelected ? 1 : .36,
      glow: isSelected ? 1.3 : isSelectable ? .7 : 0,
      glowColor: isSelected ? '#ffb52e' : '#4fb7ff',
    });
  }

  private placeInOpponentHand(actor: CardActor, { playerId, index, count }: Extract<CardZone, { kind: 'hand' }>): void {
    const seat = this.state.seats.get(playerId) ?? 0;
    const yaw = -seat * Math.PI / 2;
    const radius = 7;
    const fan = (index - (count - 1) / 2) * Math.min(.21, 2.4 / Math.max(1, count)) / radius;
    const { target } = actor;
    const { euler, quaternion, offset } = this.scratch;

    target.quaternion.setFromEuler(euler.set(0, yaw, 0))
      .multiply(quaternion.setFromEuler(euler.set(MathUtils.degToRad(52), 0, 0)))
      .multiply(quaternion.setFromEuler(euler.set(0, 0, -fan)));
    // 厚みより広く空けて重ねる。狭いと隣のカードにめり込んで、境目がちらつく
    offset.set(Math.sin(fan) * radius, Math.cos(fan) * radius - radius, -index * THICKNESS * 1.4)
      .applyEuler(euler.set(MathUtils.degToRad(52), 0, 0));
    offset.y += .46;
    offset.z += seat % 2 === 1 ? SEAT_DISTANCE.side : SEAT_DISTANCE.front;
    target.position.copy(offset.applyEuler(euler.set(0, yaw, 0)));
    target.scale = .98;
    actor.setLook({ brightness: 1, glow: 0 });
  }

  /** 席の近くに、表を画面に向けて並べる */
  private placeInOpenHand(actor: CardActor, { playerId, index, count }: Extract<CardZone, { kind: 'hand' }>): void {
    const seat = this.state.seats.get(playerId) ?? 0;
    const slot = openHandSlot(seat, index, count, this.state.viewport);
    // 奥の席をカメラの近くに置くと、卓の上の照明に近づきすぎて白く飛ぶ
    const distance = (seat === 2 ? HAND_DISTANCE * 1.9 : HAND_DISTANCE) - index * .012;
    const { target } = actor;
    this.rig.screenToWorld(slot.x, slot.y, distance, target.position);
    target.quaternion.copy(this.rig.camera.quaternion);
    target.scale = slot.height * this.rig.worldPerPixel(distance);
    actor.followRate = 20;
    actor.setLook({ brightness: 1, glow: 0 });
  }

  /** タイトルで、王冠のまわりを回る */
  private placeInVortex(actor: CardActor, i: number): void {
    const { target } = actor;
    const ring = i % 3;
    const angle = this.time * (.16 + ring * .035) * (ring === 1 ? -1 : 1) + i * 2.399;
    const radius = 4.6 + ring * 1.5 + noise(i) * 1.1;
    target.position.set(
      Math.cos(angle) * radius,
      2.3 + (noise(i + 200) - .5) * 5.4 + Math.sin(this.time * .6 + i) * .18,
      Math.sin(angle) * radius - 1.2
    );
    target.quaternion.setFromEuler(this.scratch.euler.set(
      Math.sin(this.time * .5 + i) * .5, -angle + Math.PI / 2 + this.time * .25 + i, Math.cos(this.time * .37 + i) * .6));
    target.scale = 1.2;
    actor.followRate = 3.2;
    actor.setLook({ brightness: 1, glow: 0 });
  }

  /** 卓に寝かせる */
  private lay(out: Quaternion, yaw: number, isFaceUp: boolean): void {
    const { euler, quaternion } = this.scratch;
    out.setFromEuler(euler.set(0, yaw, 0)).multiply(quaternion.setFromEuler(euler.set(-Math.PI / 2, 0, 0)));
    if (!isFaceUp) out.multiply(quaternion.setFromEuler(euler.set(0, Math.PI, 0)));
  }
}

/** 番号ごとに決まる 0〜1 の値。毎フレーム同じ散らばり方にする */
function noise(seed: number): number {
  const x = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
}

/** 高さ1の角丸のカード。材質は表・裏・側面の順 */
function createCardGeometry(): BufferGeometry {
  const [w, h, r] = [CARD_ASPECT / 2, .5, .055];
  const shape = new Shape();
  shape.moveTo(-w + r, -h).lineTo(w - r, -h).absarc(w - r, -h + r, r, -Math.PI / 2, 0, false)
    .lineTo(w, h - r).absarc(w - r, h - r, r, 0, Math.PI / 2, false)
    .lineTo(-w + r, h).absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false)
    .lineTo(-w, -h + r).absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false);

  const createSide = (): BufferGeometry => {
    const geometry = new ShapeGeometry(shape, 6);
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      uv.setXY(i, (position.getX(i) + w) / (w * 2), (position.getY(i) + h) / (h * 2));
    }
    return geometry.toNonIndexed();
  };
  const face = createSide().translate(0, 0, THICKNESS / 2);
  const back = createSide().rotateY(Math.PI).translate(0, 0, -THICKNESS / 2);
  const body = new ExtrudeGeometry(shape, { depth: THICKNESS, bevelEnabled: false, curveSegments: 6 })
    .translate(0, 0, -THICKNESS / 2);
  // 押し出した立体のふたは表や裏と同じ面に重なってちらつくので、側面だけを使う
  const [, { start, count }] = body.groups;
  const edge = new BufferGeometry();
  for (const [name, { array, itemSize }] of Object.entries(body.attributes)) {
    edge.setAttribute(name, new BufferAttribute(array.slice(start * itemSize, (start + count) * itemSize), itemSize));
  }
  return mergeGeometries([face, back, edge], true);
}

