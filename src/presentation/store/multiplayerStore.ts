import { create } from 'zustand';
import { PLAYER_COUNT } from '../../application/services/GameSession';
import { HostConnectionManager, GuestConnectionManager } from '../../infrastructure/network/ConnectionManager';
import {
  ConnectionState,
  GuestGameMessage,
  GuestMessage,
  HostGameMessage,
  HostMessage,
  NetworkPlayer,
} from '../../infrastructure/network/NetworkProtocol';

/** ホストのゲームが始まったあとに、ゲストからの通信を受け取る */
interface HostGameHandlers {
  onGuestMessage: (playerId: string, message: GuestGameMessage) => void;
  onGuestDisconnected: (playerId: string) => void;
}

interface MultiplayerStore {
  mode: 'none' | 'host' | 'guest';
  /** ゲストから見た、ホストとの接続状態 */
  connectionState: ConnectionState;
  localPlayerId: string;
  localPlayerName: string;
  players: NetworkPlayer[];
  /** 招待を作ったものの、まだ参加していない接続 */
  pendingConnectionIds: string[];
  hostManager: HostConnectionManager | null;
  guestManager: GuestConnectionManager | null;
  hostGame: HostGameHandlers | null;
  error: string | null;

  initAsHost: (playerName: string) => void;
  /** @param onGameMessage ゲームの進行に関するメッセージが届くたびに呼ばれる */
  initAsGuest: (playerName: string, onGameMessage: (message: HostGameMessage) => void) => void;
  reset: () => void;

  // ホスト側
  createInvitation: () => Promise<{ connectionId: string; offer: string }>;
  /** 招待した相手のアンサーを受け入れる。参加すると players に加わる */
  acceptAnswer: (connectionId: string, answer: string) => Promise<void>;
  cancelInvitation: (connectionId: string) => void;
  addCPU: () => void;
  removeCPU: (playerId: string) => void;
  canStartGame: () => boolean;
  /** 参加を締め切り、以後のゲストからの通信を handlers に渡す */
  beginGame: (handlers: HostGameHandlers) => void;
  sendToPlayer: (playerId: string, message: HostMessage) => void;
  /** ホスト自身の名前を変える */
  setLocalPlayerName: (name: string) => void;

  // ゲスト側
  /** @returns ホストに渡すアンサー */
  acceptOffer: (offer: string) => Promise<string>;
  sendToHost: (message: GuestMessage) => void;
}

const INITIAL_STATE = {
  mode: 'none',
  connectionState: 'disconnected',
  localPlayerId: '',
  localPlayerName: '',
  players: [],
  pendingConnectionIds: [],
  hostManager: null,
  guestManager: null,
  hostGame: null,
  error: null,
} satisfies Partial<MultiplayerStore>;

export const useMultiplayerStore = create<MultiplayerStore>((set, get) => {
  /** プレイヤーの一覧を更新し、ゲスト全員に知らせる */
  const updatePlayers = (players: NetworkPlayer[]): void => {
    set({ players });
    for (const { id, type } of players) {
      if (type === 'GUEST') get().sendToPlayer(id, { type: 'PLAYER_LIST', players, yourPlayerId: id });
    }
  };

  const removePending = (connectionId: string): void => {
    set(state => ({ pendingConnectionIds: state.pendingConnectionIds.filter(id => id !== connectionId) }));
  };

  const join = (connectionId: string, name: string): void => {
    const { hostManager, hostGame, players } = get();
    if (!hostManager || hostManager.getPlayerIdByConnectionId(connectionId)) return;
    removePending(connectionId);
    if (hostGame || players.length >= PLAYER_COUNT) {
      hostManager.sendToGuest(connectionId, {
        type: 'JOIN_REJECTED',
        reason: hostGame ? 'ゲームはもう始まっています' : '部屋が満員です',
      });
      return;
    }
    const id = crypto.randomUUID();
    hostManager.assignPlayerId(connectionId, id);
    updatePlayers([...players, { id, name, type: 'GUEST' }]);
  };

  return {
    ...INITIAL_STATE,

    initAsHost: (playerName) => {
      const hostManager = new HostConnectionManager();
      hostManager.setHandlers({
        onGuestMessage: (connectionId, message) => {
          if (message.type === 'JOIN') {
            join(connectionId, message.playerName);
            return;
          }
          const playerId = hostManager.getPlayerIdByConnectionId(connectionId);
          if (playerId) get().hostGame?.onGuestMessage(playerId, message);
        },
        onGuestDisconnected: (connectionId, playerId) => {
          removePending(connectionId);
          if (!playerId) return;
          const { hostGame, players } = get();
          if (hostGame) hostGame.onGuestDisconnected(playerId);
          else updatePlayers(players.filter(p => p.id !== playerId));
        },
      });

      const id = crypto.randomUUID();
      set({
        ...INITIAL_STATE,
        mode: 'host',
        localPlayerId: id,
        localPlayerName: playerName,
        players: [{ id, name: playerName, type: 'HOST' }],
        hostManager,
      });
    },

    initAsGuest: (playerName, onGameMessage) => {
      const guestManager = new GuestConnectionManager();
      guestManager.setHandlers({
        onHostMessage: (message) => {
          if (message.type === 'PLAYER_LIST') {
            set({ players: message.players, localPlayerId: message.yourPlayerId });
          } else if (message.type === 'JOIN_REJECTED') {
            guestManager.close();
            set({ error: message.reason, connectionState: 'disconnected' });
          } else {
            onGameMessage(message);
          }
        },
        onStateChange: (connectionState) => {
          const wasConnected = get().connectionState === 'connected';
          set({ connectionState });
          if (connectionState === 'connected') {
            guestManager.sendToHost({ type: 'JOIN', playerName });
          } else if (connectionState === 'disconnected') {
            set({ error: wasConnected ? 'ホストとの接続が切れました' : 'ホストに接続できませんでした' });
          }
        },
      });
      set({ ...INITIAL_STATE, mode: 'guest', localPlayerName: playerName, guestManager });
    },

    reset: () => {
      const { hostManager, guestManager } = get();
      hostManager?.closeAll();
      guestManager?.close();
      set(INITIAL_STATE);
    },

    createInvitation: async () => {
      const { hostManager } = get();
      if (!hostManager) throw new Error('Not in host mode');
      const invitation = await hostManager.createOfferForGuest();
      set(state => ({ pendingConnectionIds: [...state.pendingConnectionIds, invitation.connectionId] }));
      return invitation;
    },

    acceptAnswer: async (connectionId, answer) => {
      const { hostManager } = get();
      if (!hostManager) throw new Error('Not in host mode');
      await hostManager.acceptAnswer(connectionId, answer);
    },

    cancelInvitation: (connectionId) => {
      get().hostManager?.disconnectGuest(connectionId);
      removePending(connectionId);
    },

    addCPU: () => {
      const { players } = get();
      if (players.length >= PLAYER_COUNT) return;
      let number = 1;
      while (players.some(p => p.name === `CPU ${number}`)) number++;
      updatePlayers([...players, { id: crypto.randomUUID(), name: `CPU ${number}`, type: 'CPU' }]);
    },

    removeCPU: (playerId) => {
      updatePlayers(get().players.filter(p => p.id !== playerId || p.type !== 'CPU'));
    },

    canStartGame: () => get().mode === 'host' && get().players.length === PLAYER_COUNT,

    beginGame: (hostGame) => {
      get().pendingConnectionIds.forEach(get().cancelInvitation);
      set({ hostGame });
    },

    sendToPlayer: (playerId, message) => get().hostManager?.sendToPlayer(playerId, message),

    setLocalPlayerName: (name) => {
      const { players, localPlayerId } = get();
      set({ localPlayerName: name });
      updatePlayers(players.map(p => p.id === localPlayerId ? { ...p, name } : p));
    },

    acceptOffer: async (offer) => {
      const { guestManager } = get();
      if (!guestManager) throw new Error('Not in guest mode');
      set({ error: null });
      return guestManager.acceptOfferFromHost(offer);
    },

    sendToHost: (message) => get().guestManager?.sendToHost(message),
  };
});
