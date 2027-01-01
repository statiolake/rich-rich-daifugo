import faces from '../../assets/characters/faces.json';
import { GameState } from '../../core/domain/game/GameState';

/** 表情。fierce は効果を起こしたとき、joy と sad は上がったあとに使う */
export type Expression = 'calm' | 'fierce' | 'joy' | 'sad';

/** 腰から上の立ち絵（縦横比 3:4）と、その中の顔の位置 */
export interface PortraitArt {
  url: string;
  /** 両目の間の位置（x, y）と、あごから生え際までの高さ（size）。絵の幅と高さに対する割合 */
  face: { x: number; y: number; size: number };
}

export interface Character {
  /** この人を表す色 */
  color: string;
  portraits: Readonly<Record<Expression, PortraitArt>>;
}

const portraitUrls = import.meta.glob<string>('../../assets/characters/*.webp', {
  eager: true, import: 'default', query: '?url',
});

const createCharacter = (name: 'heiress' | 'dealer' | 'jester' | 'rebel', color: string): Character => {
  const art = (expression: Expression): PortraitArt => ({
    url: portraitUrls[`../../assets/characters/${name}-${expression}.webp`],
    face: faces[`${name}-${expression}`],
  });
  return { color, portraits: { calm: art('calm'), fierce: art('fierce'), joy: art('joy'), sad: art('sad') } };
};

export const HEIRESS = createCharacter('heiress', '#ffb52e');
export const DEALER = createCharacter('dealer', '#4fb7ff');
export const JESTER = createCharacter('jester', '#c46bff');
export const REBEL = createCharacter('rebel', '#ff4a3a');

const CAST: readonly Character[] = [HEIRESS, DEALER, JESTER, REBEL];

/** プレイヤーが演じる人物。席順が変わっても、対戦相手の画面でも同じになる */
export function characterOf({ players }: Pick<GameState, 'players'>, playerId: string): Character {
  const ids: string[] = players.map(p => p.id).sort();
  return CAST[ids.indexOf(playerId) % CAST.length];
}

/** カットインの途中で絵が抜けないように、全員の表情を先に読み込む */
export function preloadPortraits(): void {
  for (const { portraits } of CAST) {
    for (const { url } of Object.values(portraits)) new Image().src = url;
  }
}
