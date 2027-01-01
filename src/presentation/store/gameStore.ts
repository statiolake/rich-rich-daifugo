import { create } from 'zustand';
import { GameState } from '../../core/domain/game/GameState';
import { GameLog } from '../../core/domain/presentation/PresentationRequester';
import { LocalGame } from '../../application/services/LocalGame';
import { HostGame } from '../../application/services/HostGame';
import { GuestGame } from '../../application/services/GuestGame';
import { createCpuBrain } from '../../infrastructure/cpu/createCpuBrain';
import { HostGameMessage } from '../../infrastructure/network/NetworkProtocol';
import { GameClient } from '../presentation/GameClient';
import { useMultiplayerStore } from './multiplayerStore';
import { useTableStore } from './tableStore';
import { useRuleSettingsStore } from './ruleSettingsStore';

const MAX_LOGS = 50;

export interface GameLogEntry extends GameLog {
  id: number;
}

interface GameStore {
  game: LocalGame | HostGame | GuestGame | null;
  gameState: GameState | null;
  /** このブラウザで操作するプレイヤー。観戦のときは null */
  localPlayerId: string | null;
  error: string | null;
  gameLogs: GameLogEntry[];

  startGame: (options: { playerName: string; autoCPU: boolean }) => void;
  /** ロビーに集まったプレイヤーで、ホストとして対戦を始める */
  startMultiplayerGame: () => void;
  /** ゲストとして、ホストから届いたメッセージをゲームに反映する */
  receiveHostMessage: (message: HostGameMessage) => void;
  continueGame: () => void;
  clearError: () => void;
  /** ゲームをやめてタイトルに戻る。対戦中なら接続も切る */
  reset: () => void;
}

let nextLogId = 0;

export const useGameStore = create<GameStore>((set, get) => {
  const createClient = (): GameClient => {
    set({ gameLogs: [] });
    return new GameClient({
      // ゲーム状態は同じオブジェクトのまま書き換わるので、変化が伝わるように複製する
      setGameState: gameState => set({ gameState: { ...gameState } }),
      addLog: log => {
        if (log.visibleTo && !log.visibleTo.includes(get().localPlayerId ?? '')) return;
        set(state => ({ gameLogs: [...state.gameLogs, { ...log, id: nextLogId++ }].slice(-MAX_LOGS) }));
      },
      setError: error => set({ error }),
    });
  };

  return {
    game: null,
    gameState: null,
    localPlayerId: null,
    error: null,
    gameLogs: [],

    startGame: ({ playerName, autoCPU }) => {
      const ruleSettings = useRuleSettingsStore.getState().settings;
      const game = new LocalGame({ playerName, autoCPU, ruleSettings, createBrain: createCpuBrain }, createClient());
      set({ game, localPlayerId: game.localPlayerId, error: null });
      game.start();
    },

    startMultiplayerGame: () => {
      const { players, localPlayerId, sendToPlayer, beginGame } = useMultiplayerStore.getState();
      const ruleSettings = useRuleSettingsStore.getState().settings;
      const game = new HostGame({ players, ruleSettings, sendToPlayer, createBrain: createCpuBrain }, createClient());
      set({ game, localPlayerId, error: null });
      beginGame({
        onGuestMessage: (playerId, message) => game.receive(playerId, message),
        onGuestDisconnected: playerId => game.replaceWithCPU(playerId),
      });
      game.start();
    },

    receiveHostMessage: (message) => {
      let { game } = get();
      if (!game) {
        const { localPlayerId, sendToHost } = useMultiplayerStore.getState();
        game = new GuestGame(localPlayerId, createClient, sendToHost);
        set({ game, localPlayerId, error: null });
      }
      if (game instanceof GuestGame) game.receive(message);
    },

    continueGame: () => {
      const { game } = get();
      if (!game || game instanceof GuestGame) return;
      set({ gameLogs: [] });
      game.startNextRound();
    },

    clearError: () => set({ error: null }),

    reset: () => {
      get().game?.stop();
      useMultiplayerStore.getState().reset();
      useTableStore.getState().clear();
      set({ game: null, gameState: null, localPlayerId: null, error: null, gameLogs: [] });
    },
  };
});
