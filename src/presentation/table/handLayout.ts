import { Viewport } from '../hooks/useViewport';

/** 画面上の手札1枚の位置。x と y は中心、単位は px */
export interface HandSlot {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

/** カードの縦横比（幅 ÷ 高さ） */
export const CARD_ASPECT = 0.711;

export function handCardHeight({ width, height }: Viewport): number {
  return Math.max(96, Math.min(190, height * 0.2, width * 0.2));
}

/** 手前に、ごくゆるい弧に並べた手札の、index 番目の位置。幅に収まらない枚数なら重ねる */
export function handSlot(index: number, count: number, viewport: Viewport): HandSlot {
  const height = handCardHeight(viewport);
  const width = height * CARD_ASPECT;
  // 左下の自分の顔に重ならないように、広い画面では左右を空ける
  const margin = viewport.width > 1000 ? 236 : 12;
  const step = Math.min(width * 0.84, (viewport.width - margin * 2 - width) / Math.max(1, count - 1));
  const offset = index - (count - 1) / 2;
  const spread = count > 1 ? offset / ((count - 1) / 2) : 0;
  const bend = Math.min(1, count / 10);
  return {
    x: viewport.width / 2 + offset * step,
    y: viewport.height - height * 0.5 - 14 + spread * spread * 5 * bend,
    width,
    height,
    rotation: -spread * 0.02 * bend,
  };
}
