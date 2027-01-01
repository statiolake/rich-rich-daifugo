import { Card, Suit, Rank, getSuitColor } from './Card';
import type { RuleSettings } from '../game/RuleSettings';

export enum PlayType {
  SINGLE = 'SINGLE',
  PAIR = 'PAIR',
  TRIPLE = 'TRIPLE',
  QUAD = 'QUAD',
  QUINT = 'QUINT',              // 同数5枚（ジョーカーを含む）
  STAIR = 'STAIR',              // 階段（同じスートの連番）
  SKIP_STAIR = 'SKIP_STAIR',    // 飛び階段（同スートで公差がある3枚以上、例：4,6,8）
  DOUBLE_STAIR = 'DOUBLE_STAIR', // 二列階段/一盃口（同ランク2枚ずつで階段、例：3x2,4x2,5x2）
  EMPEROR = 'EMPEROR',          // エンペラー（4種類のスートの連番4枚）
  TUNNEL = 'TUNNEL',            // トンネル（A→2→3の階段、最弱の階段）
  SPADE_STAIR = 'SPADE_STAIR',  // スペ階（♠2→Joker→♠3の階段、最強で場が流れる）
  TAEPODONG = 'TAEPODONG',      // テポドン（同数4枚＋ジョーカー2枚、革命＋即上がり）
  // 特殊ルール用
  CROSS_DRESSING = 'CROSS_DRESSING',    // 女装（QとKの混合出し）
  SOUTHERN_CROSS = 'SOUTHERN_CROSS',    // サザンクロス（3,3,9,6）
  HEIANKYO_FLOW = 'HEIANKYO_FLOW',      // 平安京流し（同スート7,9,4）
  CYCLONE = 'CYCLONE',                  // サイクロン（同スート3,A,9,6）
  KONAGONA = 'KONAGONA',                // 粉々革命（同色5×2,7×2）
  YOROSHIKU = 'YOROSHIKU',              // 世露死苦革命（4,6,4,9）
  SHININASAI = 'SHININASAI',            // 死になさい革命（♠4,2,7,3,A）
}

export interface Play {
  readonly cards: Card[];
  readonly type: PlayType;
  /** 革命などを考慮しない、役を代表するカードの強さ */
  readonly strength: number;
  /** 飛び階段の公差（SKIP_STAIRタイプの場合のみ有効） */
  readonly skipStairDiff?: number;
}

const SAME_RANK_TYPES: Record<number, PlayType> = {
  1: PlayType.SINGLE,
  2: PlayType.PAIR,
  3: PlayType.TRIPLE,
  4: PlayType.QUAD,
  5: PlayType.QUINT,
};

/**
 * 同じ数字を並べる役（ジョーカーの代用を含む）なら枚数を、そうでなければ null を返す。
 * 女装は「Qをその枚数だけ出した」ものとして数える。
 */
export function playGroupSize(play: Play): number | null {
  if (play.type === PlayType.CROSS_DRESSING) return play.cards.length / 2;
  return SAME_RANK_TYPES[play.cards.length] === play.type ? play.cards.length : null;
}

/** 役を代表するカード（ジョーカーだけの役ならジョーカー） */
export function representativeCard(play: Play): Card {
  return play.cards.find(c => c.rank !== 'JOKER') ?? play.cards[0];
}

/** 指定した数字だけの2〜4枚出しか。ジョーカーで代用したものは含まない */
export function isPairOf(play: Play, rank: Rank): boolean {
  return play.type === PlayType.PAIR && play.cards.every(c => c.rank === rank);
}

export function isTripleOf(play: Play, rank: Rank): boolean {
  return play.type === PlayType.TRIPLE && play.cards.every(c => c.rank === rank);
}

export function isQuadOf(play: Play, rank: Rank): boolean {
  return play.type === PlayType.QUAD && play.cards.every(c => c.rank === rank);
}

export function isSingleOf(play: Play, rank: Rank, suit?: Suit): boolean {
  const card = play.cards[0];
  return play.type === PlayType.SINGLE && card.rank === rank && (suit === undefined || card.suit === suit);
}

export class PlayAnalyzer {
  /**
   * カードの組み合わせを分析してPlayオブジェクトを生成する。役にならなければ null を返す。
   *
   * @param rules 有効にするローカルルール。省略したものは無効として扱う。
   *   階段とエンペラーだけは、ルールの有無に関わらずその役として返す。
   */
  static analyze(cards: Card[], rules: Partial<RuleSettings> = {}): Play | null {
    if (cards.length === 0) return null;

    const make = (type: PlayType, skipStairDiff?: number): Play => {
      const solid = cards.filter(c => c.rank !== 'JOKER');
      const base = solid.length > 0 ? solid : cards;
      const strength = Math.max(...base.map(c => c.strength));
      return skipStairDiff === undefined ? { cards, type, strength } : { cards, type, strength, skipStairDiff };
    };

    if (this.isSameRank(cards)) {
      const type = SAME_RANK_TYPES[cards.length];
      if (type) return make(type);
      return rules.taepodong && this.isTaepodong(cards) ? make(PlayType.TAEPODONG) : null;
    }

    if (rules.crossDressing && this.isCrossDressing(cards)) {
      return { cards, type: PlayType.CROSS_DRESSING, strength: cards.find(c => c.rank === 'Q')!.strength };
    }

    // 語呂合わせは飛び階段などと重なる組があるため、先に調べる
    if (rules.southernCross && this.hasExactRanks(cards, ['3', '3', '9', '6'])) return make(PlayType.SOUTHERN_CROSS);
    if (rules.yoroshikuRevolution && this.hasExactRanks(cards, ['4', '6', '4', '9'])) return make(PlayType.YOROSHIKU);
    if (rules.heiankyoFlow && this.isSameSuit(cards) && this.hasExactRanks(cards, ['7', '9', '4'])) {
      return make(PlayType.HEIANKYO_FLOW);
    }
    if (rules.cyclone && this.isSameSuit(cards) && this.hasExactRanks(cards, ['3', 'A', '9', '6'])) {
      return make(PlayType.CYCLONE);
    }
    if (rules.konagonaRevolution && this.isSameColor(cards) && this.hasExactRanks(cards, ['5', '5', '7', '7'])) {
      return make(PlayType.KONAGONA);
    }
    if (
      rules.shininasaiRevolution && this.isSameSuit(cards) && cards[0].suit === Suit.SPADE &&
      this.hasExactRanks(cards, ['4', '2', '7', '3', 'A'])
    ) {
      return make(PlayType.SHININASAI);
    }

    if (rules.spadeStair && this.isSpadeStair(cards)) return make(PlayType.SPADE_STAIR);

    // ここから下の役ではジョーカーを代用できない
    if (cards.some(c => c.rank === 'JOKER')) return null;

    if (rules.tunnel && this.isSameSuit(cards) && this.hasExactRanks(cards, ['A', '2', '3'])) {
      return make(PlayType.TUNNEL);
    }
    if (cards.length === 4 && new Set(cards.map(c => c.suit)).size === 4 && this.commonDifference(cards) === 1) {
      return make(PlayType.EMPEROR);
    }
    if (this.isSameSuit(cards) && cards.length >= 3) {
      const diff = this.commonDifference(cards);
      if (diff === 1) return make(PlayType.STAIR);
      if (rules.skipStair && diff >= 2 && diff <= 6) return make(PlayType.SKIP_STAIR, diff);
    }
    if (rules.doubleStair && this.isDoubleStair(cards)) return make(PlayType.DOUBLE_STAIR);

    return null;
  }

  private static isSameRank(cards: Card[]): boolean {
    return new Set(cards.filter(c => c.rank !== 'JOKER').map(c => c.rank)).size <= 1;
  }

  private static isSameSuit(cards: Card[]): boolean {
    return cards.every(c => c.suit === cards[0].suit);
  }

  private static isSameColor(cards: Card[]): boolean {
    const color = getSuitColor(cards[0].suit);
    return color !== null && cards.every(c => getSuitColor(c.suit) === color);
  }

  private static hasExactRanks(cards: Card[], ranks: Rank[]): boolean {
    return cards.length === ranks.length &&
      cards.map(c => c.rank).sort().join() === [...ranks].sort().join();
  }

  /** 強さ順に並べたときの公差。等差でなければ 0 */
  private static commonDifference(cards: Card[]): number {
    const strengths = cards.map(c => c.strength).sort((a, b) => a - b);
    const diff = strengths[1] - strengths[0];
    return strengths.every((s, i) => i === 0 || s - strengths[i - 1] === diff) ? diff : 0;
  }

  private static isCrossDressing(cards: Card[]): boolean {
    const queens = cards.filter(c => c.rank === 'Q').length;
    const kings = cards.filter(c => c.rank === 'K').length;
    return queens > 0 && queens === kings && queens + kings === cards.length;
  }

  private static isTaepodong(cards: Card[]): boolean {
    return cards.length === 6 && cards.filter(c => c.rank === 'JOKER').length === 2;
  }

  private static isSpadeStair(cards: Card[]): boolean {
    return this.hasExactRanks(cards, ['2', 'JOKER', '3']) &&
      cards.every(c => c.rank === 'JOKER' || c.suit === Suit.SPADE);
  }

  /** 同ランク2枚ずつが3組以上連続しているか */
  private static isDoubleStair(cards: Card[]): boolean {
    if (cards.length < 6 || cards.length % 2 !== 0) return false;
    const strengths = cards.map(c => c.strength).sort((a, b) => a - b);
    return strengths.every((s, i) => s === strengths[0] + Math.floor(i / 2));
  }
}
