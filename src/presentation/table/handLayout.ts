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

/** 観戦のときに、表を見せて並べる手札の、index 番目の位置 */
export function openHandSlot(seat: number, index: number, count: number, viewport: Viewport): HandSlot {
  const isNarrow = viewport.width < 700;
  const height = isNarrow ? 72 : Math.max(84, Math.min(136, viewport.height * 0.15));
  const width = height * CARD_ASPECT;
  const slot = { width, height, rotation: 0 };
  const isSide = seat % 2 === 1;

  // 狭い画面の左右は、顔の下に縦に重ねる
  if (isSide && isNarrow) {
    const top = viewport.height * 0.24 + 116;
    const step = Math.min(22, (viewport.height - 208 - height - top) / Math.max(1, count - 1));
    const x = width / 2 + 10;
    return { ...slot, x: seat === 1 ? x : viewport.width - x, y: top + height / 2 + index * step };
  }

  // 顔と、左下の大きな顔を避けた範囲に収める
  const [left, right] = isSide
    ? seat === 1 ? [136, viewport.width * 0.37] : [viewport.width * 0.63, viewport.width - 136]
    : seat === 0
      ? isNarrow ? [10, viewport.width - 10] : [viewport.width * 0.25, viewport.width * 0.75]
      : isNarrow ? [10, viewport.width - 10] : [viewport.width * 0.375, viewport.width * 0.67];
  const step = Math.min(width * 0.6, (right - left - width) / Math.max(1, count - 1));
  const used = width + step * (count - 1);
  // 顔のあるほうへ寄せる
  const start = seat === 3 ? right - used : seat === 0 ? (left + right - used) / 2 : left;
  return {
    ...slot,
    x: start + width / 2 + index * step,
    y: seat === 0 ? viewport.height - height / 2 - 16 : isSide ? viewport.height * 0.41 : height / 2 + (isNarrow ? 122 : 12),
  };
}
