import { LocalClient } from '../../application/services/GameSession';
import { GameState } from '../../core/domain/game/GameState';
import { CutIn, GameLog, PresentationRequester } from '../../core/domain/presentation/PresentationRequester';
import { HumanPlayerController } from '../players/HumanPlayerController';
import { useCutInStore } from '../store/cutInStore';
import { SelectionRequest, useSelectionStore } from '../store/selectionStore';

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

  constructor(private handlers: GameClientHandlers) {}

  onStateUpdated(gameState: GameState): void {
    this.gameState = gameState;
    this.refresh();
  }

  onError(error: Error): void {
    if (!this.isClosed) this.handlers.setError(error.message);
  }

  async requestCutIns(cutIns: CutIn[]): Promise<void> {
    this.refresh();
    if (!this.isClosed) await useCutInStore.getState().show(cutIns);
    // 閉じたあとは次の処理に進ませない
    if (this.isClosed) await new Promise(() => {});
  }

  addLog(log: GameLog): void {
    if (this.isClosed) return;
    this.refresh();
    this.handlers.addLog(log);
  }

  close(): void {
    this.isClosed = true;
    useSelectionStore.getState().cancel();
    useCutInStore.getState().clear();
  }

  private openSelection(request: SelectionRequest): void {
    if (this.isClosed) return;
    this.refresh();
    useSelectionStore.getState().open(request);
  }

  /** 手番の途中で動いたカードも、見せるものがあるたびに画面に反映する */
  private refresh(): void {
    if (!this.isClosed && this.gameState) this.handlers.setGameState(this.gameState);
  }
}
