/**
 * マルチプレイヤーフロー制御コンポーネント
 *
 * 画面遷移を制御:
 * 1. モード選択（ホスト/参加）
 * 2. シグナリング（接続確立）
 * 3. ロビー（プレイヤー待機）
 * 4. ゲーム開始
 */

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useMultiplayerStore } from '../../store/multiplayerStore';
import { useGameStore } from '../../store/gameStore';
import { SignalingPanel } from './SignalingPanel';
import { LobbyScreen } from './LobbyScreen';

interface MultiplayerFlowProps {
  initialPlayerName?: string;
  onCancel: () => void;
}

export const MultiplayerFlow: React.FC<MultiplayerFlowProps> = ({
  initialPlayerName = '',
  onCancel,
}) => {
  const [playerName, setPlayerName] = useState(initialPlayerName);

  const mode = useMultiplayerStore(state => state.mode);
  const connectionState = useMultiplayerStore(state => state.connectionState);
  const connectionError = useMultiplayerStore(state => state.error);
  const players = useMultiplayerStore(state => state.players);
  const initAsHost = useMultiplayerStore(state => state.initAsHost);
  const initAsGuest = useMultiplayerStore(state => state.initAsGuest);
  const acceptOffer = useMultiplayerStore(state => state.acceptOffer);
  const startMultiplayerGame = useGameStore(state => state.startMultiplayerGame);
  const receiveHostMessage = useGameStore(state => state.receiveHostMessage);

  const isConnected = connectionState === 'connected';
  // ゲストは、ホストに参加を認められて一覧が届いたらロビーに入る
  const isInLobby = mode === 'host' || (mode === 'guest' && isConnected && players.length > 0);
  const step = mode === 'none' ? 'mode_select' : isInLobby ? 'lobby' : 'signaling';

  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-ink/60 backdrop-blur-sm">
      <AnimatePresence mode="wait">
        {/* モード選択 */}
        {step === 'mode_select' && (
          <motion.div
            key="mode_select"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full max-w-md mx-auto px-4"
          >
            <div className="game-panel p-6">
              <h2 className="font-display text-2xl text-cream font-bold text-center mb-6">
                マルチプレイ
              </h2>

              {/* プレイヤー名入力 */}
              <div className="mb-6">
                <label className="block text-cream/60 text-xs mb-2">
                  あなたの名前
                </label>
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  maxLength={12}
                  placeholder="プレイヤー名"
                  className="game-input"
                />
              </div>

              <div className="flex flex-col gap-3">
                <button onClick={() => initAsHost(playerName.trim() || 'ホスト')} className="game-btn-primary">
                  部屋を作る
                </button>
                <button
                  onClick={() => initAsGuest(playerName.trim() || 'ゲスト', receiveHostMessage)}
                  className="game-btn-secondary"
                >
                  部屋に入る
                </button>
                <button onClick={onCancel} className="py-2 text-cream/60 hover:text-cream">戻る</button>
              </div>
            </div>
          </motion.div>
        )}

        {/* シグナリング */}
        {step === 'signaling' && (
          <motion.div
            key="signaling"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full px-4"
          >
            <SignalingPanel
              onAcceptOffer={acceptOffer}
              onCancel={onCancel}
              isConnected={isConnected}
              connectionError={connectionError}
            />
          </motion.div>
        )}

        {/* ロビー */}
        {step === 'lobby' && (
          <motion.div
            key="lobby"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full px-4"
          >
            <LobbyScreen onStartGame={startMultiplayerGame} onLeave={onCancel} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
