import { Rank } from '../card/Card';

/**
 * プレイヤーが行った選択の結果。PlayerController のどのメソッドの結果かを type が表す
 *
 * JSON にしてそのまま対戦相手に送れる。
 */
export type CoreAction =
  | { type: 'CARD_SELECTION'; cardIds: string[] } // 空配列は「パス」または「何もしない」
  | { type: 'RANK_SELECTION'; rank: Rank }
  | { type: 'PLAYER_SELECTION'; playerId: string }
  | { type: 'PLAYER_ORDER'; playerIds: string[] }
  | { type: 'COUNTDOWN_VALUE'; value: number }
  | { type: 'CONFIRM'; accepted: boolean };

/**
 * プレイヤーアクションイベントのペイロード
 */
export interface PlayerActionEvent {
  playerId: string;
  action: CoreAction;
}
