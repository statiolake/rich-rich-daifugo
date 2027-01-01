import { Suit } from '../../domain/card/Card';
import { Play, PlayType, isSingleOf, isTripleOf } from '../../domain/card/Play';
import { RuleSettings } from '../../domain/game/RuleSettings';

export type FieldOverride =
  | 'ダウンナンバー' | '平安京流し' | 'スペ3返し' | 'スペ2返し' | 'ジョーカー返し' | '33返し' | '暗殺';

/** 縛りや強さを無視して場に出せるルールに当てはまれば、その名前を返す */
export function findFieldOverride(
  play: Play,
  fieldPlay: Play,
  state: { isRevolution: boolean; ruleSettings: RuleSettings }
): FieldOverride | null {
  const rules = state.ruleSettings;

  if (rules.downNumber && isDownNumber(play, fieldPlay)) return 'ダウンナンバー';
  if (play.type === PlayType.HEIANKYO_FLOW) return '平安京流し';

  if (isSingleOf(fieldPlay, 'JOKER')) {
    if (rules.spadeThreeReturn && isSingleOf(play, '3', Suit.SPADE)) return 'スペ3返し';
    if (rules.spadeTwoReturn && state.isRevolution && isSingleOf(play, '2', Suit.SPADE)) return 'スペ2返し';
    if (rules.jokerReturn && isSingleOf(play, 'JOKER')) return 'ジョーカー返し';
    if (rules.tripleThreeReturn && isTripleOf(play, '3')) return '33返し';
  }

  if (rules.assassination) {
    const assassinated = state.isRevolution
      ? isSingleOf(fieldPlay, '3') && isSingleOf(play, '2')
      : isSingleOf(fieldPlay, '2') && isSingleOf(play, '3');
    if (assassinated) return '暗殺';
  }

  return null;
}

/** 同じスートで強さが1つ下の1枚出し */
function isDownNumber(play: Play, fieldPlay: Play): boolean {
  return play.type === PlayType.SINGLE && fieldPlay.type === PlayType.SINGLE &&
    play.cards[0].suit !== Suit.JOKER &&
    play.cards[0].suit === fieldPlay.cards[0].suit &&
    play.cards[0].strength === fieldPlay.cards[0].strength - 1;
}
