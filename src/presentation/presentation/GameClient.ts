import { LocalClient } from '../../application/services/GameSession';
import { GameState } from '../../core/domain/game/GameState';
import { Player } from '../../core/domain/player/Player';
import { CutIn, GameLog, PresentationRequester } from '../../core/domain/presentation/PresentationRequester';
import { HumanPlayerController } from '../players/HumanPlayerController';
import { useCutInStore } from '../store/cutInStore';
import { SelectionRequest, useSelectionStore } from '../store/selectionStore';
import { useTableStore } from '../store/tableStore';

interface GameClientHandlers {
  setGameState: (gameState: GameState) => void;
  addLog: (log: GameLog) => void;
  setError: (message: string) => void;
}

/** このブラウザの画面。1つのゲームにつき1つ作る */
export class GameClient implements LocalClient, PresentationRequester {
  readonly presentation = this;
  readonly controller = new HumanPlayerController(request => this.openSelection(request));
  private gameState: GameState | null = null;
  private isClosed = false;

  constructor(private handlers: GameClientHandlers) {
    useTableStore.getState().clear();
  }

  onStateUpdated(gameState: GameState): void {
    this.gameState = gameState;
    this.refresh();
  }

  onError(error: Error): void {
    if (!this.isClosed) this.handlers.setError(error.message);
  }

  async requestCutIns(cutIns: CutIn[]): Promise<void> {
    await this.settle();
    const { players, currentPlayerIndex } = this.gameState!;
    await useCutInStore.getState().show(cutIns, players[currentPlayerIndex].id);
    await this.blockIfClosed();
  }

  async settle(): Promise<void> {
    this.refresh();
    const restMs = useTableStore.getState().settledAt - performance.now();
    if (restMs > 0) await new Promise(resolve => setTimeout(resolve, restMs));
    await this.blockIfClosed();
  }

  addLog(log: GameLog): void {
    if (this.isClosed) return;
    this.refresh();
    // パスは手番が移る前に記録される
    if (log.type === 'pass' && this.gameState) {
      useTableStore.getState().showCall('pass', [this.gameState.players[this.gameState.currentPlayerIndex].id]);
    }
    this.handlers.addLog(log);
  }

  showSkip(players: readonly Player[]): void {
    if (this.isClosed) return;
    useTableStore.getState().showCall('skip', players.map(p => p.id));
    this.refresh();
  }

  close(): void {
    this.isClosed = true;
    useSelectionStore.getState().cancel();
    useCutInStore.getState().clear();
  }

  /** 閉じたあとは、進行中の処理を次に進ませない */
  private async blockIfClosed(): Promise<void> {
    if (this.isClosed) await new Promise(() => {});
  }

  private async openSelection(request: SelectionRequest): Promise<void> {
    await this.settle();
    useSelectionStore.getState().open(request);
  }

  /** 手番の途中で動いたカードも、見せるものがあるたびに画面に反映する */
  private refresh(): void {
    if (this.isClosed || !this.gameState) return;
    useTableStore.getState().update(this.gameState);
    this.handlers.setGameState(this.gameState);
  }
}
