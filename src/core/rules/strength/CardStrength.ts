import { Card, getSuitColor } from '../../domain/card/Card';
import { HandData } from '../../domain/card/Hand';
import { Play, PlayType, playGroupSize, representativeCard } from '../../domain/card/Play';
import { RuleSettings } from '../../domain/game/RuleSettings';

/** 強さの決定に関わる状態 */
export interface StrengthState {
  isRevolution: boolean;
  isElevenBack: boolean;
  isTwoBack: boolean;
  isArthurActive: boolean;
  isReligiousRevolutionActive: boolean;
  trumpRank: string | null;
  ruleSettings: RuleSettings;
}

// 通常のカード（±1〜13）より必ず上に来る段
const SEVEN_POWER = 50;
const JOKER_TOP = 100;
const TRUMP_TOP = 200;
const STAIR_TOP = 1000;

/** 革命・11バック・2バックのうち奇数個が有効なら強さが逆転する */
export function isStrengthReversed(state: StrengthState): boolean {
  return (state.isRevolution !== state.isElevenBack) !== state.isTwoBack;
}

/** 現在の状態で比べたときのカードの強さ。大きいほど強い */
export function cardStrength(card: Card, state: StrengthState): number {
  if (state.ruleSettings.trump && card.rank === state.trumpRank) return TRUMP_TOP;

  const sign = isStrengthReversed(state) ? -1 : 1;
  if (card.rank === 'JOKER') {
    // アーサー中のジョーカーは10(8)とJ(9)の間
    return state.isArthurActive ? sign * 8.5 : JOKER_TOP;
  }
  return sign * (state.isReligiousRevolutionActive ? religiousStrength(card) : card.strength);
}

/**
 * 宗教革命中の強さ（A最弱、Q最強）。
 * 数字どおりに並べ、Kだけは「Q最強」を守るためJとQの間に置く。
 */
function religiousStrength(card: Card): number {
  if (card.rank === 'A') return -1;
  if (card.rank === '2') return 0;
  if (card.rank === 'K') return 9.5;
  return card.strength;
}

/** レッドセブン・ブラックセブンで強化された7の1枚出しなら、そのルール名を返す */
export function sevenPowerName(play: Play, state: StrengthState): 'レッドセブン' | 'ブラックセブン' | null {
  const card = play.cards[0];
  if (play.type !== PlayType.SINGLE || card.rank !== '7') return null;
  const color = getSuitColor(card.suit);
  if (isStrengthReversed(state)) {
    return state.ruleSettings.blackSevenPower && color === 'black' ? 'ブラックセブン' : null;
  }
  return state.ruleSettings.redSevenPower && color === 'red' ? 'レッドセブン' : null;
}

/** 現在の状態で比べたときの役の強さ。同じ形の役どうしでだけ比べられる */
export function playStrength(play: Play, state: StrengthState): number {
  if (play.type === PlayType.SPADE_STAIR) return STAIR_TOP;
  if (play.type === PlayType.TUNNEL) return -STAIR_TOP;
  if (play.type === PlayType.CROSS_DRESSING) {
    return cardStrength(play.cards.find(c => c.rank === 'Q')!, state);
  }

  if (playGroupSize(play) !== null || play.type === PlayType.TAEPODONG) {
    const strength = cardStrength(representativeCard(play), state);
    return sevenPowerName(play, state) ? Math.max(strength, SEVEN_POWER) : strength;
  }

  return Math.max(...play.cards.map(c => cardStrength(c, state)));
}

/** 弱い順に並べ替える */
export function sortByStrength(cards: readonly Card[], state: StrengthState): Card[] {
  return [...cards].sort((a, b) => cardStrength(a, state) - cardStrength(b, state));
}

export function sortHand(hand: HandData, state: StrengthState): void {
  hand.cards = sortByStrength(hand.cards, state);
}
