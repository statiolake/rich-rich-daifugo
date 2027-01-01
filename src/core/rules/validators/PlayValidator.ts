import { Card, getSuitColor } from '../../domain/card/Card';
import { Player } from '../../domain/player/Player';
import { PlayAnalyzer, Play, PlayType, isPairOf, isQuadOf, isTripleOf, playGroupSize } from '../../domain/card/Play';
import { RuleContext } from '../context/RuleContext';
import { handSize, handGetCards } from '../../domain/card/Hand';
import { playStrength, sevenPowerName } from '../strength/CardStrength';
import type { TriggerEffect } from '../effects/TriggerEffectAnalyzer';
import { findFieldOverride } from '../effects/FieldOverrides';
import { findRevolution, isFusionRevolution, isTsuiKaku } from '../effects/Revolutions';

/**
 * カード出し成功結果
 */
export interface ValidationSuccessWithPlay {
  valid: true;
  reason: string;
  /** 解析済みのPlayオブジェクト（カードを出す場合のみ） */
  play: Play;
  /** 発動するエフェクト */
  triggeredEffects?: TriggerEffect[];
}

/**
 * playを伴わない成功結果（パス、または特殊ルールでのカード選択）
 */
export interface ValidationSuccessPass {
  valid: true;
  reason?: string;
  play?: undefined;
  triggeredEffects?: undefined;
}

/**
 * バリデーション成功結果（カード出しまたはパス）
 */
export type ValidationSuccess = ValidationSuccessWithPlay | ValidationSuccessPass;

/**
 * バリデーション失敗結果
 */
export interface ValidationFailure {
  valid: false;
  reason: string;
}

/**
 * バリデーション結果（discriminated union）
 */
export type ValidationResult = ValidationSuccess | ValidationFailure;

/**
 * 内部用の中間結果（playを含まない）
 * 制約チェック系のプライベートメソッドで使用
 */
type InternalResult =
  | { valid: true; reason: string }
  | { valid: false; reason: string };

const OK: InternalResult = { valid: true, reason: '' };
const ng = (reason: string): { valid: false; reason: string } => ({ valid: false, reason });

const FORBIDDEN_FINISH_RANKS = ['J', '2', '8', 'JOKER'];

/** そのカードを最後に出して上がると禁止上がりになるか */
export function isForbiddenFinish(cards: readonly Card[]): boolean {
  return cards.some(c => FORBIDDEN_FINISH_RANKS.includes(c.rank));
}

/** どの3枚階段とも勝負できる、階段の仲間か */
const STAIR_LIKE_TYPES = [PlayType.STAIR, PlayType.TUNNEL, PlayType.SPADE_STAIR];

/** 場が空のときにしか出せない、単独で成立する役 */
const LEAD_ONLY_TYPES = [
  PlayType.SOUTHERN_CROSS, PlayType.CYCLONE, PlayType.KONAGONA, PlayType.YOROSHIKU, PlayType.SHININASAI,
];

/** 役の名前をそのまま成立理由として見せるもの */
const TYPE_REASONS: Partial<Record<PlayType, string>> = {
  [PlayType.STAIR]: '階段',
  [PlayType.DOUBLE_STAIR]: '二列階段',
  [PlayType.TUNNEL]: 'トンネル',
  [PlayType.SPADE_STAIR]: 'スペ階',
  [PlayType.EMPEROR]: 'エンペラー',
  [PlayType.CROSS_DRESSING]: '女装',
  [PlayType.SOUTHERN_CROSS]: 'サザンクロス',
  [PlayType.CYCLONE]: 'サイクロン',
  [PlayType.KONAGONA]: '粉々革命',
  [PlayType.YOROSHIKU]: '世露死苦革命',
  [PlayType.SHININASAI]: '死になさい革命',
};

/**
 * プレイ検証クラス（統合版）
 *
 * すべてのプレイ検証ロジックを1箇所に集約。
 * ルールの相互作用が明示的で、実行順序の依存が明確。
 *
 * 設計方針:
 * - 大富豪のルールは相互に絡み合っている（革命→強さ反転、ダウンナンバー→制約スキップ）
 * - 無理に分割すると ValidationPipeline の実行順序に暗黙的な依存が生まれる
 * - 凝集度を優先し、適切にプライベートメソッドで分割された1つの大きなクラスとする
 */
export class PlayValidator {
  /**
   * カードプレイの検証（エントリーポイント）
   *
   * 所有権 → 役 → 場との関係（縛り・強さ） → 上がり方の制限、の順に調べる。
   */
  validate(player: Player, cards: Card[], context: RuleContext): ValidationResult {
    const playerCardIds = new Set(handGetCards(player.hand).map(c => c.id));
    if (!cards.every(c => playerCardIds.has(c.id))) return ng('そのカードは手札にありません');

    const play = PlayAnalyzer.analyze(cards, context.ruleSettings);
    if (!play) return ng('無効なカードの組み合わせです');
    if (!context.ruleSettings.stairs && play.type === PlayType.STAIR) return ng('階段は現在使用できません');
    if (!context.ruleSettings.emperor && play.type === PlayType.EMPEROR) return ng('エンペラーは現在使用できません');

    const fieldResult = this.validateAgainstField(play, context);
    if (!fieldResult.valid) return fieldResult;

    const finishResult = this.validateFinish(player, play, context);
    if (!finishResult.valid) return finishResult;

    if (context.ruleSettings.securityLaw && context.isCityFallVictim && findRevolution(play, context.field.currentPlay, context.ruleSettings)) {
      return ng('治安維持法：都落ちしたプレイヤーは革命を起こせません');
    }

    return { valid: true, reason: fieldResult.reason, play };
  }

  /** 場に対して出せるか（縛り・制限と強さ） */
  private validateAgainstField(play: Play, context: RuleContext): InternalResult {
    const fieldPlay = context.field.currentPlay;
    if (!fieldPlay) return { valid: true, reason: TYPE_REASONS[play.type] ?? this.skipStairReason(play) };

    // 縛りや強さに関係なく出せるもの
    const override = findFieldOverride(play, fieldPlay, context);
    if (override) return { valid: true, reason: override };

    const restriction = this.validateRestrictions(play, context);
    if (!restriction.valid) return restriction;

    return this.validateStrength(play, fieldPlay, context);
  }

  /**
   * 場に掛かっている縛り・制限のチェック
   * ジョーカーはどのカードの代わりにもなれるので、どの制限にも触れない
   */
  private validateRestrictions(play: Play, context: RuleContext): InternalResult {
    const rules = context.ruleSettings;
    const cards = play.cards.filter(c => c.rank !== 'JOKER');

    if (rules.suitLock && context.suitLock && cards.some(c => c.suit !== context.suitLock)) {
      return ng(`マークしばりが発動中です（${context.suitLock}のみ）`);
    }

    if (rules.numberLock && context.numberLock) {
      const stairTypes = [...STAIR_LIKE_TYPES, PlayType.SKIP_STAIR, PlayType.DOUBLE_STAIR];
      if (!stairTypes.includes(play.type)) return ng('数字しばりが発動中です（階段のみ）');
    }

    if (context.colorLock && cards.some(c => getSuitColor(c.suit) !== context.colorLock)) {
      return ng(`色縛りが発動中です（${context.colorLock === 'red' ? '赤' : '黒'}のみ）`);
    }

    // 2は特別扱いで、偶数制限・奇数制限のどちらでも出せる
    if (context.parityRestriction) {
      const allowed = context.parityRestriction === 'even'
        ? ['4', '6', '8', '10', 'Q', '2']
        : ['3', '5', '7', '9', 'J', 'K', 'A', '2'];
      if (cards.some(c => !allowed.includes(c.rank))) {
        const name = context.parityRestriction === 'even' ? '偶数' : '奇数';
        return ng(`${name}制限が発動中です（${name}のみ）`);
      }
    }

    if (rules.doubleDigitSeal && context.isDoubleDigitSealActive && cards.some(c => ['J', 'Q', 'K'].includes(c.rank))) {
      return ng('2桁封じが発動中です（J〜Kは出せません）');
    }

    if (rules.hotMilk && context.hotMilkRestriction === 'warm' && cards.some(c => getSuitColor(c.suit) !== 'red')) {
      return ng('ホットミルクが発動中です（ダイヤ/ハートのみ）');
    }

    const lockedSuits = context.partialLockSuits;
    if (rules.partialLock && lockedSuits && cards.length > 0 && !cards.some(c => lockedSuits.includes(c.suit))) {
      return ng(`片縛りが発動中です（${lockedSuits.join('または')}を含む必要があります）`);
    }

    return OK;
  }

  /** 場の役に勝てるか */
  private validateStrength(play: Play, fieldPlay: Play, context: RuleContext): InternalResult {
    const rules = context.ruleSettings;

    if (rules.tenFree && context.isTenFreeActive) return { valid: true, reason: '10フリ' };

    if (rules.tsuiKaku && isTsuiKaku(play, fieldPlay)) return { valid: true, reason: '追革' };
    if (rules.fusionRevolution && isFusionRevolution(play, fieldPlay)) return { valid: true, reason: '融合革命' };

    if (play.type === PlayType.TAEPODONG) return { valid: true, reason: 'テポドン' };

    if (rules.sandstorm) {
      if (isTripleOf(play, '3')) return { valid: true, reason: '砂嵐' };
      if (isTripleOf(fieldPlay, '3')) return ng('砂嵐には3のスリーカードでしか対抗できません');
    }

    if (LEAD_ONLY_TYPES.includes(play.type)) return ng(`${TYPE_REASONS[play.type]}は場が空のときだけ出せます`);
    if (!this.hasSameShape(play, fieldPlay)) return ng('場のカードと同じタイプの組み合わせを出してください');

    // ダブルキング: Kx2がK以下のペアとして出せる（Kどうしでも出せる）
    if (rules.doubleKing && isPairOf(play, 'K') && playStrength(play, context) === playStrength(fieldPlay, context)) {
      return { valid: true, reason: 'ダブルキング' };
    }

    if (playStrength(play, context) <= playStrength(fieldPlay, context)) return ng('場のカードより強くありません');

    const trump = context.trumpRank;
    if (rules.trump && trump && play.cards.some(c => c.rank === trump)) {
      return { valid: true, reason: `切り札（${trump}）` };
    }
    return { valid: true, reason: TYPE_REASONS[play.type] ?? sevenPowerName(play, context) ?? this.skipStairReason(play) };
  }

  /** 勝負できる形どうしか（枚数と種類が合うか） */
  private hasSameShape(play: Play, fieldPlay: Play): boolean {
    const groupSize = playGroupSize(play);
    if (groupSize !== null) return groupSize === playGroupSize(fieldPlay);
    if (play.cards.length !== fieldPlay.cards.length) return false;
    if (STAIR_LIKE_TYPES.includes(play.type)) return STAIR_LIKE_TYPES.includes(fieldPlay.type);
    return play.type === fieldPlay.type && play.skipStairDiff === fieldPlay.skipStairDiff;
  }

  private skipStairReason(play: Play): string {
    return play.type === PlayType.SKIP_STAIR ? `飛び階段（公差${play.skipStairDiff}）` : '';
  }

  /** このプレイで上がってよいか */
  private validateFinish(player: Player, play: Play, context: RuleContext): InternalResult {
    if (handSize(player.hand) !== play.cards.length) return OK;

    // 大革命とテポドンは「出せば即上がり」なので、禁止上がりの対象にしない
    const isInstantWin = play.type === PlayType.TAEPODONG ||
      (context.ruleSettings.greatRevolution && isQuadOf(play, '2'));
    if (context.ruleSettings.forbiddenFinish && !isInstantWin && isForbiddenFinish(play.cards)) {
      return ng('J, 2, 8, Jokerでは上がることができません');
    }

    if (context.ruleSettings.adauchiBan && context.isRevengeFinish) {
      return ng('仇討ち禁止令：都落ちさせた相手を都落ちさせて上がることはできません');
    }

    return OK;
  }
}
