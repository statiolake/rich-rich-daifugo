export enum Suit {
  SPADE = 'SPADE',
  HEART = 'HEART',
  DIAMOND = 'DIAMOND',
  CLUB = 'CLUB',
  JOKER = 'JOKER',
}

export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' |
                   '9' | '10' | 'J' | 'Q' | 'K' | 'JOKER';

export const SUITS = [Suit.SPADE, Suit.HEART, Suit.DIAMOND, Suit.CLUB] as const;

/** ジョーカーを除く全ランク（弱い順） */
export const RANKS: readonly Rank[] = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];

/** スートの色。ジョーカーは色を持たないので null */
export function getSuitColor(suit: Suit): 'red' | 'black' | null {
  if (suit === Suit.HEART || suit === Suit.DIAMOND) return 'red';
  if (suit === Suit.SPADE || suit === Suit.CLUB) return 'black';
  return null;
}

export interface Card {
  readonly id: string;
  readonly suit: Suit;
  readonly rank: Rank;
  readonly strength: number;
}

export class CardFactory {
  private static readonly RANK_VALUES: Record<Rank, number> = {
    '3': 1,
    '4': 2,
    '5': 3,
    '6': 4,
    '7': 5,
    '8': 6,
    '9': 7,
    '10': 8,
    'J': 9,
    'Q': 10,
    'K': 11,
    'A': 12,
    '2': 13,
    'JOKER': 14,
  };

  static create(suit: Suit, rank: Rank): Card {
    const strength = this.RANK_VALUES[rank];
    const id = suit === Suit.JOKER ? `JOKER-${Math.random()}` : `${suit}-${rank}`;

    return {
      id,
      suit,
      rank,
      strength,
    };
  }

  /**
   * ジョーカーを作成するヘルパーメソッド
   */
  static createJoker(): Card {
    return this.create(Suit.JOKER, 'JOKER');
  }

  static createDeck(includeJokers: boolean = true): Card[] {
    const cards: Card[] = [];
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        cards.push(this.create(suit, rank));
      }
    }

    // IDで区別できるよう、2枚に固定のIDを付ける
    if (includeJokers) {
      cards.push(
        { ...this.createJoker(), id: 'JOKER-1' },
        { ...this.createJoker(), id: 'JOKER-2' },
      );
    }

    return cards;
  }
}
