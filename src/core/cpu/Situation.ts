import { GameState } from '../domain/game/GameState';
import { PlayerActionEvent } from '../domain/player/CoreAction';

/**
 * 誰かが問いに答えようとしている場面
 *
 * ゲームは乱数も含めて再現できるので、ラウンドの始まりとそのあとの全員の選択だけで表せる。
 */
export interface Situation {
  /** 'round:started' の時点の状態 */
  roundStart: GameState;
  actions: readonly PlayerActionEvent[];
  /** 答えようとしている人 */
  playerId: string;
}
