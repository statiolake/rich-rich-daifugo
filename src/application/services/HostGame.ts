import { GameState } from '../../core/domain/game/GameState';
import { hashGameState } from '../../core/domain/game/StateHash';
import { RuleSettings } from '../../core/domain/game/RuleSettings';
import { PlayerActionEvent } from '../../core/domain/player/CoreAction';
import { PlayerType } from '../../core/domain/player/Player';
import { PlayerController } from '../../core/domain/player/PlayerController';
import { Brain } from '../../core/cpu/Brain';
import { CPUPlayerController } from '../../core/player-controller/CPUPlayerController';
import { NetworkInputController } from '../../core/player-controller/NetworkInputController';
import { GuestGameMessage, HostGameMessage, NetworkPlayer } from '../../infrastructure/network/NetworkProtocol';
import { BrainFactory, GameSession, LocalClient } from './GameSession';

interface Guest {
  controller: NetworkInputController;
  /** 最後に送った SYNC の番号 */
  syncId: number;
}

interface HostGameOptions {
  players: NetworkPlayer[];
  ruleSettings: RuleSettings;
  sendToPlayer: (playerId: string, message: HostGameMessage) => void;
  createBrain: BrainFactory;
}

/**
 * 対戦のホスト側
 *
 * 全員の選択を自分のゲームに反映し、同じ選択をゲストに配る。
 */
export class HostGame {
  private session: GameSession;
  private brain: Brain;
  private guests = new Map<string, Guest>();
  /** 直近の区切り（ラウンドの開始か手番の終わり）の状態と、そのあとの選択 */
  private checkpoint = '';
  private actionsSinceCheckpoint: PlayerActionEvent[] = [];

  constructor(private options: HostGameOptions, private client: LocalClient) {
    this.session = new GameSession({
      players: options.players.map(({ id, name, type }) => ({
        id, name, type: type === 'CPU' ? PlayerType.CPU : PlayerType.HUMAN,
      })),
      ruleSettings: { ...options.ruleSettings },
    }, client);

    this.brain = options.createBrain(playerId => this.session.getSituation(playerId));
    for (const { id, type } of options.players) this.session.join(id, this.createController(id, type));

    const { eventBus } = this.session;
    eventBus.on('player:action', (event: PlayerActionEvent) => this.onAction(event));
    eventBus.on('round:started', ({ gameState }: { gameState: GameState }) => {
      this.saveCheckpoint(gameState);
      for (const playerId of this.guests.keys()) this.sync(playerId);
    });
    eventBus.on('turn:completed', ({ gameState }: { gameState: GameState }) => {
      this.saveCheckpoint(gameState);
      this.broadcast({ type: 'TURN_COMPLETED', turnNumber: gameState.turnNumber, stateHash: hashGameState(gameState) });
    });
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

  receive(playerId: string, message: GuestGameMessage): void {
    const guest = this.guests.get(playerId);
    if (!guest) return;
    if (message.type === 'SYNC_REQUEST') {
      guest.controller.discardPending();
      this.sync(playerId);
    } else if (message.syncId === guest.syncId) {
      guest.controller.receive(message.action);
    }
  }

  /** 切断したゲストを CPU に引き継ぐ */
  replaceWithCPU(playerId: string): void {
    const guest = this.guests.get(playerId);
    if (!guest) return;
    this.guests.delete(playerId);
    guest.controller.handOverTo(this.createCPU(playerId));
    const { name } = this.options.players.find(p => p.id === playerId)!;
    this.client.presentation.addLog({ type: 'system', playerName: name, message: 'が切断。CPUが引き継ぎ' });
    this.broadcast({ type: 'PLAYER_REPLACED', playerName: name });
  }

  private createController(playerId: string, type: NetworkPlayer['type']): PlayerController {
    if (type === 'HOST') return this.client.controller;
    if (type === 'CPU') return this.createCPU(playerId);
    // できない選択が届いたら、状態がずれているので送り直す
    const controller = new NetworkInputController(
      () => this.session.getHand(playerId), () => this.sync(playerId));
    this.guests.set(playerId, { controller, syncId: 0 });
    return controller;
  }

  private createCPU(playerId: string): CPUPlayerController {
    return new CPUPlayerController(playerId, () => this.session.getState(), this.brain);
  }

  private onAction(event: PlayerActionEvent): void {
    this.actionsSinceCheckpoint.push(event);
    for (const playerId of this.guests.keys()) {
      if (playerId !== event.playerId) this.options.sendToPlayer(playerId, { type: 'ACTION', ...event });
    }
  }

  private saveCheckpoint(gameState: GameState): void {
    // ゲーム状態はこのあと書き換わるので、この時点の内容を文字列で残す
    this.checkpoint = JSON.stringify(gameState);
    this.actionsSinceCheckpoint = [];
  }

  private sync(playerId: string): void {
    const guest = this.guests.get(playerId);
    if (!guest) return;
    guest.syncId++;
    this.options.sendToPlayer(playerId, {
      type: 'SYNC',
      syncId: guest.syncId,
      state: JSON.parse(this.checkpoint),
      actions: this.actionsSinceCheckpoint,
    });
  }

  private broadcast(message: HostGameMessage): void {
    for (const playerId of this.guests.keys()) this.options.sendToPlayer(playerId, message);
  }
}
