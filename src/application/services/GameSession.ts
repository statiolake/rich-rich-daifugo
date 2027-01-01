import { GameEngine } from '../../core/game/GameEngine';
import { GameConfig } from '../../core/game/GameConfig';
import { Card } from '../../core/domain/card/Card';
import { handGetCards } from '../../core/domain/card/Hand';
import { GameState } from '../../core/domain/game/GameState';
import { PlayerController } from '../../core/domain/player/PlayerController';
import { PresentationRequester } from '../../core/domain/presentation/PresentationRequester';
import { EventBus } from './EventBus';

/** 1ゲームの人数。画面の席の数でもある */
export const PLAYER_COUNT = 4;

/** このクライアントの画面と操作 */
export interface LocalClient {
  presentation: PresentationRequester;
  controller: PlayerController;
  onStateUpdated(gameState: GameState): void;
  onError(error: Error): void;
  /** 以後は画面に何も出さず、選択待ちも終わらせない（進行中の処理をその場で止める） */
  close(): void;
}

/** 1つの GameEngine と、それが使う画面・コントローラーの組 */
export class GameSession {
  readonly eventBus = new EventBus();
  readonly playerControllers = new Map<string, PlayerController>();
  private engine: GameEngine;

  constructor(config: GameConfig, private client: LocalClient) {
    this.engine = new GameEngine(config, this.eventBus, client.presentation, this.playerControllers);
    // 山札を見せてから配るので、ラウンドが始まった時点の状態も渡す
    this.eventBus.on('round:started', () => client.onStateUpdated(this.getState()));
    this.eventBus.on('state:updated', () => client.onStateUpdated(this.getState()));
  }

  getState(): GameState {
    return this.engine.getState();
  }

  getHand(playerId: string): readonly Card[] {
    return handGetCards(this.getState().players.find(p => p.id === playerId)!.hand);
  }

  start(): void {
    this.run(this.engine.start());
  }

  startNextRound(): void {
    this.run(this.engine.startNextRound());
  }

  resumeFrom(state: GameState): void {
    this.run(this.engine.resumeFrom(state));
  }

  stop(): void {
    this.engine.stop();
    this.client.close();
  }

  private run(round: Promise<void>): void {
    round.catch((error: Error) => {
      console.error('Game error:', error);
      this.client.onError(error);
    });
  }
}
