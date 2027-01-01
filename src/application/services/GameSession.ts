import { GameEngine } from '../../core/game/GameEngine';
import { GameConfig } from '../../core/game/GameConfig';
import { Card } from '../../core/domain/card/Card';
import { handGetCards } from '../../core/domain/card/Hand';
import { Brain } from '../../core/cpu/Brain';
import { Situation } from '../../core/cpu/Situation';
import { GameState, cloneGameState } from '../../core/domain/game/GameState';
import { PlayerActionEvent } from '../../core/domain/player/CoreAction';
import { PlayerController } from '../../core/domain/player/PlayerController';
import { PresentationRequester } from '../../core/domain/presentation/PresentationRequester';
import { SyncPlayerController } from '../../core/player-controller/SyncPlayerController';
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

/** CPU の考え方を作る。getSituation は、playerId の人が問われている今の場面を返す */
export type BrainFactory = (getSituation: (playerId: string) => Situation) => Brain;

/** 1つの GameEngine と、それが使う画面・コントローラーの組 */
export class GameSession {
  readonly eventBus = new EventBus();
  readonly playerControllers = new Map<string, PlayerController>();
  private engine: GameEngine;
  private roundStart: GameState | null = null;
  private actions: PlayerActionEvent[] = [];

  constructor(config: GameConfig, private client: LocalClient) {
    this.engine = new GameEngine(config, this.eventBus, client.presentation, this.playerControllers);
    // 山札を見せてから配るので、ラウンドが始まった時点の状態も渡す
    this.eventBus.on('round:started', () => {
      this.roundStart = cloneGameState(this.getState());
      this.actions = [];
      client.onStateUpdated(this.getState());
    });
    this.eventBus.on('state:updated', () => client.onStateUpdated(this.getState()));
  }

  /** controller にプレイヤーを任せる。選択のたびに 'player:action' で PlayerActionEvent を知らせる */
  join(playerId: string, controller: PlayerController): void {
    this.playerControllers.set(playerId, new SyncPlayerController(controller, action => {
      const event: PlayerActionEvent = { playerId, action };
      this.actions.push(event);
      this.eventBus.emit('player:action', event);
    }));
  }

  /** join した人だけで進めているラウンドの、今の場面 */
  getSituation(playerId: string): Situation {
    if (!this.roundStart) throw new Error('ラウンドがまだ始まっていません');
    return { roundStart: this.roundStart, actions: [...this.actions], playerId };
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
