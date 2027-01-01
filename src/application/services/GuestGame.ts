import { GameState } from '../../core/domain/game/GameState';
import { hashGameState } from '../../core/domain/game/StateHash';
import { NetworkInputController } from '../../core/player-controller/NetworkInputController';
import { SyncPlayerController } from '../../core/player-controller/SyncPlayerController';
import { GuestGameMessage, HostGameMessage } from '../../infrastructure/network/NetworkProtocol';
import { GameSession, LocalClient } from './GameSession';

/**
 * 対戦のゲスト側
 *
 * ホストから受け取った状態と全員の選択から、同じゲームを自分の側でも進める。
 */
export class GuestGame {
  private session: GameSession | null = null;
  private client: LocalClient | null = null;
  private controllers = new Map<string, NetworkInputController>();
  /** 自分とホストの、先に着いたほうの状態のハッシュ（手番の番号ごと） */
  private hashes = new Map<number, string>();

  /**
   * @param createClient SYNC を受け取るたびに、画面を最初の状態に戻して作り直す
   */
  constructor(
    private localPlayerId: string,
    private createClient: () => LocalClient,
    private sendToHost: (message: GuestGameMessage) => void
  ) {}

  receive(message: HostGameMessage): void {
    switch (message.type) {
      case 'SYNC':
        this.restart(message);
        break;
      case 'ACTION':
        this.controllers.get(message.playerId)?.receive(message.action);
        break;
      case 'TURN_COMPLETED':
        this.compareHash(message.turnNumber, message.stateHash);
        break;
      case 'PLAYER_REPLACED':
        this.client?.presentation.addLog({
          type: 'system', playerName: message.playerName, message: 'が切断。CPUが引き継ぎ',
        });
        break;
    }
  }

  stop(): void {
    this.session?.stop();
    this.session = null;
    this.controllers.clear();
    this.hashes.clear();
  }

  private restart({ syncId, state, actions }: Extract<HostGameMessage, { type: 'SYNC' }>): void {
    this.stop();
    const client = this.createClient();
    this.client = client;
    const session = new GameSession({ players: state.players, ruleSettings: state.ruleSettings }, client);
    this.session = session;

    for (const { id } of state.players) {
      const controller = new NetworkInputController(() => session.getHand(id), () => this.requestSync());
      controller.receive(...actions.filter(a => a.playerId === id).map(a => a.action));
      if (id === this.localPlayerId) {
        // 自分の過去の選択を再現し終えたら、画面で選ぶ
        controller.handOverTo(new SyncPlayerController(
          client.controller, action => this.sendToHost({ type: 'ACTION', syncId, action })
        ));
      }
      this.controllers.set(id, controller);
      session.playerControllers.set(id, controller);
    }

    session.eventBus.on('turn:completed', ({ gameState }: { gameState: GameState }) => {
      this.compareHash(gameState.turnNumber, hashGameState(gameState));
    });
    session.resumeFrom(state);
  }

  private compareHash(turnNumber: number, hash: string): void {
    if (!this.session) return;
    const other = this.hashes.get(turnNumber);
    if (other === undefined) {
      this.hashes.set(turnNumber, hash);
      return;
    }
    this.hashes.delete(turnNumber);
    if (other !== hash) this.requestSync();
  }

  private requestSync(): void {
    console.warn('ホストと状態がずれたので、送り直してもらう');
    // 届くまで、ずれた状態で操作できないようにする
    this.stop();
    this.sendToHost({ type: 'SYNC_REQUEST' });
  }
}
