/**
 * ロビー画面
 *
 * プレイヤー一覧、CPU追加/削除、ゲーム開始ボタンを表示
 * 複数の招待を並行して行えるUI
 */

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useMultiplayerStore } from '../../store/multiplayerStore';
import { PLAYER_COUNT } from '../../../application/services/GameSession';
import { NetworkPlayer } from '../../../infrastructure/network/NetworkProtocol';

interface LobbyScreenProps {
  onStartGame: () => void;
  onLeave: () => void;
}

/** 招待中の相手。参加するか接続が切れると、pendingConnectionIds から消えて表示されなくなる */
interface Invitation {
  connectionId: string;
  offer: string;
  isCopied: boolean;
  isConnecting: boolean;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  onStartGame,
  onLeave,
}) => {
  const {
    mode,
    players,
    pendingConnectionIds,
    localPlayerId,
    localPlayerName,
    canStartGame,
    addCPU,
    removeCPU,
    setLocalPlayerName,
    createInvitation,
    acceptAnswer,
    cancelInvitation,
  } = useMultiplayerStore();

  const isHost = mode === 'host';

  const [allInvitations, setInvitations] = useState<Invitation[]>([]);
  const invitations = allInvitations.filter(i => pendingConnectionIds.includes(i.connectionId));
  const [isInviting, setIsInviting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // アンサー入力モーダル
  const [answeringId, setAnsweringId] = useState<string | null>(null);
  const [answerInput, setAnswerInput] = useState('');

  const getPlayerTypeLabel = (player: NetworkPlayer): string => {
    if (player.type === 'HOST') return 'ホスト';
    if (player.type === 'GUEST') return 'ゲスト';
    return 'CPU';
  };

  const getPlayerTypeColor = (player: NetworkPlayer): string => {
    if (player.type === 'HOST') return 'bg-yellow-500/30 text-yellow-300 border-yellow-500/50';
    if (player.type === 'GUEST') return 'bg-blue-500/30 text-blue-300 border-blue-500/50';
    return 'bg-gray-500/30 text-gray-300 border-gray-500/50';
  };

  const updateInvitation = (connectionId: string, changes: Partial<Invitation>) => {
    setInvitations(prev => prev.map(i => i.connectionId === connectionId ? { ...i, ...changes } : i));
  };

  const handleInvite = async () => {
    setIsInviting(true);
    setError(null);
    try {
      const invitation = await createInvitation();
      setInvitations(prev => [...prev, { ...invitation, isCopied: false, isConnecting: false }]);
    } catch {
      setError('招待コードを作れませんでした');
    } finally {
      setIsInviting(false);
    }
  };

  const handleCopyOffer = async ({ connectionId, offer }: Invitation) => {
    try {
      await navigator.clipboard.writeText(offer);
      updateInvitation(connectionId, { isCopied: true });
    } catch {
      setError('コピーに失敗しました');
    }
  };

  const handleAcceptAnswer = async () => {
    if (!answeringId) return;
    setError(null);
    try {
      await acceptAnswer(answeringId, answerInput);
      updateInvitation(answeringId, { isConnecting: true });
      setAnsweringId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '接続に失敗しました');
    }
  };

  const availableSlots = PLAYER_COUNT - players.length - invitations.length - (isInviting ? 1 : 0);
  const errorMessage = error && (
    <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-300 text-sm">{error}</div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="w-full max-w-lg mx-auto"
    >
      <div className="game-panel p-6">
        {/* ヘッダー */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-orbitron text-xl text-white font-bold">
            🎮 ロビー
          </h2>
          <div className="flex items-center gap-2">
            <span className="text-white/50 text-sm">
              {players.length}/{PLAYER_COUNT} 人
            </span>
          </div>
        </div>

        {/* 自分の名前編集（ゲストの名前は参加するときに決まる） */}
        {isHost && (
          <div className="mb-6">
            <label className="block text-white/60 text-xs uppercase tracking-wider mb-2">
              あなたの名前
            </label>
            <input
              type="text"
              value={localPlayerName}
              onChange={e => setLocalPlayerName(e.target.value)}
              maxLength={12}
              className="w-full px-4 py-2 bg-black/40 border border-white/20 rounded-lg text-white font-orbitron focus:border-blue-400 focus:outline-none transition-colors"
              placeholder="名前を入力"
            />
          </div>
        )}

        {/* プレイヤーリスト */}
        <div className="mb-6">
          <label className="block text-white/60 text-xs uppercase tracking-wider mb-2">
            プレイヤー
          </label>
          <div className="space-y-2">
            {/* 接続済みプレイヤー */}
            {players.map((player, index) => (
              <motion.div
                key={player.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className="flex items-center justify-between p-3 bg-black/30 rounded-lg border border-white/10"
              >
                <div className="flex items-center gap-3">
                  <span className="text-white/40 text-sm font-orbitron w-6">
                    {index + 1}.
                  </span>
                  <span className="text-white font-medium">
                    {player.id === localPlayerId ? (
                      <span className="text-yellow-300">{player.name} (あなた)</span>
                    ) : (
                      player.name
                    )}
                  </span>
                  <span
                    className={`px-2 py-0.5 text-xs rounded border ${getPlayerTypeColor(player)}`}
                  >
                    {getPlayerTypeLabel(player)}
                  </span>
                </div>

                {/* CPU削除ボタン（ホストのみ） */}
                {isHost && player.type === 'CPU' && (
                  <button
                    onClick={() => removeCPU(player.id)}
                    className="text-red-400 hover:text-red-300 transition-colors"
                  >
                    ✕
                  </button>
                )}
              </motion.div>
            ))}

            {/* 招待スロット */}
            {invitations.map((invitation, index) => (
              <div key={invitation.connectionId} className="p-3 bg-blue-900/20 rounded-lg border border-blue-500/30">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-blue-300 text-sm">
                    <span className="text-white/40 font-orbitron mr-3">{players.length + index + 1}.</span>
                    {invitation.isConnecting ? '接続中…' : '招待中'}
                  </span>
                  <button
                    onClick={() => cancelInvitation(invitation.connectionId)}
                    aria-label="招待を取り消す"
                    className="text-red-400 hover:text-red-300 transition-colors text-sm"
                  >
                    ✕
                  </button>
                </div>
                {!invitation.isConnecting && (
                  <div className="flex gap-2 text-white text-xs font-bold">
                    <button
                      onClick={() => handleCopyOffer(invitation)}
                      className={`flex-1 py-2 px-3 rounded transition-all ${
                        invitation.isCopied ? 'bg-green-500' : 'bg-blue-500 hover:bg-blue-400'
                      }`}
                    >
                      {invitation.isCopied ? '✓ コピー済み' : '📋 招待コードをコピー'}
                    </button>
                    <button
                      onClick={() => {
                        setError(null);
                        setAnswerInput('');
                        setAnsweringId(invitation.connectionId);
                      }}
                      disabled={!invitation.isCopied}
                      className="flex-1 py-2 px-3 rounded transition-all bg-purple-500 hover:bg-purple-400 disabled:bg-gray-600 disabled:text-gray-400 disabled:cursor-not-allowed"
                    >
                      📝 アンサーを入力
                    </button>
                  </div>
                )}
              </div>
            ))}

            {/* 招待スロット追加ボタン（ホストのみ、空きがある時） */}
            {isHost && (availableSlots > 0 || isInviting) && (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleInvite}
                disabled={isInviting}
                className="w-full flex items-center justify-center p-3 bg-black/20 rounded-lg border border-dashed border-white/20 hover:border-blue-400/50 hover:bg-blue-500/10 cursor-pointer transition-all"
              >
                <span className="text-sm text-white/50">
                  {isInviting ? '招待コードを作成中…' : '+ プレイヤーを招待'}
                </span>
              </motion.button>
            )}
          </div>
        </div>

        {!answeringId && errorMessage}

        {/* アクションボタン */}
        <div className="space-y-3">
          {/* CPU追加（ホストのみ） */}
          {isHost && availableSlots > 0 && (
            <button
              onClick={addCPU}
              className="w-full py-3 px-4 bg-gradient-to-r from-gray-600 to-gray-500 hover:from-gray-500 hover:to-gray-400 text-white font-bold rounded-lg transition-all flex items-center justify-center gap-2"
            >
              <span>🤖</span>
              <span>CPU を追加</span>
            </button>
          )}

          {/* ゲーム開始（ホストのみ） */}
          {isHost && (
            <button
              onClick={onStartGame}
              disabled={!canStartGame()}
              className="w-full py-4 px-4 bg-gradient-to-r from-green-600 to-green-500 hover:from-green-500 hover:to-green-400 disabled:from-gray-600 disabled:to-gray-500 disabled:cursor-not-allowed text-white font-bold text-lg rounded-lg transition-all"
            >
              {canStartGame() ? 'ゲーム開始' : `あと${PLAYER_COUNT - players.length}人`}
            </button>
          )}

          {/* ゲスト向け待機メッセージ */}
          {!isHost && (
            <div className="text-center py-4">
              <div className="animate-pulse text-white/60">
                ホストがゲームを開始するのを待っています...
              </div>
            </div>
          )}

          {/* 退出ボタン */}
          <button
            onClick={onLeave}
            className="w-full py-2 px-4 bg-transparent border border-white/20 hover:border-white/40 text-white/60 hover:text-white/80 rounded-lg transition-all"
          >
            退出
          </button>
        </div>

        {/* 接続情報（ホストのみ） */}
        {isHost && (
          <div className="mt-6 pt-4 border-t border-white/10">
            <p className="text-white/40 text-xs text-center">
              「プレイヤーを招待」で招待コードを生成し、相手に送信してください
            </p>
          </div>
        )}
      </div>

      {/* アンサー入力モーダル */}
      <AnimatePresence>
        {answeringId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
            onClick={() => setAnsweringId(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="game-panel p-6 max-w-md w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-orbitron text-lg text-white font-bold mb-4">
                📝 アンサーコードを入力
              </h3>

              <p className="text-white/60 text-sm mb-4">
                相手から受け取ったアンサーコードを貼り付けてください
              </p>

              <textarea
                value={answerInput}
                onChange={(e) => setAnswerInput(e.target.value)}
                className="w-full h-32 px-3 py-2 bg-black/40 border border-white/20 rounded-lg text-white text-xs font-mono resize-none focus:border-blue-400 focus:outline-none transition-colors mb-4"
                placeholder="アンサーコードを貼り付け..."
                autoFocus
              />

              {errorMessage}

              <div className="flex gap-3">
                <button
                  onClick={() => setAnsweringId(null)}
                  className="flex-1 py-2 px-4 bg-transparent border border-white/20 hover:border-white/40 text-white/60 hover:text-white/80 rounded-lg transition-all"
                >
                  キャンセル
                </button>
                <button
                  onClick={handleAcceptAnswer}
                  disabled={!answerInput.trim()}
                  className="flex-1 py-2 px-4 bg-gradient-to-r from-green-600 to-green-500 hover:from-green-500 hover:to-green-400 disabled:from-gray-600 disabled:to-gray-500 disabled:cursor-not-allowed text-white font-bold rounded-lg transition-all"
                >
                  接続
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
