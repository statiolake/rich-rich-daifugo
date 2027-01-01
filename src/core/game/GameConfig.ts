import { PlayerType } from '../domain/player/Player';
import { RuleSettings } from '../domain/game/RuleSettings';

export interface PlayerConfig {
  id: string;
  name: string;
  type: PlayerType;
}

export interface GameConfig {
  players: PlayerConfig[];
  ruleSettings: RuleSettings;
  /** 乱数の種。省略すると毎回違うゲームになる */
  seed?: number;
}
