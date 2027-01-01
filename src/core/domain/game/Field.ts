import { Card } from '../card/Card';
import { Play } from '../card/Play';
import { PlayerId } from '../player/PlayerId';

export interface PlayHistory {
  play: Play;
  playerId: PlayerId;
}

/**
 * 場の状態（プレーンオブジェクト）
 * JSON.stringify で直接シリアライズ可能
 */
export interface Field {
  currentPlay: Play | null;
  currentPlayerId: PlayerId | null;
  history: PlayHistory[];
}

/**
 * 空の Field を作成
 */
export function createField(): Field {
  return {
    currentPlay: null,
    currentPlayerId: null,
    history: [],
  };
}

/**
 * 場にプレイを追加
 */
export function fieldAddPlay(field: Field, play: Play, playerId: PlayerId): void {
  field.currentPlay = play;
  field.currentPlayerId = playerId;
  field.history.push({
    play,
    playerId,
  });
}

/**
 * 場をクリア
 */
export function fieldClear(field: Field): void {
  field.currentPlay = null;
  field.currentPlayerId = null;
  field.history = [];
}

/**
 * 場が空かどうか
 */
export function fieldIsEmpty(field: Field): boolean {
  return field.currentPlay === null;
}

/**
 * 最後のプレイを取得
 */
export function fieldGetLastPlay(field: Field): PlayHistory | null {
  return field.history.length > 0 ? field.history[field.history.length - 1] : null;
}

/**
 * 直前のプレイを取り消し、その前の状態に戻す
 */
export function fieldRemoveLastPlay(field: Field): void {
  field.history.pop();
  const lastPlay = fieldGetLastPlay(field);
  field.currentPlay = lastPlay?.play ?? null;
  field.currentPlayerId = lastPlay?.playerId ?? null;
}

/**
 * 今のプレイの1つ前に出されたカードを、最大 count 枚まで場から取り除いて返す
 */
export function fieldTakePreviousCards(field: Field, count: number): Card[] {
  const index = field.history.length - 2;
  if (index < 0) return [];

  const { play, playerId } = field.history[index];
  const taken = play.cards.slice(0, count);
  const rest = play.cards.slice(count);
  if (rest.length > 0) {
    field.history[index] = { play: { ...play, cards: rest }, playerId };
  } else {
    field.history.splice(index, 1);
  }
  return taken;
}

/**
 * 場に出ているすべてのカード
 */
export function fieldGetAllCards(field: Field): Card[] {
  return field.history.flatMap(h => h.play.cards);
}
