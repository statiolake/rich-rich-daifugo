import { Card, Rank } from '../card/Card';
import { Player } from './Player';
import { ValidationResult } from '../../rules/validators/PlayValidator';

/**
 * カード選択の妥当性を検証するインターフェース
 */
export interface Validator {
  validate(cards: Card[]): ValidationResult;
}

/**
 * プレイヤーの選択を非同期で受け取るインターフェース
 *
 * CPU・人間・ネットワーク越しの相手が、それぞれこれを実装する。
 */
export interface PlayerController {
  /**
   * 手札からカードを選ぶ。返すカードは必ず validator を満たす
   *
   * @param prompt 特殊ルールによる選択のときの説明文。通常の手番では省略される
   * @returns 空配列は「パス」または「何もしない」
   */
  chooseCardsInHand(validator: Validator, prompt?: string): Promise<Card[]>;

  /** 捨て札から maxCount 枚まで選ぶ。空配列は「選ばない」 */
  chooseCardsFromDiscard(discardPile: Card[], maxCount: number, prompt: string): Promise<Card[]>;

  /** 見せられた相手の手札から maxCount 枚まで選ぶ */
  chooseCardsFromOpponentHand(cards: Card[], maxCount: number, prompt: string): Promise<Card[]>;

  /** players（1人以上）から1人選ぶ */
  choosePlayer(players: Player[], prompt: string): Promise<Player>;

  /** カードの数字を1つ宣言する */
  chooseCardRank(prompt: string): Promise<Rank>;

  /** players を並べ替える */
  choosePlayerOrder(players: Player[], prompt: string): Promise<Player[]>;

  /** min 以上 max 以下の数を決める */
  chooseCountdownValue(min: number, max: number, prompt: string): Promise<number>;

  /** 任意のルールを使うかどうかを決める */
  confirm(prompt: string): Promise<boolean>;
}
