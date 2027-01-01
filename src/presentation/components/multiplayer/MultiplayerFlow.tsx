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
    <div className="w-full h-screen game-board-bg flex items-center justify-center">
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
              <h2 className="font-orbitron text-2xl text-white font-bold text-center mb-6">
                🌐 マルチプレイ
              </h2>

              {/* プレイヤー名入力 */}
              <div className="mb-6">
                <label className="block text-white/60 text-xs uppercase tracking-wider mb-2">
                  あなたの名前
                </label>
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  maxLength={12}
                  placeholder="プレイヤー名"
                  className="w-full px-4 py-3 bg-black/40 border border-white/20 rounded-lg text-white font-orbitron focus:border-blue-400 focus:outline-none transition-colors"
                />
              </div>

              <div className="space-y-4">
                <button
                  onClick={() => initAsHost(playerName.trim() || 'ホスト')}
                  className="w-full py-4 px-4 bg-gradient-to-r from-yellow-600 to-yellow-500 hover:from-yellow-500 hover:to-yellow-400 text-white font-bold text-lg rounded-lg transition-all flex items-center justify-center gap-3"
                >
                  <span className="text-2xl">👑</span>
                  <div className="text-left">
                    <div>ホストとして開始</div>
                    <div className="text-xs opacity-70">部屋を作成して友達を招待</div>
                  </div>
                </button>

                <button
                  onClick={() => initAsGuest(playerName.trim() || 'ゲスト', receiveHostMessage)}
                  className="w-full py-4 px-4 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white font-bold text-lg rounded-lg transition-all flex items-center justify-center gap-3"
                >
                  <span className="text-2xl">🎮</span>
                  <div className="text-left">
                    <div>ゲームに参加</div>
                    <div className="text-xs opacity-70">ホストのコードを入力して参加</div>
                  </div>
                </button>

                <button
                  onClick={onCancel}
                  className="w-full py-2 px-4 bg-transparent border border-white/20 hover:border-white/40 text-white/60 hover:text-white/80 rounded-lg transition-all"
                >
                  戻る
                </button>
              </div>

              {/* 手順説明 */}
              <div className="mt-6 pt-4 border-t border-white/10">
                <h3 className="text-white/60 text-xs uppercase tracking-wider mb-2">
                  接続方法
                </h3>
                <ol className="text-white/50 text-xs space-y-1 list-decimal list-inside">
                  <li>ホストがコードを生成</li>
                  <li>Discord等でコードを共有</li>
                  <li>ゲストがコードを入力</li>
                  <li>アンサーコードをホストに送信</li>
                </ol>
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
