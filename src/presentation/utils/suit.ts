import { Suit } from '../../core/domain/card/Card';

export const SUIT_SYMBOLS: Record<Suit, string> = {
  [Suit.SPADE]: '♠',
  [Suit.HEART]: '♥',
  [Suit.DIAMOND]: '♦',
  [Suit.CLUB]: '♣',
  [Suit.JOKER]: '🃏',
};
