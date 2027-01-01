/** 絵の名前。assets/props/<名前>.webp に対応する */
export type PropName =
  | 'blade' | 'fist' | 'table-flip' | 'padlock' | 'ambulance' | 'train' | 'missile' | 'bomb' | 'king' | 'lucky-cat'
  | 'tornado' | 'reaper' | 'zombie' | 'joker' | 'rabbit' | 'boat' | 'trash' | 'chestnut' | 'banana-ice' | 'hot-milk'
  | 'long-neck' | 'telephone' | 'heart' | 'spyglass';

/**
 * カットインの動き。
 * slash: 画面ごと真っ二つ / flip: 天地がひっくり返る / bind: 帯で縛り上げる / drive: 絵が突っ込んでくる /
 * drop: 上から落ちて弾む / rise: 下からせり上がる / spin: 回りながら現れる / rain: 絵が降り注ぐ / pop: 飛び出す
 */
export type CutInMotion = 'slash' | 'flip' | 'bind' | 'drive' | 'drop' | 'rise' | 'spin' | 'rain' | 'pop';

/** 1つの効果の見せ方 */
export interface CutInAct {
  prop: PropName;
  motion: CutInMotion;
  /** 何が起きるかの短い説明 */
  description: string;
  /** 勝敗や強さがひっくり返る、画面全体で見せる効果か */
  isGrand: boolean;
}
