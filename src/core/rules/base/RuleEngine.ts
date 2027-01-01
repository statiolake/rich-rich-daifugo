import { Card, Suit } from '../../domain/card/Card';
import { handGetCards } from '../../domain/card/Hand';
import { Player } from '../../domain/player/Player';
import { Field, fieldIsEmpty } from '../../domain/game/Field';
import { GameState } from '../../domain/game/GameState';
import { RuleContext } from '../context/RuleContext';
import { PlayValidator, ValidationResult } from '../validators/PlayValidator';
import { canPlay } from '../candidates/PlayCandidates';
import { TriggerEffectAnalyzer } from '../effects/TriggerEffectAnalyzer';

// Re-export ValidationResult for external use
export type { ValidationResult };

/**
 * ルールエンジン
 * PlayValidator を使用してバリデーションを行う
 */
export class RuleEngine {
  private validator: PlayValidator;
  private effectAnalyzer: TriggerEffectAnalyzer;

  constructor() {
    this.validator = new PlayValidator();
    this.effectAnalyzer = new TriggerEffectAnalyzer();
  }

  /**
   * プレイの有効性を判定
   * 空配列を渡すとパスの有効性を判定する
   */
  validate(
    player: Player,
    cards: Card[],
    field: Field,
    gameState: GameState
  ): ValidationResult {
    if (cards.length === 0) {
      // 出せるカードが1つもない人まで止めると、誰も動けなくなる
      if (fieldIsEmpty(field) && canPlay(player, gameState, this)) {
        return { valid: false, reason: '場が空の時はパスできません' };
      }
      return { valid: true, reason: 'パス' };
    }

    if (this.mustIncludeDiamond3(player, gameState) && !cards.some(isDiamond3)) {
      return { valid: false, reason: 'ダイヤ3スタート：最初のプレイにはダイヤ3を含める必要があります' };
    }

    const result = this.validator.validate(player, cards, this.createContext(player, field, gameState));
    if (!result.valid || !result.play) return result;

    return { ...result, triggeredEffects: this.effectAnalyzer.analyze(result.play, gameState) };
  }

  private mustIncludeDiamond3(player: Player, gameState: GameState): boolean {
    return gameState.ruleSettings.diamond3Start && gameState.isFirstTurn &&
      handGetCards(player.hand).some(isDiamond3);
  }

  private createContext(player: Player, field: Field, gameState: GameState): RuleContext {
    const { cityFall, players, previousDaifugoId } = gameState;
    const isCityFallVictim = cityFall?.victimId === player.id;
    return {
      isRevolution: gameState.isRevolution,
      isElevenBack: gameState.isElevenBack,
      isTwoBack: gameState.isTwoBack,
      isTenFreeActive: gameState.isTenFreeActive,
      isArthurActive: gameState.isArthurActive,
      isReligiousRevolutionActive: gameState.isReligiousRevolutionActive,
      field,
      suitLock: gameState.suitLock,
      numberLock: gameState.numberLock,
      colorLock: gameState.colorLock,
      parityRestriction: gameState.parityRestriction,
      isDoubleDigitSealActive: gameState.isDoubleDigitSealActive,
      hotMilkRestriction: gameState.hotMilkRestriction,
      partialLockSuits: gameState.partialLockSuits,
      isCityFallVictim,
      // 今の大富豪が自分を都落ちさせた相手のとき、先に1位を取ると相手が都落ちする
      isRevengeFinish: isCityFallVictim && cityFall?.attackerId === previousDaifugoId &&
        !players.some(p => p.finishPosition === 1),
      trumpRank: gameState.trumpRank,
      ruleSettings: gameState.ruleSettings,
    };
  }
}

function isDiamond3(card: Card): boolean {
  return card.suit === Suit.DIAMOND && card.rank === '3';
}
