import { Play, PlayType, isQuadOf, isTripleOf, playGroupSize, representativeCard } from '../../domain/card/Play';
import { RuleSettings } from '../../domain/game/RuleSettings';

export type RevolutionName =
  | '革命' | '階段革命' | '飛び連番革命' | 'ナナサン革命' | 'ジョーカー革命' | 'エンペラー' | 'クーデター'
  | 'オーメン' | '大革命＋即勝利' | '宗教革命' | '超革命' | '十字軍' | 'テポドン'
  | 'サザンクロス' | '世露死苦革命' | '死になさい革命' | '融合革命' | '追革';

/**
 * このプレイが起こす革命を1つだけ返す。起こさなければ null。
 *
 * 複数の革命の条件を同時に満たすプレイで、革命どうしが打ち消し合わないように1つに絞る。
 */
export function findRevolution(play: Play, fieldPlay: Play | null, rules: RuleSettings): RevolutionName | null {
  if (fieldPlay) {
    if (rules.tsuiKaku && isTsuiKaku(play, fieldPlay)) return '追革';
    if (rules.fusionRevolution && isFusionRevolution(play, fieldPlay)) return '融合革命';
  }

  // 固有の効果を持つ革命を、汎用の革命より優先する
  if (rules.taepodong && play.type === PlayType.TAEPODONG) return 'テポドン';
  if (play.type === PlayType.SOUTHERN_CROSS) return 'サザンクロス';
  if (play.type === PlayType.YOROSHIKU) return '世露死苦革命';
  if (play.type === PlayType.SHININASAI) return '死になさい革命';
  if (rules.greatRevolution && isQuadOf(play, '2')) return '大革命＋即勝利';
  if (rules.crusade && isQuadOf(play, '10')) return '十字軍';
  if (rules.religiousRevolution && isQuadOf(play, 'K')) return '宗教革命';
  if (rules.omen && isTripleOf(play, '6')) return 'オーメン';
  if (rules.coup && isTripleOf(play, '9')) return 'クーデター';
  if (rules.nanasanRevolution && isTripleOf(play, '7')) return 'ナナサン革命';
  if (rules.jokerRevolution && play.type === PlayType.PAIR && play.cards.every(c => c.rank === 'JOKER')) {
    return 'ジョーカー革命';
  }
  if (rules.emperor && play.type === PlayType.EMPEROR) return 'エンペラー';

  if (rules.superRevolution && play.cards.length >= 5) return '超革命';
  if (rules.stairRevolution && play.type === PlayType.STAIR && play.cards.length >= 4) return '階段革命';
  if (rules.skipStairRevolution && play.type === PlayType.SKIP_STAIR && play.cards.length >= 4) return '飛び連番革命';
  if (play.type === PlayType.QUAD || play.type === PlayType.QUINT) return '革命';
  if (rules.nuclearBomb && play.cards.length >= 6) return '革命';
  return null;
}

/** 追革: 場のペアに同じ数字のペアを重ねた */
export function isTsuiKaku(play: Play, fieldPlay: Play): boolean {
  return play.type === PlayType.PAIR && fieldPlay.type === PlayType.PAIR && isSameNumber(play, fieldPlay);
}

/** 融合革命: 場と同じ数字を重ねて合計4枚以上になった */
export function isFusionRevolution(play: Play, fieldPlay: Play): boolean {
  return playGroupSize(play) !== null && playGroupSize(fieldPlay) !== null &&
    play.cards.length + fieldPlay.cards.length >= 4 && isSameNumber(play, fieldPlay);
}

function isSameNumber(a: Play, b: Play): boolean {
  const rank = representativeCard(a).rank;
  return rank !== 'JOKER' && rank === representativeCard(b).rank &&
    a.type !== PlayType.CROSS_DRESSING && b.type !== PlayType.CROSS_DRESSING;
}
