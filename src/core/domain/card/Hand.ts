import { Card } from './Card';

/**
 * 手札（プレーンオブジェクト）
 * JSON.stringify で直接シリアライズ可能
 */
export interface HandData {
  cards: Card[];
}

/**
 * 空の HandData を作成
 */
export function createHandData(cards: Card[] = []): HandData {
  return { cards: [...cards] };
}

/**
 * 手札のカードを取得
 */
export function handGetCards(hand: HandData): readonly Card[] {
  return hand.cards;
}

/**
 * 手札からカードを削除
 */
export function handRemove(hand: HandData, cardsToRemove: readonly Card[]): void {
  const idsToRemove = new Set(cardsToRemove.map(c => c.id));
  hand.cards = hand.cards.filter(c => !idsToRemove.has(c.id));
}

/**
 * 手札にカードを追加
 */
export function handAdd(hand: HandData, cardsToAdd: readonly Card[]): void {
  hand.cards.push(...cardsToAdd);
}

/**
 * 手札の枚数
 */
export function handSize(hand: HandData): number {
  return hand.cards.length;
}

/**
 * 手札が空かどうか
 */
export function handIsEmpty(hand: HandData): boolean {
  return hand.cards.length === 0;
}
