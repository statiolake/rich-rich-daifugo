import crestUrl from '../../assets/scene/crest.webp';
import hallUrl from '../../assets/scene/hall.webp';
import backUrl from '../../assets/cards/back.webp';
import kingRedUrl from '../../assets/cards/king-red.webp';
import queenRedUrl from '../../assets/cards/queen-red.webp';
import jackRedUrl from '../../assets/cards/jack-red.webp';
import kingBlackUrl from '../../assets/cards/king-black.webp';
import queenBlackUrl from '../../assets/cards/queen-black.webp';
import jackBlackUrl from '../../assets/cards/jack-black.webp';
import jokerRedUrl from '../../assets/cards/joker-red.webp';
import jokerBlackUrl from '../../assets/cards/joker-black.webp';
import { CardArt } from './cardTextures';

/** 3D の画面に貼る絵 */
export interface SceneArt {
  cards: CardArt;
  /** 卓の中央の紋 */
  crest: HTMLImageElement;
  /** 奥に見える大広間 */
  hall: HTMLImageElement;
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export async function loadSceneArt(): Promise<SceneArt> {
  const [crest, hall, back, kingRed, queenRed, jackRed, kingBlack, queenBlack, jackBlack, jokerRed, jokerBlack] = await Promise.all([
    crestUrl, hallUrl, backUrl, kingRedUrl, queenRedUrl, jackRedUrl, kingBlackUrl, queenBlackUrl, jackBlackUrl, jokerRedUrl, jokerBlackUrl,
  ].map(loadImage));
  return {
    cards: {
      courts: {
        red: { K: kingRed, Q: queenRed, J: jackRed },
        black: { K: kingBlack, Q: queenBlack, J: jackBlack },
      },
      jokers: { 'JOKER-1': jokerRed, 'JOKER-2': jokerBlack },
      back,
    },
    crest, hall,
  };
}
