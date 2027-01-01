import { GameConfigFactory } from '../../core/game/GameConfigFactory';
import { RuleSettings } from '../../core/domain/game/RuleSettings';
import { PlayerType } from '../../core/domain/player/Player';
import { CPUPlayerController } from '../../core/player-controller/CPUPlayerController';
import { BrainFactory, GameSession, LocalClient, PLAYER_COUNT } from './GameSession';

/** CPU を相手に1人で遊ぶ（または CPU 同士を観戦する）ゲーム */
export class LocalGame {
  /** 観戦のときは null */
  readonly localPlayerId: string | null;
  private session: GameSession;

  constructor(
    options: { playerName: string; autoCPU: boolean; ruleSettings: RuleSettings; createBrain: BrainFactory },
    client: LocalClient
  ) {
    const config = GameConfigFactory.createStandardGame(
      PLAYER_COUNT, options.autoCPU ? 0 : 1, options.playerName, options.ruleSettings);
    this.localPlayerId = config.players.find(p => p.type === PlayerType.HUMAN)?.id ?? null;
    this.session = new GameSession(config, client);
    const brain = options.createBrain(playerId => this.session.getSituation(playerId));
    for (const { id } of config.players) {
      this.session.join(
        id,
        id === this.localPlayerId ? client.controller : new CPUPlayerController(id, () => this.session.getState(), brain)
      );
    }
  }

  start(): void {
    this.session.start();
  }

  startNextRound(): void {
    this.session.startNextRound();
  }

  stop(): void {
    this.session.stop();
  }
}
