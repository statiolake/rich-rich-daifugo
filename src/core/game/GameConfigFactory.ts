import { GameConfig } from './GameConfig';
import { PlayerType } from '../domain/player/Player';
import { RuleSettings, DEFAULT_RULE_SETTINGS } from '../domain/game/RuleSettings';

export class GameConfigFactory {
  /**
   * 標準的なゲーム設定を生成
   * @param playerCount 総プレイヤー数
   * @param humanPlayerCount 人間プレイヤー数（0-playerCount）
   * @param playerName 最初の人間プレイヤーの名前
   * @param ruleSettings ルール設定（省略時はデフォルト）
   */
  static createStandardGame(
    playerCount: number = 4,
    humanPlayerCount: number = 1,
    playerName: string = 'あなた',
    ruleSettings: RuleSettings = DEFAULT_RULE_SETTINGS
  ): GameConfig {
    const players = Array.from({ length: playerCount }, (_, i) => {
      const isHuman = i < humanPlayerCount;
      const humanName = i === 0 ? playerName : `プレイヤー${i + 1}`;
      return {
        id: `player-${i}`,
        name: isHuman ? humanName : `CPU ${i - humanPlayerCount + 1}`,
        type: isHuman ? PlayerType.HUMAN : PlayerType.CPU,
      };
    });
    return { players, ruleSettings: { ...ruleSettings } };
  }
}
